import { useEffect, useState, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useAuth } from "../context/AuthContext";
import "./Navigation.css";

gsap.registerPlugin(useGSAP);

const PUBLIC_NAV_ITEMS = [
  { id: "inicio", label: "Inicio", path: "/" },
  { id: "agendar", label: "Agendar cita", path: "/citas" }
];

const ADMIN_NAV_ITEMS = [
  { id: "panel", label: "Panel", path: "/admin" },
  { id: "reportes", label: "Reportes financieros", path: "/admin/reportes" },
  { id: "servicios", label: "Servicios", path: "/admin/servicios" },
  { id: "productos", label: "Productos", path: "/admin/productos" },
  { id: "barberos", label: "Barberos", path: "/admin/barberos" },
  { id: "configuracion", label: "Configuración", path: "/admin/configuracion" }
];

const BARBER_NAV_ITEMS = [
  { id: "barber-dashboard", label: "Panel barbero", path: "/barber/dashboard" },
  { id: "ventas", label: "Ventas POS", path: "/barber/sales" }
];

export default function Navigation() {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef(null);
  const navMenuRef = useRef(null);
  const backdropRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, isAdmin, isBarber, logout, logoutLoading } = useAuth();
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
      showToast("Sesión cerrada correctamente.", "success");
    } else {
      showToast("No se pudo cerrar sesión. Intenta recargar o volver a intentarlo.", "error");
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
              xPercent: isOpen ? 0 : -100,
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
              { xPercent: -100, autoAlpha: 0 },
              { xPercent: 0, autoAlpha: 1, duration: 0.55 }
            );

            openTl.fromTo(
              ".nav-link",
              { x: -18, autoAlpha: 0 },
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
              x: -10,
              autoAlpha: 0,
              duration: 0.2,
              stagger: { each: 0.03, from: "end" }
            })
            .to(navMenu, { xPercent: -100, autoAlpha: 0, duration: 0.45 }, "<")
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
          className={`hamburger ${isOpen ? "active" : ""}`}
          onClick={() => setIsOpen(!isOpen)}
          aria-label={isOpen ? "Cerrar menu" : "Abrir menu"}
          aria-expanded={isOpen}
        >
          <span />
          <span />
          <span />
        </button>

        <nav ref={navMenuRef} className={`nav-menu ${isOpen ? "active" : ""}`}>
          <ul className="nav-list">
            {navItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <li key={item.id}>
                  <Link
                    to={item.path}
                    className={`nav-link ${isActive ? "active" : ""}`}
                    onClick={handleMenuClose}
                  >
                    {item.label}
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
                {logoutLoading ? "Cerrando..." : "Cerrar sesión"}
              </button>
            ) : (
              <Link
                to="/login"
                className={`nav-link nav-link-discreet ${
                  location.pathname === "/login" ? "active" : ""
                }`}
                onClick={handleMenuClose}
              >
                Acceso administrador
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
          aria-label="Cerrar menu"
          tabIndex={isOpen ? 0 : -1}
        />
      </div>
    </header>
  );
}
