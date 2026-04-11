import { Link } from "react-router-dom";
import Navigation from "../components/Navigation";
import CookieBanner from "../components/common/CookieBanner";
import "./MainLayout.css";

export default function MainLayout({ children }) {
  return (
    <div className="main-layout">
      <Navigation />
      <main className="main-content">{children}</main>
      <footer className="main-footer">
        <div className="main-footer-inner">
          <span className="main-footer-copy">
            © {new Date().getFullYear()} The Barbershop. All rights reserved.
          </span>
          <nav className="main-footer-nav" aria-label="Legal">
            <Link to="/privacy-policy">Privacy Policy</Link>
            <Link to="/terms-of-service">Terms of Service</Link>
          </nav>
        </div>
      </footer>
      <CookieBanner />
    </div>
  );
}
