import { Component } from "react";
import "./ErrorBoundary.css";

/**
 * ErrorBoundary — catches unhandled React render/lifecycle errors.
 *
 * Shows a full-screen fallback with:
 *   - "Recargar página" → hard reload
 *   - "Volver al inicio" → navigate to /
 *   - Collapsed technical detail (only shown when DEV mode is on)
 *
 * Wrap the entire app (inside BrowserRouter) so any crash is caught.
 * Does NOT handle async errors from service calls — those should be
 * caught in components and passed to addToast().
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    // Only log in development
    if (import.meta.env.DEV) {
      console.error("[ErrorBoundary] Uncaught render error:", error, info);
    }
  }

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    // Reset state first so the boundary clears, then navigate
    this.setState({ hasError: false, error: null }, () => {
      window.location.href = "/";
    });
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    const isDev  = import.meta.env.DEV;
    const stack  = this.state.error?.stack ?? String(this.state.error ?? "");

    return (
      <div className="error-boundary-shell">
        <div className="error-boundary-card" role="alert" aria-live="assertive">
          <span className="error-boundary-icon" aria-hidden="true">⚠</span>

          <h1>Algo salió mal</h1>

          <p>
            Ocurrió un error inesperado en la aplicación.
            <br />
            Puedes recargar la página o volver al inicio.
          </p>

          {isDev && stack ? (
            <details className="error-boundary-detail">
              <summary>▸ Ver detalle técnico</summary>
              <pre className="error-boundary-stack">{stack}</pre>
            </details>
          ) : null}

          <div className="error-boundary-actions">
            <button
              type="button"
              className="error-boundary-btn-primary"
              onClick={this.handleReload}
            >
              Recargar página
            </button>
            <button
              type="button"
              className="error-boundary-btn-secondary"
              onClick={this.handleGoHome}
            >
              Volver al inicio
            </button>
          </div>
        </div>
      </div>
    );
  }
}
