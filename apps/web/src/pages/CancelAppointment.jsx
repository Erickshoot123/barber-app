import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { getAppointmentByToken, cancelAppointmentByToken } from "../services/cancellationService";
import "./CancelAppointment.css";

const formatDateSpanish = (dateStr) => {
  const [year, month, day] = dateStr.split("-");
  const months = [
    "enero",
    "febrero",
    "marzo",
    "abril",
    "mayo",
    "junio",
    "julio",
    "agosto",
    "septiembre",
    "octubre",
    "noviembre",
    "diciembre"
  ];
  return `${parseInt(day, 10)} de ${months[parseInt(month, 10) - 1]} de ${year}`;
};

const formatTime = (time) => time?.slice(0, 5) ?? time;

export default function CancelAppointment() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const [loading, setLoading] = useState(true);
  const [appointment, setAppointment] = useState(null);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const loadAppointment = async () => {
      if (!token) {
        setError("Este link de cancelación no es válido o la cita ya fue cancelada.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");
      setSuccess("");

      try {
        const data = await getAppointmentByToken(token);
        if (!data) {
          setError("Este link de cancelación no es válido o la cita ya fue cancelada.");
        } else {
          setAppointment(data);
        }
      } catch (fetchError) {
        setError(fetchError?.message || "No se pudo cargar la cita.");
      } finally {
        setLoading(false);
      }
    };

    loadAppointment();
  }, [token]);

  const handleCancelClick = () => {
    setConfirming(true);
  };

  const handleConfirmCancel = async () => {
    setSubmitting(true);
    setError("");
    try {
      await cancelAppointmentByToken(token);
      setSuccess("Tu cita ha sido cancelada correctamente.");
      setAppointment(null);
      setConfirming(false);
    } catch (cancelError) {
      setError(cancelError?.message || "No se pudo cancelar la cita.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="cancel-shell">
      <div className="cancel-card">
        <h1>Cancelar cita</h1>

        {loading ? (
          <p className="cancel-description">Cargando información de tu cita...</p>
        ) : null}

        {!loading && error ? (
          <div className="cancel-message cancel-message-error">{error}</div>
        ) : null}

        {!loading && success ? (
          <div className="cancel-message cancel-message-success">{success}</div>
        ) : null}

        {!loading && appointment ? (
          <>
            <p className="cancel-description">Revisa los datos de tu reserva y confirma la cancelación.</p>
            <div className="cancel-summary">
              <div className="cancel-row">
                <span>Cliente</span>
                <strong>{appointment.guest_name || appointment.customer_name}</strong>
              </div>
              <div className="cancel-row">
                <span>Servicio</span>
                <strong>{appointment.service_name}</strong>
              </div>
              <div className="cancel-row">
                <span>Fecha</span>
                <strong>{formatDateSpanish(appointment.appointment_date)}</strong>
              </div>
              <div className="cancel-row">
                <span>Hora</span>
                <strong>{formatTime(appointment.appointment_time)}</strong>
              </div>
              <div className="cancel-row">
                <span>Barbero</span>
                <strong>{appointment.barber_name}</strong>
              </div>
              <div className="cancel-row">
                <span>Total</span>
                <strong>${Number(appointment.total_price ?? 0).toFixed(2)}</strong>
              </div>
            </div>

            {confirming ? (
              <div className="cancel-confirmation">
                <p>¿Estás seguro? Esta acción no se puede deshacer.</p>
                <div className="cancel-actions">
                  <button type="button" className="button button-secondary" onClick={() => setConfirming(false)} disabled={submitting}>
                    Volver
                  </button>
                  <button type="button" className="button button-danger" onClick={handleConfirmCancel} disabled={submitting}>
                    {submitting ? "Cancelando..." : "Confirmar cancelación"}
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="button button-primary" onClick={handleCancelClick} disabled={submitting}>
                Cancelar mi cita
              </button>
            )}
          </>
        ) : null}
      </div>
    </section>
  );
}
