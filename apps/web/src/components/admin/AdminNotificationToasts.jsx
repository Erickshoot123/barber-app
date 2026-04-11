import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useNotifications } from "../../context/NotificationsContext";
import "./AdminNotificationToasts.css";

const AUTO_DISMISS_MS = 8000;

function formatDate(dateStr) {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric"
  });
}

function Toast({ notification, onDismiss }) {
  const [exiting, setExiting] = useState(false);
  const timerRef = useRef(null);

  const dismiss = () => {
    setExiting(true);
    timerRef.current = setTimeout(() => onDismiss(notification.id), 260);
  };

  useEffect(() => {
    timerRef.current = setTimeout(dismiss, AUTO_DISMISS_MS);
    return () => clearTimeout(timerRef.current);
  }, []);

  return (
    <div className={`notif-toast${exiting ? " exiting" : ""}`} role="status" aria-live="polite">
      <div>
        <p className="notif-tag">
          <span className="notif-dot" aria-hidden="true" />
          New appointment
        </p>
        <p className="notif-customer">{notification.customerName}</p>
        <p className="notif-datetime">
          {formatDate(notification.appointmentDate)}{" "}
          {notification.appointmentTime ? `at ${notification.appointmentTime}` : ""}
        </p>
        <Link
          to="/admin"
          className="notif-view-btn"
          onClick={() => onDismiss(notification.id)}
        >
          View →
        </Link>
      </div>
      <button
        type="button"
        className="notif-dismiss"
        onClick={dismiss}
        aria-label="Dismiss notification"
      >
        ×
      </button>
    </div>
  );
}

export default function AdminNotificationToasts() {
  const { toastQueue, dismissToast } = useNotifications();

  if (toastQueue.length === 0) return null;

  return (
    <div className="notif-stack" aria-label="Appointment notifications">
      {toastQueue.map((notification) => (
        <Toast
          key={notification.id}
          notification={notification}
          onDismiss={dismissToast}
        />
      ))}
    </div>
  );
}
