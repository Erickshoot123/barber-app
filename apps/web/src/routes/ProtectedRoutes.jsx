import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const isDev = import.meta.env.DEV;

// Componente base para el diseño de carga (para no repetir código)
const LoadingScreen = () => {
  if (isDev) console.log("[ProtectedRoutes] LoadingScreen rendered");
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "100vh",
        color: "#b0b0b0"
      }}
    >
      Loading...
    </div>
  );
};

export function ProtectedRoute({ children }) {
  const { isAuthenticated, loading, initialLoading } = useAuth();
  if (isDev) console.log("[ProtectedRoute] state", { isAuthenticated, loading, initialLoading });

  if (loading || initialLoading) return <LoadingScreen />;

  if (!isAuthenticated) {
    if (isDev) console.log("[ProtectedRoute] redirect to login");
    return <Navigate to="/login" replace />;
  }

  return children;
}

// NUEVA: Ruta para personal con permisos elevados (Admin y Gerente)
export function StaffRoute({ children }) {
  const { isAdmin, isBarber, loading, initialLoading, isAuthenticated } = useAuth();
  if (isDev) console.log("[StaffRoute] state", { isAdmin, isBarber, loading, initialLoading, isAuthenticated });
  if (loading || initialLoading) return <LoadingScreen />;
  if (!isAuthenticated) {
    if (isDev) console.log("[StaffRoute] redirect to login");
    return <Navigate to="/login" replace />;
  }

  // Admin o Barber pueden ver rutas de agenda/barbero
  if (!isAdmin && !isBarber) {
    if (isDev) console.log("[StaffRoute] redirect to home unauthenticated role");
    return <Navigate to="/" replace />;
  }

  return children;
}

export function AdminRoute({ children }) {
  const { isAdmin, loading, initialLoading, isAuthenticated } = useAuth();
  if (isDev) console.log("[AdminRoute] state", { isAdmin, loading, initialLoading, isAuthenticated });
  if (loading || initialLoading) return <LoadingScreen />;
  if (!isAuthenticated) {
    if (isDev) console.log("[AdminRoute] redirect to login");
    return <Navigate to="/login" replace />;
  }
  if (!isAdmin) {
    if (isDev) console.log("[AdminRoute] redirect to home not admin");
    return <Navigate to="/" replace />;
  }

  return children;
}

// Ruta exclusiva para barberos (admins también tienen acceso como monitor general)
export function BarberRoute({ children }) {
  const { isBarber, isAdmin, loading, initialLoading, isAuthenticated } = useAuth();
  if (isDev) console.log("[BarberRoute] state", { isBarber, isAdmin, loading, initialLoading, isAuthenticated });
  if (loading || initialLoading) return <LoadingScreen />;
  if (!isAuthenticated) {
    if (isDev) console.log("[BarberRoute] redirect to login");
    return <Navigate to="/login" replace />;
  }
  if (!isBarber && !isAdmin) {
    if (isDev) console.log("[BarberRoute] redirect to home not barber");
    return <Navigate to="/" replace />;
  }

  return children;
}

export function UserRoute({ children }) {
  const { isUser, isAdmin, loading, initialLoading, isAuthenticated } = useAuth();
  if (isDev) console.log("[UserRoute] state", { isUser, isAdmin, loading, initialLoading, isAuthenticated });

  if (loading || initialLoading) return <LoadingScreen />;
  if (!isAuthenticated) {
    if (isDev) console.log("[UserRoute] redirect to login");
    return <Navigate to="/login" replace />;
  }

  if (!isUser && !isAdmin) {
    if (isDev) console.log("[UserRoute] redirect to home unauthorized");
    return <Navigate to="/" replace />;
  }

  return children;
}