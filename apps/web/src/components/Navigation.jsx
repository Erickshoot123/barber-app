import { useEffect, useState, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useAuth } from "../context/AuthContext";
import { useNotifications } from "../context/NotificationsContext";
import "./Navigation.css";

gsap.registerPlugin(useGSAP);

const PUBLIC_NAV_ITEMS = [
  { id: "inicio", label: "Home", path: "/" },
  { id: "agendar", label: "Book Appointment", path: "/citas" }
];

const ADMIN_NAV_ITEMS = [
  { id: "panel", label: "Admin Dashboard", path: "/admin" },
  { id: "reportes", label: "Financial Reports", path: "/admin/reportes" },
  { id: "estadisticas-barberos", label: "Barber Stats", path: "/admin/estadisticas-barberos" },
  { id: "ventas", label: "Sales", path: "/admin/ventas" },
  { id: "servicios", label: "Services", path: "/admin/servicios" },
  { id: "productos", label: "Products", path: "/admin/productos" },
  { id: "barberos", label: "Barbers", path: "/admin/barberos" },
  { id: "clientes", label: "Clients", path: "/admin/clientes" },
  { id: "horarios", label: "Blocked Schedules", path: "/admin/horarios-bloqueados" },
  { id: "configuracion", label: "Configuration", path: "/admin/configuracion" }
];

const BARBER_NAV_ITEMS = [
  { id: "barber-dashboard", label: "Barber Dashboard", path: "/barber/dashboard" },
  { id: "ventas", label: "POS Sales", path: "/barber/sales" }
];

export default function Navigation() {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef(null);
  const navMenuRef = useRef(null);
  const backdropRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, isAdmin, isBarber, logout, logoutLoading } = useAuth();
  const { unseenCount } = useNotifications();
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
  };

  const handleLogoutClick = async () => {
    console.log("[Navigation] handleLogoutClick start");
    let success = false;

    try {
      success = await logout();
      console.log("[Navigation] handleLogoutClick logout resolved", success);
    } catch (error) {
      console.error("[Navigation] handleLogoutClick logout failed", error);
    }

    handleMenuClose();
    navigate("/", { replace: true });

    if (success) {
      showToast("Logged out successfully.", "success");
    } else {
      showToast("Unable to log out. Please refresh or try again.", "error");
    }
  };

  const navItems = isAuthenticated
    ? isAdmin
      ? ADMIN_NAV_ITEMS
      : isBarber
      ? BARBER_NAV_ITEMS
      : PUBLIC_NAV_ITEMS
    : PUBLIC_NAV_ITEMS;

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(
        { reduceMotion: "(prefers-reduced-motion: reduce)" },
        (context) => {
          const { reduceMotion } = context.conditions;
          const navMenu = navMenuRef.current;
          const backdrop = backdropRef.current;

          if (!navMenu || !backdrop) {
            return;
          }

          if (reduceMotion) {
            gsap.set(navMenu, {
              xPercent: isOpen ? 0 : 100,
              autoAlpha: isOpen ? 1 : 0,
              visibility: isOpen ? "visible" : "hidden",
              pointerEvents: isOpen ? "auto" : "none"
            });

            gsap.set(backdrop, {
              autoAlpha: isOpen ? 1 : 0,
              visibility: isOpen ? "visible" : "hidden",
              pointerEvents: isOpen ? "auto" : "none"
            });

            return;
          }

          if (isOpen) {
            gsap.set([navMenu, backdrop], {
              visibility: "visible",
              pointerEvents: "auto"
            });

            const openTl = gsap.timeline({
              defaults: { ease: "power3.out" }
            });

            openTl.fromTo(
              navMenu,
              { xPercent: 100, autoAlpha: 0 },
              { xPercent: 0, autoAlpha: 1, duration: 0.55 }
            );

            openTl.fromTo(
              ".nav-link",
              { x: 18, autoAlpha: 0 },
              { x: 0, autoAlpha: 1, duration: 0.35, stagger: { each: 0.06, from: "start" } },
              "-=0.2"
            );

            openTl.fromTo(backdrop, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, "<");

            return () => openTl.kill();
          }

          const closeTl = gsap.timeline({
            defaults: { ease: "power3.out" }
          });

          closeTl
            .to(".nav-link", {
              x: 10,
              autoAlpha: 0,
              duration: 0.2,
              stagger: { each: 0.03, from: "end" }
            })
            .to(navMenu, { xPercent: 100, autoAlpha: 0, duration: 0.45 }, "<")
            .to(backdrop, { autoAlpha: 0, duration: 0.25 }, "<")
            .set([navMenu, backdrop], {
              visibility: "hidden",
              pointerEvents: "none"
            });

          return () => closeTl.kill();
        }
      );

      return () => mm.revert();
    },
    { scope: menuRef, dependencies: [isOpen] }
  );

  const handleMenuClose = () => {
    setIsOpen(false);
  };

  return (
    <header className="navbar" ref={menuRef}>
      <div className="navbar-container container">
        <Link to="/" className="navbar-brand">
          <span>Premium Barber</span>
        </Link>

        <button
          type="button"
          className="hamburger"
          onClick={() => setIsOpen(!isOpen)}
          aria-label="Open menu"
          aria-expanded={isOpen}
        >
          <span />
          <span />
          <span />
          {isAdmin && unseenCount > 0 ? (
            <span className="hamburger-badge" aria-label={`${unseenCount} new appointments`}>
              {unseenCount > 99 ? "99+" : unseenCount}
            </span>
          ) : null}
        </button>

        <nav ref={navMenuRef} className={`nav-menu ${isOpen ? "active" : ""}`}>
          <button
            type="button"
            className="nav-menu-close"
            onClick={handleMenuClose}
            aria-label="Close menu"
          >
            <span aria-hidden="true">&#x2715;</span>
          </button>

          {isAuthenticated ? (
            <div className="nav-role-badge">
              <div className="nav-role-avatar">
                {isAdmin ? "AD" : "BR"}
              </div>
              <span className="nav-role-label">
                {isAdmin ? "Admin" : "Barber"}
              </span>
            </div>
          ) : null}

          <ul className="nav-list">
            {navItems.map((item) => {
              const isActive = location.pathname === item.path;
              const showBadge = isAdmin && item.id === "panel" && unseenCount > 0;
              return (
                <li key={item.id}>
                  <Link
                    to={item.path}
                    className={`nav-link ${isActive ? "active" : ""}`}
                    onClick={handleMenuClose}
                    style={showBadge ? { display: "flex", alignItems: "center", gap: "0.5rem" } : undefined}
                  >
                    {item.label}
                    {showBadge ? (
                      <span className="nav-notif-badge">
                        {unseenCount > 99 ? "99+" : unseenCount}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="nav-footer">
            {isAuthenticated ? (
              <button
                type="button"
                className="nav-link nav-link-discreet nav-logout"
                onClick={handleLogoutClick}
                disabled={logoutLoading}
              >
                {logoutLoading ? "Logging out..." : "Sign Out"}
              </button>
            ) : (
              <Link
                to="/login"
                className={`nav-link nav-link-discreet ${
                  location.pathname === "/login" ? "active" : ""
                }`}
                onClick={handleMenuClose}
              >
                Admin Access
              </Link>
            )}
          </div>
        </nav>

        {toast ? (
          <div className={`nav-toast ${toast.type === "success" ? "nav-toast-success" : "nav-toast-error"}`}>
            {toast.message}
          </div>
        ) : null}

        <button
          ref={backdropRef}
          type="button"
          className={`nav-backdrop ${isOpen ? "active" : ""}`}
          onClick={handleMenuClose}
          aria-label="Close menu"
          tabIndex={isOpen ? 0 : -1}
        />
      </div>
    </header>
  );
}
