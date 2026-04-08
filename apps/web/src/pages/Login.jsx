import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./Login.css";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const { login, loading, isAuthenticated, isAdmin, isUser, authError, clearAuthError } = useAuth();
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

    if (isUser) {
      navigate("/", { replace: true });
      return;
    }
  }, [isAuthenticated, isAdmin, isUser, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    clearAuthError();

    try {
      await login(email, password);
      navigate("/admin");
    } catch (error) {
      console.error("Sign-in error:", error);
      setErrorMessage(error?.message || "Unable to sign in. Check your credentials.");
    } finally {
      // El estado loading se controla en AuthContext.
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <h1>Premium Barber</h1>
        <p className="login-subtitle">Sign in to your account</p>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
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
            {loading ? "Loading..." : "Sign In"}
          </button>

          {errorMessage ? (
            <p role="alert" style={{ color: "#ef4444", marginTop: "0.75rem" }}>
              {errorMessage}
            </p>
          ) : null}
        </form>

        <p className="login-hint">
          Internal access for administrators and barbers.
        </p>
      </div>
    </div>
  );
}
