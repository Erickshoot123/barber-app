import "./ServiceError.css";

export default function ServiceError({ onRetry }) {
  return (
    <section className="service-error-shell" role="alert" aria-live="assertive">
      <div className="service-error-card">
        <h1>Estamos actualizando nuestro sistema de citas</h1>
        <p>
          Por favor, intenta de nuevo en unos minutos o contáctanos por WhatsApp. Lamentamos la
          molestia.
        </p>
        <button type="button" className="button button-primary" onClick={onRetry}>
          Reintentar
        </button>
      </div>
    </section>
  );
}
