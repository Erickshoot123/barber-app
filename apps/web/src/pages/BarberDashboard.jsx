import { useCallback, useEffect, useMemo, useState } from "react";
import { useBarber } from "../hooks/useBarber";
import { getBarberPayoutRange } from "../services/financialReportsService";
import { useBarberAppointments } from "../hooks/useBarberAppointments";
import LoadingSkeleton from "../components/ui/LoadingSkeleton";
import EmptyState from "../components/ui/EmptyState";
import "./BarberDashboard.css";

const STATUS_LABELS = {
  pending: "Pending",
  confirmed: "Confirmed",
  in_chair: "In chair",
  completed: "Completed",
  no_show: "No show",
  cancelled: "Cancelled"
};

const formatTime = (time) => time?.slice(0, 5) ?? time;

function toLocalDateStr(date) {
  // Returns YYYY-MM-DD in local time (avoids UTC offset issues)
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDisplayDate(dateStr) {
  // "YYYY-MM-DD" → "Monday, April 7"
  const [year, month, day] = dateStr.split("-").map(Number);
  const d = new Date(year, month - 1, day);
  return d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
}

export default function BarberDashboard() {
  const { barber, loading: barberLoading, error: barberError } = useBarber();

  // ── Date navigation ────────────────────────────────────────────
  const todayStr = useMemo(() => toLocalDateStr(new Date()), []);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const isToday = selectedDate === todayStr;

  const shiftDate = (offset) => {
    const [y, m, d] = selectedDate.split("-").map(Number);
    const next = new Date(y, m - 1, d + offset);
    setSelectedDate(toLocalDateStr(next));
  };

  // ── Payout range ───────────────────────────────────────────────
  const [rangeStart, setRangeStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return toLocalDateStr(d);
  });
  const [rangeEnd, setRangeEnd] = useState(todayStr);
  const [payout, setPayout] = useState({ service_total: 0, product_total: 0 });
  const [payoutLoading, setPayoutLoading] = useState(false);
  const [payoutError, setPayoutError] = useState("");

  const barberId = barber?.id ?? null;

  const {
    appointments,
    loading: appointmentsLoading,
    error: appointmentsError,
    refresh: refreshAppointments,
    setAppointmentStatus
  } = useBarberAppointments(barberId, selectedDate);

  const loadPayout = useCallback(async () => {
    if (!barberId || !rangeStart || !rangeEnd) return;
    setPayoutLoading(true);
    setPayoutError("");
    try {
      const data = await getBarberPayoutRange(barberId, rangeStart, rangeEnd);
      setPayout(data);
    } catch (fetchError) {
      setPayoutError(fetchError?.message || "Unable to load payout data.");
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
      console.error("Error updating status:", error);
    }
  };

  const isBusy = barberLoading || payoutLoading;
  const combinedIncome = Number((payout.service_total ?? 0) + (payout.product_total ?? 0));

  return (
    <section className="barber-dashboard-shell">
      <header className="barber-dashboard-header">
        <p className="barber-dashboard-tag">Barber Dashboard</p>
        <h1 className="barber-dashboard-title">Schedule and earnings</h1>
        <p className="barber-dashboard-description">
          Review your appointments and income for any date.
        </p>
      </header>

      {barberError ? <div className="dashboard-error-card">{barberError}</div> : null}

      {/* ── Payout + Earnings grid ── */}
      <section className="dashboard-grid">
        <div className="dashboard-card">
          <p>Payout period</p>
          <div className="dashboard-card-grid">
            <label>
              Start date
              <input
                type="date"
                value={rangeStart}
                onChange={(e) => setRangeStart(e.target.value)}
                className="dashboard-field"
              />
            </label>
            <label>
              End date
              <input
                type="date"
                value={rangeEnd}
                onChange={(e) => setRangeEnd(e.target.value)}
                className="dashboard-field"
              />
            </label>
          </div>
        </div>

        <div className="dashboard-card">
          <div className="appointments-header">
            <div>
              <p>Combined income</p>
              <strong>{isBusy ? "—" : `$${combinedIncome.toFixed(2)}`}</strong>
            </div>
          </div>
          {payoutError ? <p className="text-error">{payoutError}</p> : null}
          {payoutLoading ? (
            <LoadingSkeleton rows={2} type="list" />
          ) : !payoutError ? (
            <div className="dashboard-summary">
              <div className="dashboard-summary-row">
                <span>Services</span>
                <strong>${Number(payout.service_total ?? 0).toFixed(2)}</strong>
              </div>
              <div className="dashboard-summary-row">
                <span>Products</span>
                <strong>${Number(payout.product_total ?? 0).toFixed(2)}</strong>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* ── Appointments panel ── */}
      <section className="appointments-panel">
        {/* Date navigator */}
        <div className="date-nav-row">
          <button
            type="button"
            className="date-nav-btn"
            onClick={() => shiftDate(-1)}
            aria-label="Previous day"
          >
            ←
          </button>

          <div className="date-nav-center">
            <span className="date-nav-label">
              {formatDisplayDate(selectedDate)}
            </span>
            {isToday ? <span className="date-nav-today-badge">Today</span> : null}
          </div>

          <button
            type="button"
            className="date-nav-btn"
            onClick={() => shiftDate(1)}
            aria-label="Next day"
          >
            →
          </button>
        </div>

        {/* Panel sub-header */}
        <div className="appointments-header">
          <div>
            <h2>Appointments</h2>
            <p className="barber-dashboard-description">
              {appointments.length} appointment{appointments.length !== 1 ? "s" : ""}
            </p>
          </div>
          <button className="page-button button-secondary" type="button" onClick={refreshAppointments}>
            Refresh
          </button>
        </div>

        {appointmentsError ? <p className="text-error">{appointmentsError}</p> : null}

        {appointmentsLoading ? (
          <LoadingSkeleton rows={3} type="list" />
        ) : appointments.length === 0 ? (
          <EmptyState
            icon="✂️"
            title="No appointments"
            description={isToday ? "Your schedule is clear for today." : `No appointments on ${formatDisplayDate(selectedDate)}.`}
          />
        ) : (
          <div className="appointment-list">
            {appointments.map((appointment) => (
              <div key={appointment.id} className="timeline-item">
                <div className="timeline-time">
                  <div className={`timeline-dot status-${appointment.status}`} />
                  <span className="timeline-clock">{formatTime(appointment.appointmentTime)}</span>
                </div>

                <article className="timeline-card">
                  <div className="appointment-meta">
                    <div>
                      <p>Customer</p>
                      <strong>{appointment.guestName || "Customer"}</strong>
                    </div>
                    <div>
                      <p>Service</p>
                      <strong>{appointment.serviceName}</strong>
                    </div>
                    <div>
                      <p>Time</p>
                      <strong>{formatTime(appointment.appointmentTime)}</strong>
                    </div>
                  </div>
                  <div className="appointment-row">
                    <span className={`status-badge status-${appointment.status}`}>
                      {STATUS_LABELS[appointment.status] ?? appointment.status}
                    </span>
                    <span className="appointment-value">
                      ${Number(appointment.total_price ?? 0).toFixed(2)}
                    </span>
                  </div>
                  <div className="appointment-actions">
                    {appointment.status !== "completed" && appointment.status !== "cancelled" && appointment.status !== "no_show" ? (
                      <button
                        type="button"
                        className="page-button button-primary"
                        onClick={() => handleStatusChange(appointment.id, "completed")}
                      >
                        Mark completed
                      </button>
                    ) : null}
                    {appointment.status !== "cancelled" ? (
                      <button
                        type="button"
                        className="page-button button-danger"
                        onClick={() => handleStatusChange(appointment.id, "cancelled")}
                      >
                        Cancel
                      </button>
                    ) : null}
                  </div>
                </article>
              </div>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}
