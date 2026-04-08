import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { getAppointmentByToken, cancelAppointmentByToken } from "../services/cancellationService";
import "./CancelAppointment.css";

const formatDateEnglish = (dateStr) => {
  const [year, month, day] = dateStr.split("-");
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December"
  ];
  return `${parseInt(day, 10)} ${months[parseInt(month, 10) - 1]} ${year}`;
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
        setError("This cancellation link is invalid or the appointment has already been cancelled.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");
      setSuccess("");

      try {
        const data = await getAppointmentByToken(token);
        if (!data) {
          setError("This cancellation link is invalid or the appointment has already been cancelled.");
        } else {
          setAppointment(data);
        }
      } catch (fetchError) {
        setError(fetchError?.message || "Unable to load the appointment.");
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
      setSuccess("Your appointment has been successfully cancelled.");
      setAppointment(null);
      setConfirming(false);
    } catch (cancelError) {
      setError(cancelError?.message || "Unable to cancel the appointment.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="cancel-shell">
      <div className="cancel-card">
        <h1>Cancel appointment</h1>

        {loading ? (
          <p className="cancel-description">Loading your appointment details...</p>
        ) : null}

        {!loading && error ? (
          <div className="cancel-message cancel-message-error">{error}</div>
        ) : null}

        {!loading && success ? (
          <div className="cancel-message cancel-message-success">{success}</div>
        ) : null}

        {!loading && appointment ? (
          <>
            <p className="cancel-description">Review your booking details and confirm the cancellation.</p>
            <div className="cancel-summary">
              <div className="cancel-row">
                <span>Customer</span>
                <strong>{appointment.guest_name || appointment.customer_name}</strong>
              </div>
              <div className="cancel-row">
                <span>Service</span>
                <strong>{appointment.service_name}</strong>
              </div>
              <div className="cancel-row">
                <span>Date</span>
                <strong>{formatDateEnglish(appointment.appointment_date)}</strong>
              </div>
              <div className="cancel-row">
                <span>Time</span>
                <strong>{formatTime(appointment.appointment_time)}</strong>
              </div>
              <div className="cancel-row">
                <span>Barber</span>
                <strong>{appointment.barber_name}</strong>
              </div>
              <div className="cancel-row">
                <span>Total</span>
                <strong>${Number(appointment.total_price ?? 0).toFixed(2)}</strong>
              </div>
            </div>

            {confirming ? (
              <div className="cancel-confirmation">
                <p>Are you sure? This action cannot be undone.</p>
                <div className="cancel-actions">
                  <button type="button" className="button button-secondary" onClick={() => setConfirming(false)} disabled={submitting}>
                    Back
                  </button>
                  <button type="button" className="button button-danger" onClick={handleConfirmCancel} disabled={submitting}>
                    {submitting ? "Cancelling..." : "Confirm cancellation"}
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="button button-primary" onClick={handleCancelClick} disabled={submitting}>
                Cancel my appointment
              </button>
            )}
          </>
        ) : null}
      </div>
    </section>
  );
}
