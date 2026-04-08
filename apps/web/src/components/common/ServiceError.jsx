import "./ServiceError.css";

export default function ServiceError({ onRetry }) {
  return (
    <section className="service-error-shell" role="alert" aria-live="assertive">
      <div className="service-error-card">
        <h1>We are updating our appointment system</h1>
        <p>
          Please try again in a few minutes or contact us via WhatsApp. We apologize for the inconvenience.
        </p>
        <button type="button" className="button button-primary" onClick={onRetry}>
          Retry
        </button>
      </div>
    </section>
  );
}
