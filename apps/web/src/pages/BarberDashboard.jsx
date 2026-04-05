import { useCallback, useEffect, useMemo, useState } from "react";
import { useBarber } from "../hooks/useBarber";
import { getBarberPayoutRange } from "../services/financialReportsService";
import { useBarberAppointments } from "../hooks/useBarberAppointments";
import "./BarberDashboard.css";

const STATUS_LABELS = {
  pending: "Pendiente",
  confirmed: "Confirmada",
  done: "Realizada",
  cancelled: "Cancelada"
};

const formatTime = (time) => time?.slice(0, 5) ?? time;

const formatDate = (dateStr) => {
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
  return `${parseInt(day)} de ${months[parseInt(month, 10) - 1]} de ${year}`;
};

export default function BarberDashboard() {
  const { barber, loading: barberLoading, error: barberError } = useBarber();
  const [rangeStart, setRangeStart] = useState(() => new Date(new Date().setDate(new Date().getDate() - 6)).toISOString().slice(0, 10));
  const [rangeEnd, setRangeEnd] = useState(() => new Date().toISOString().slice(0, 10));
  const [payout, setPayout] = useState({
    service_total: 0,
    product_total: 0
  });
  const [payoutLoading, setPayoutLoading] = useState(false);
  const [payoutError, setPayoutError] = useState("");

  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const appointmentDate = today;
  const barberId = barber?.id ?? null;

  const {
    appointments,
    loading: appointmentsLoading,
    error: appointmentsError,
    refresh: refreshAppointments,
    setAppointmentStatus
  } = useBarberAppointments(barberId, appointmentDate);

  const loadPayout = useCallback(async () => {
    if (!barberId || !rangeStart || !rangeEnd) return;
    setPayoutLoading(true);
    setPayoutError("");
    try {
      const payoutData = await getBarberPayoutRange(barberId, rangeStart, rangeEnd);
      setPayout(payoutData);
    } catch (fetchError) {
      setPayoutError(fetchError?.message || "No se pudo cargar los ingresos del período.");
    } finally {
      setPayoutLoading(false);
    }
  }, [barberId, rangeStart, rangeEnd]);

  useEffect(() => {
    loadPayout();
  }, [loadPayout]);

  const handleStatusChange = async (appointmentId, nextStatus) => {
    try {
      await setAppointmentStatus(appointmentId, nextStatus);
    } catch (error) {
      console.error("Error actualizando estado:", error);
    }
  };

  const isBusy = barberLoading || appointmentsLoading || payoutLoading;

  return (
    <section className="barber-dashboard-shell">
      <header className="barber-dashboard-header">
        <p className="barber-dashboard-tag">Panel de Barbero</p>
        <h1 className="barber-dashboard-title">Agenda y ganancias</h1>
        <p className="barber-dashboard-description">
          Revisa las citas de hoy y el total de ingresos por servicios y productos.
        </p>
      </header>

      {barberError ? (
        <div className="dashboard-error-card">{barberError}</div>
      ) : null}

      <section className="dashboard-grid">
        <div className="dashboard-card">
          <p>Periodo de pago</p>
          <div className="dashboard-card-grid">
            <label>
              Fecha inicio
              <input
                type="date"
                value={rangeStart}
                onChange={(event) => setRangeStart(event.target.value)}
                className="dashboard-field"
              />
            </label>
            <label>
              Fecha fin
              <input
                type="date"
                value={rangeEnd}
                onChange={(event) => setRangeEnd(event.target.value)}
                className="dashboard-field"
              />
            </label>
          </div>
        </div>

        <div className="dashboard-card">
          <div className="appointments-header">
            <p>Ingresos combinados</p>
            <strong>{isBusy ? "Cargando..." : `$${Number((payout.service_total ?? 0) + (payout.product_total ?? 0)).toFixed(2)}`}</strong>
          </div>
          {payoutError ? <p className="text-error">{payoutError}</p> : null}
          {!payoutError ? (
            <div className="dashboard-summary">
              <div className="dashboard-summary-row">
                <span>Servicios</span>
                <strong>${Number(payout.service_total ?? 0).toFixed(2)}</strong>
              </div>
              <div className="dashboard-summary-row">
                <span>Productos</span>
                <strong>${Number(payout.product_total ?? 0).toFixed(2)}</strong>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      <section className="appointments-panel">
        <div className="appointments-header">
          <div>
            <h2>Citas de hoy</h2>
            <p className="barber-dashboard-description">Fecha {formatDate(appointmentDate)}</p>
          </div>
          <button className="page-button button-secondary" type="button" onClick={refreshAppointments}>
            Actualizar agenda
          </button>
        </div>

        {appointmentsError ? <p className="text-error">{appointmentsError}</p> : null}

        {appointmentsLoading ? (
          <p>No hay citas disponibles.</p>
        ) : appointments.length === 0 ? (
          <p>No hay citas para hoy.</p>
        ) : (
          <div className="appointment-list">
            {appointments.map((appointment) => (
              <article key={appointment.id} className="appointment-card">
                <div className="appointment-meta">
                  <div>
                    <p>Cliente</p>
                    <strong>{appointment.guestName || "Cliente"}</strong>
                  </div>
                  <div>
                    <p>Servicio</p>
                    <strong>{appointment.serviceName}</strong>
                  </div>
                  <div>
                    <p>Hora</p>
                    <strong>{formatTime(appointment.appointmentTime)}</strong>
                  </div>
                </div>
                <div className="appointment-row">
                  <span className={`status-badge status-${appointment.status}`}>
                    {STATUS_LABELS[appointment.status] ?? appointment.status}
                  </span>
                  <span className="appointment-value">${Number(appointment.total_price ?? 0).toFixed(2)}</span>
                </div>
                <div className="appointment-actions">
                  {appointment.status !== "done" && appointment.status !== "cancelled" ? (
                    <button
                      type="button"
                      className="page-button button-primary"
                      onClick={() => handleStatusChange(appointment.id, "done")}
                    >
                      Marcar hecha
                    </button>
                  ) : null}
                  {appointment.status !== "cancelled" ? (
                    <button
                      type="button"
                      className="page-button button-danger"
                      onClick={() => handleStatusChange(appointment.id, "cancelled")}
                    >
                      Cancelar cita
                    </button>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}
