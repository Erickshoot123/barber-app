import { createContext, useCallback, useContext, useState } from "react";

/**
 * ToastContext — global UI feedback toasts.
 *
 * Distinct from NotificationsContext, which handles admin-only
 * realtime appointment alerts from Supabase.
 *
 * Usage:
 *   const { addToast } = useToast();
 *   addToast("Mensaje de error", "error");
 *   addToast("Guardado correctamente.", "success");
 *
 * Types: "error" | "success" | "info" | "warning"
 */

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = "error") => {
    if (!message) return;
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ toasts, addToast, removeToast }}>
      {children}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
