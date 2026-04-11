import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { supabase } from "../services/supabaseClient";
import { useAuth } from "./AuthContext";

const NotificationsContext = createContext(null);

/**
 * Provides admin appointment notifications via Supabase Realtime.
 * Only subscribes when the current user is admin.
 *
 * notifications  — full list (most recent first, capped at 50)
 * toastQueue     — notifications waiting to be displayed as toasts
 * unseenCount    — count of unseen notifications (cleared by markAllSeen)
 * markAllSeen()  — call when admin enters the appointments view
 * dismiss(id)    — remove a single notification from the toast queue
 */
export function NotificationsProvider({ children }) {
  const { isAdmin } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [toastQueue, setToastQueue] = useState([]);
  const [unseenCount, setUnseenCount] = useState(0);
  const channelRef = useRef(null);

  useEffect(() => {
    if (!isAdmin || !supabase) return;

    channelRef.current = supabase
      .channel("admin-notifications")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "appointments" },
        (payload) => {
          const appt = payload.new;
          if (!appt) return;

          const notification = {
            id: appt.id ?? String(Date.now()),
            customerName: appt.customer_name ?? "New customer",
            appointmentDate: appt.appointment_date ?? "",
            appointmentTime: String(appt.appointment_time ?? "").slice(0, 5),
            receivedAt: Date.now()
          };

          setNotifications((prev) => [notification, ...prev].slice(0, 50));
          setToastQueue((prev) => [...prev, notification]);
          setUnseenCount((prev) => prev + 1);
        }
      )
      .subscribe();

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [isAdmin]);

  const markAllSeen = useCallback(() => {
    setUnseenCount(0);
  }, []);

  const dismissToast = useCallback((id) => {
    setToastQueue((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const value = {
    notifications,
    toastQueue,
    unseenCount,
    markAllSeen,
    dismissToast
  };

  return (
    <NotificationsContext.Provider value={value}>
      {children}
    </NotificationsContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error("useNotifications must be used within NotificationsProvider");
  return ctx;
}
