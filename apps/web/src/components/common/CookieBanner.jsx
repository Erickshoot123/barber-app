import { useState } from "react";
import { Link } from "react-router-dom";
import "./CookieBanner.css";

const STORAGE_KEY = "cookie_consent_accepted";

export default function CookieBanner() {
  const [visible, setVisible] = useState(() => {
    try {
      return !localStorage.getItem(STORAGE_KEY);
    } catch {
      return false;
    }
  });

  if (!visible) return null;

  const handleAccept = () => {
    try {
      localStorage.setItem(STORAGE_KEY, "true");
    } catch {
      // localStorage blocked (private mode, etc.) — just hide
    }
    setVisible(false);
  };

  return (
    <div className="cookie-banner" role="region" aria-label="Cookie consent">
      <p className="cookie-text">
        We use essential cookies to keep the site running and your session secure.
      </p>
      <div className="cookie-actions">
        <Link to="/privacy-policy" className="cookie-link">
          Privacy Policy
        </Link>
        <button type="button" className="cookie-accept" onClick={handleAccept}>
          Accept
        </button>
      </div>
    </div>
  );
}
