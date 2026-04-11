import { useState, useEffect } from "react";
import "./PWAInstallPrompt.css";

const DISMISSED_KEY = "pwa-install-dismissed";

export default function PWAInstallPrompt() {
  const [prompt, setPrompt] = useState(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (localStorage.getItem(DISMISSED_KEY)) return;

    const handler = (e) => {
      e.preventDefault();
      setPrompt(e);
      setVisible(true);
    };

    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  async function handleInstall() {
    if (!prompt) return;
    prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === "accepted") {
      setVisible(false);
    }
    setPrompt(null);
  }

  function handleDismiss() {
    localStorage.setItem(DISMISSED_KEY, "1");
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div className="pwa-install-banner" role="region" aria-label="Instalar aplicación">
      <div className="pwa-install-content">
        <svg className="pwa-install-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2v13M8 11l4 4 4-4" />
          <path d="M4 17v2a1 1 0 001 1h14a1 1 0 001-1v-2" />
        </svg>
        <span className="pwa-install-text">Instalar app en tu dispositivo</span>
      </div>
      <div className="pwa-install-actions">
        <button className="pwa-install-btn" onClick={handleInstall}>
          Instalar
        </button>
        <button className="pwa-dismiss-btn" onClick={handleDismiss} aria-label="Cerrar">
          ✕
        </button>
      </div>
    </div>
  );
}
