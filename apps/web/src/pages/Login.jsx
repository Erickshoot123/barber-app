import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./Login.css";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const { login, loading, isAuthenticated, isAdmin, isManager, isUser, authError, clearAuthError } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (authError) {
      setErrorMessage(authError);
      clearAuthError();
    }
  }, [authError, clearAuthError]);

  useEffect(() => {
    if (!isAuthenticated) return;

    if (isAdmin) {
      navigate("/admin", { replace: true });
      return;
    }

    if (isManager) {
      navigate("/manager", { replace: true });
      return;
    }

    if (isUser) {
      navigate("/", { replace: true });
      return;
    }
  }, [isAuthenticated, isAdmin, isManager, isUser, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    clearAuthError();

    try {
      await login(email, password);
      navigate("/admin");
    } catch (error) {
      console.error("Error al iniciar sesión:", error);
      setErrorMessage(error?.message || "No se pudo iniciar sesión. Verifica tus credenciales.");
    } finally {
      // El estado loading se controla en AuthContext.
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <h1>Premium Barber</h1>
        <p className="login-subtitle">Ingresa a tu cuenta</p>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              placeholder="tu@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Contraseña</label>
            <input
              id="password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button type="submit" disabled={loading} className="login-button">
            {loading ? "Cargando..." : "Ingresar"}
          </button>

          {errorMessage ? (
            <p role="alert" style={{ color: "#ef4444", marginTop: "0.75rem" }}>
              {errorMessage}
            </p>
          ) : null}
        </form>

        <p className="login-hint">
          Acceso interno para administradores y barberos.
        </p>
      </div>
    </div>
  );
}
