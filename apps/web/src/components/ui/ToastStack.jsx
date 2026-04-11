import { useEffect, useRef, useState } from "react";
import { useToast } from "../../context/ToastContext";
import "./ToastStack.css";

const AUTO_DISMISS_MS = 5000;

const ICONS = {
  error:   "✕",
  success: "✓",
  warning: "!",
  info:    "i",
};

function ToastItem({ toast, onRemove }) {
  const [exiting, setExiting] = useState(false);
  const timerRef = useRef(null);

  const dismiss = () => {
    if (exiting) return;
    setExiting(true);
    timerRef.current = setTimeout(() => onRemove(toast.id), 230);
  };

  useEffect(() => {
    timerRef.current = setTimeout(dismiss, AUTO_DISMISS_MS);
    return () => clearTimeout(timerRef.current);
  }, []);

  return (
    <div
      className={`toast-item ${toast.type}${exiting ? " exiting" : ""}`}
      role="alert"
      aria-live="assertive"
    >
      <span className="toast-icon" aria-hidden="true">
        {ICONS[toast.type] ?? ICONS.info}
      </span>
      <p className="toast-message">{toast.message}</p>
      <button
        type="button"
        className="toast-close"
        onClick={dismiss}
        aria-label="Cerrar notificación"
      >
        ×
      </button>
    </div>
  );
}

/**
 * Renders the global toast stack. Mount once inside App, outside any
 * layout, so toasts appear regardless of which route is active.
 */
export default function ToastStack() {
  const { toasts, removeToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className="toast-stack" aria-label="Notificaciones">
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} onRemove={removeToast} />
      ))}
    </div>
  );
}
