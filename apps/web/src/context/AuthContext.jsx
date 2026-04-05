import { createContext, useContext, useState, useCallback, useEffect, useRef } from "react";
import { supabase } from "../services/supabaseClient";

const AuthContext = createContext(null);

const LOCAL_STORAGE_ROLE_KEY = "barberapp-last-role";
const LOCAL_STORAGE_USER_KEY = "barberapp-last-user";
const LOCAL_STORAGE_EXPIRY_KEY = "barberapp-last-user-expiry";

const mapAuthUser = (authUser) => {
  const metadata = authUser?.user_metadata ?? {};
  const appMetadata = authUser?.app_metadata ?? {};
  return {
    id: authUser?.id,
    email: authUser?.email,
    name: metadata.full_name || authUser?.email?.split("@")[0] || "Usuario",
    role: metadata.role || appMetadata.role || "user",
    avatar: metadata.avatar_url || null
  };
};

const saveLocalUser = (user, role) => {
  if (!user) {
    localStorage.removeItem(LOCAL_STORAGE_USER_KEY);
    localStorage.removeItem(LOCAL_STORAGE_ROLE_KEY);
    localStorage.removeItem(LOCAL_STORAGE_EXPIRY_KEY);
    return;
  }
  const expiry = Date.now() + 1000 * 60 * 60; // 1h
  localStorage.setItem(LOCAL_STORAGE_USER_KEY, JSON.stringify(user));
  localStorage.setItem(LOCAL_STORAGE_ROLE_KEY, role);
  localStorage.setItem(LOCAL_STORAGE_EXPIRY_KEY, expiry.toString());
};

const loadLocalUser = () => {
  try {
    const expiry = Number(localStorage.getItem(LOCAL_STORAGE_EXPIRY_KEY));
    if (!expiry || expiry < Date.now()) return null;
    const user = JSON.parse(localStorage.getItem(LOCAL_STORAGE_USER_KEY));
    const role = localStorage.getItem(LOCAL_STORAGE_ROLE_KEY) || "user";
    if (!user) return null;
    return { ...user, role };
  } catch {
    return null;
  }
};

const fetchRoleFromDatabase = async (userId, retries = 0) => {
  console.log(`[AuthContext] fetchRoleFromDatabase start userId=${userId} retries=${retries}`);
  if (!supabase || !userId) {
    console.log("[AuthContext] fetchRoleFromDatabase missing supabase or userId");
    return "user";
  }

  try {
    const { data, error } = await supabase
      .from("user_roles_view")
      .select("role_name")
      .eq("id", userId)
      .maybeSingle();

    console.log("[AuthContext] fetchRoleFromDatabase result", { data, error });

    if (error) {
      throw error;
    }

    const roleName = data?.role_name || "user";
    console.log(`[AuthContext] fetchRoleFromDatabase success role=${roleName}`);
    return roleName;
  } catch (error) {
    console.error(`[AuthContext] fetchRoleFromDatabase error userId=${userId} retries=${retries}`, error);
    if (retries < 3) {
      const backoff = Math.pow(2, retries) * 300; // 300ms, 600ms, 1200ms
      await new Promise((resolve) => setTimeout(resolve, backoff));
      return fetchRoleFromDatabase(userId, retries + 1);
    }

    logError("Error fetching role from user_roles_view", error);
    return "user";
  }
};

const isDev = import.meta.env.DEV;
const logError = (message, error) => {
  if (isDev) {
    console.error(message, error);
  }
};

export const AuthProvider = ({ children }) => {
  const cached = loadLocalUser();
  const [user, setUser] = useState(cached || null);
  const [loading, setLoading] = useState(true);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const roleRequestId = useRef(0);
  const isMounted = useRef(true);
  const logoutInProgress = useRef(false);
  const [initialLoading, setInitialLoading] = useState(true);

 const updateRoleSafe = useCallback(async (baseUser) => {
    if (!baseUser?.id) {
      setInitialLoading(false);
      setLoading(false);
      return;
    }
    const token = ++roleRequestId.current;
    
    try {
      const dbRole = await fetchRoleFromDatabase(baseUser.id);

      if (isMounted.current && roleRequestId.current === token) {
        const updated = { ...baseUser, role: dbRole };
        setUser(updated);
        saveLocalUser(updated, dbRole);
        console.log(`[AuthContext] Role updated successfully: ${dbRole}`);
      }
    } catch (error) {
      console.error("[AuthContext] Error in updateRoleSafe", error);
    } finally {
      // ESTO ES LO MÁS IMPORTANTE: Apagar los loadings pase lo que pase
      if (isMounted.current) {
        setInitialLoading(false);
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    isMounted.current = true;

    const syncSession = async () => {
      console.log("[AuthContext] syncSession start");
      const safetyTimer = window.setTimeout(() => {
        if (isMounted.current) {
          console.warn("[AuthContext] syncSession safety timeout hit");
          setInitialLoading(false);
          setLoading(false);
        }
      }, 5000);

      if (cached) {
        setInitialLoading(false);
        console.log("[AuthContext] syncSession using cached local user", cached);
      }
      
      if (!supabase) {
        setUser(null);
        setLoading(false);
        setInitialLoading(false);
        clearTimeout(safetyTimer);
        return;
      }

      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          const baseUser = mapAuthUser(session.user);
          setUser(baseUser);
          await updateRoleSafe(baseUser);
        } else {
          setUser(null);
          saveLocalUser(null, "user");
          setInitialLoading(false);
        }
      } catch (error) {
        console.error("[AuthContext] syncSession error", error);
        setUser(null);
        setInitialLoading(false);
      } finally {
        clearTimeout(safetyTimer);
        setLoading(false);
      }
    };

    syncSession();

    const authSubscription = supabase
      ? supabase.auth.onAuthStateChange(async (event, session) => {
          console.log("[AuthContext] onAuthStateChange event", event);

          if (event === "INITIAL_SESSION" || event === "SIGNED_IN") {
            return;
          }

          if (event === "SIGNED_OUT" || event === "USER_DELETED" || event === "TOKEN_REFRESH_FAILED") {
            setUser(null);
            saveLocalUser(null, "user");
            setLoading(false);
            setInitialLoading(false);
            if (!logoutInProgress.current) {
              setAuthError("Tu sesión expiró. Inicia sesión de nuevo.");
            }
            return;
          }

          if (session?.user) {
            const baseUser = mapAuthUser(session.user);
            setUser(baseUser);
            
            if (event === "TOKEN_REFRESHED") {
              await updateRoleSafe(baseUser);
            }
          } else {
            setLoading(false);
            setInitialLoading(false);
          }
        })
      : null;

    return () => {
      const authListener = authSubscription?.data ?? null;
      authListener?.subscription?.unsubscribe();
    };
  }, [updateRoleSafe]); // Añadida dependencia para buena práctica

  const login = useCallback(async (email, password) => {
    console.log("[AuthContext] login start", email);
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        console.error("[AuthContext] login supabase error", error);
        throw error;
      }
      const baseUser = mapAuthUser(data.user);
      console.log("[AuthContext] login success", baseUser);
      setUser(baseUser);
      await updateRoleSafe(baseUser);
      return baseUser;
    } catch (error) {
      console.error("[AuthContext] login error", error);
      logError("Login error", error);
      throw error;
    } finally {
      setLoading(false);
      console.log("[AuthContext] login finished loading false");
    }
  }, [updateRoleSafe]);

  const logout = useCallback(async () => {
    if (logoutInProgress.current) {
      console.log("[AuthContext] logout already in progress");
      return false;
    }

    console.log("[AuthContext] logout start");
    roleRequestId.current += 1; // Cancelar cualquier updateRoleSafe pendiente
    logoutInProgress.current = true;
    setLogoutLoading(true);
    setLoading(true);
    setUser(null);
    saveLocalUser(null, "user");

    try {
      if (supabase) {
        console.log("[AuthContext] logout calling supabase.auth.signOut() in background");
        const signOutPromise = supabase.auth.signOut();
        const timeoutPromise = new Promise((resolve) =>
          window.setTimeout(() => resolve({ timedOut: true }), 5000)
        );

        const result = await Promise.race([signOutPromise, timeoutPromise]);
        console.log("[AuthContext] logout signOut result", result);

        if (result?.timedOut) {
          console.warn("[AuthContext] logout timed out after 5s; session already cleared locally");
        } else if (result?.error) {
          console.error("[AuthContext] logout error", result.error);
        }
      } else {
        console.warn("[AuthContext] logout missing supabase client");
      }
    } catch (error) {
      console.error("[AuthContext] logout exception", error);
      logError("Logout error", error);
    } finally {
      logoutInProgress.current = false;
      setLogoutLoading(false);
      setInitialLoading(false);
      setAuthError("");
      setLoading(false);
      console.log("[AuthContext] logout finished loading false");
      return true;
    }
  }, []);

  // --- CAMBIOS PARA EL ROL DE GERENTE ---
  const isAuthenticated = !!user;
  const isAdmin = user?.role === "admin";
  const isManager = user?.role === "manager"; // Nuevo
  const isBarber = user?.role === "barber";
  const isUser = user?.role === "user";
  
  // Helper útil: ¿Es personal administrativo? (Para ver dashboards, etc)
  const isStaff = isAdmin || isManager; 

  const clearAuthError = useCallback(() => setAuthError(""), []);

  const value = {
    user,
    loading,
    logoutLoading,
    initialLoading,
    authError,
    clearAuthError,
    isAuthenticated,
    isAdmin,
    isManager, // Exportado
    isBarber,
    isUser,
    isStaff,   // Exportado
    login,
    logout
  };

  useEffect(() => {
    return () => {
      isMounted.current = false;
    };
  }, []);

  console.log("[AuthContext] carga finalizada", { loading, initialLoading, user });

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth debe ser usado dentro de AuthProvider");
  return context;
};