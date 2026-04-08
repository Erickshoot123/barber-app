import { useEffect, useMemo, useState } from "react";
import {
  getDailyCashCut,
  getRevenueSummaryByRange,
  getTodayAppointmentsChronological
} from "../services/financialReportsService";
import { getDailyProductRevenue } from "../services/salesReportService";
import { updateAppointmentStatusAdmin } from "../services/appointmentsService";
import { supabase } from "../services/supabaseClient";
import ServiceError from "../components/common/ServiceError";
import ExportButtons from "../components/admin/ExportButtons";
import "./admin-finance.css";

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2
});

export default function AdminDashboard() {
  const [appointments, setAppointments] = useState([]);
  const [cashCut, setCashCut] = useState({ total: 0, completedCount: 0 });
  const [weeklySummary, setWeeklySummary] = useState({
    totalRevenue: 0,
    completedCount: 0,
    averageTicket: 0,
    byDay: []
  });
  const [productRevenue, setProductRevenue] = useState({
    cashTotal: 0,
    terminalTotal: 0,
    totalRevenue: 0
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [hasServiceError, setHasServiceError] = useState(false);
  const [retryTrigger, setRetryTrigger] = useState(0);
  const [statusUpdatingIds, setStatusUpdatingIds] = useState({});
  const [statusUpdateErrors, setStatusUpdateErrors] = useState({});
  const [newAppointmentAlert, setNewAppointmentAlert] = useState(false);

  useEffect(() => {
    const channel = supabase
      .channel("appointments-realtime")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "appointments" },
        () => {
          setNewAppointmentAlert(true);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const refreshAppointments = async () => {
    setLoading(true);
    setError("");
    try {
      const todayAppointments = await getTodayAppointmentsChronological();
      setAppointments(todayAppointments);
      setHasServiceError(false);
    } catch (fetchError) {
      if (import.meta.env.DEV) console.error("AdminDashboard refresh appointments error:", fetchError);
      setError("Unable to refresh appointments. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const loadDashboard = async () => {
      setLoading(true);
      setError("");
      try {
        const [todayAppointments, dailyCut, weekly, productRev] = await Promise.all([
          getTodayAppointmentsChronological(),
          getDailyCashCut(),
          getRevenueSummaryByRange("semanal"),
          getDailyProductRevenue()
        ]);

        if (!todayAppointments || todayAppointments.length === 0) {
          // No lanzamos aún: puede ser día sin citas.
        }

        setAppointments(todayAppointments);
        setCashCut(dailyCut);
        setWeeklySummary(weekly);
        setProductRevenue(productRev);
        setHasServiceError(false);
      } catch (fetchError) {
        if (import.meta.env.DEV) console.error("AdminDashboard load error:", fetchError);
        setError("We are updating our appointment system. Please try again later.");
        setHasServiceError(true);
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, [retryTrigger]);

  const handleUpdateAppointmentStatus = async (appointmentId, newStatus) => {
    setStatusUpdateErrors((prev) => ({ ...prev, [appointmentId]: "" }));
    setStatusUpdatingIds((prev) => ({ ...prev, [appointmentId]: true }));

    try {
      await updateAppointmentStatusAdmin(appointmentId, newStatus);
      await refreshAppointments();
    } catch (updateError) {
      if (import.meta.env.DEV) console.error("AdminDashboard status update error:", updateError);
      setStatusUpdateErrors((prev) => ({
        ...prev,
        [appointmentId]: updateError?.message || "Unable to update appointment status."
      }));
    } finally {
      setStatusUpdatingIds((prev) => ({ ...prev, [appointmentId]: false }));
    }
  };

  const maxDailyValue = useMemo(() => {
    const max = Math.max(...weeklySummary.byDay.map((entry) => entry.value), 0);
    return max > 0 ? max : 1;
  }, [weeklySummary.byDay]);

  const handleRetry = () => {
    setHasServiceError(false);
    setError("");
    setRetryTrigger((prev) => prev + 1);
  };

  if (hasServiceError) {
    return <ServiceError onRetry={handleRetry} />;
  }

  return (
    <section className="finance-shell" aria-labelledby="admin-dashboard-title">
      <header className="finance-header">
        <p className="finance-tag">Admin Dashboard</p>
        <h1 id="admin-dashboard-title">Daily control and cash cut</h1>
        <p>Real-time financial overview based on completed appointments.</p>
      </header>

      {newAppointmentAlert ? (
        <div className="finance-alert" style={{ marginBottom: "1rem", padding: "1rem", borderRadius: "0.75rem", background: "#fff4e5", color: "#8a5200", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>New appointment received! Check the appointments panel to handle it.</span>
          <button
            type="button"
            onClick={() => setNewAppointmentAlert(false)}
            style={{ border: "none", background: "transparent", color: "#8a5200", cursor: "pointer", fontWeight: 700 }}
          >
            Close
          </button>
        </div>
      ) : null}

      <ExportButtons data={appointments} reportName="Daily_Appointments_Report" />

      {error ? <p className="finance-error">{error}</p> : null}

      <div className="finance-kpis">
        <article className="finance-kpi-card">
          <h2>Daily cash cut</h2>
          <strong>{currency.format(cashCut.total)}</strong>
          <p>{cashCut.completedCount} completed appointments today</p>
        </article>

        <article className="finance-kpi-card">
          <h2>Weekly revenue</h2>
          <strong>{currency.format(weeklySummary.totalRevenue)}</strong>
          <p>{weeklySummary.completedCount} completed appointments</p>
        </article>

        <article className="finance-kpi-card">
          <h2>Average ticket</h2>
          <strong>{currency.format(weeklySummary.averageTicket)}</strong>
          <p>Average per completed appointment</p>
        </article>

        <article className="finance-kpi-card">
          <h2>Product revenue</h2>
          <strong>{currency.format(productRevenue.totalRevenue)}</strong>
          <p>
            Cash {currency.format(productRevenue.cashTotal)} • Terminal 
            {currency.format(productRevenue.terminalTotal)}
          </p>
        </article>
      </div>

      <section className="finance-panel" aria-labelledby="daily-bookings-heading">
        <div className="panel-title-row">
          <h2 id="daily-bookings-heading">Today's appointments manager</h2>
          <span>{appointments.length} records</span>
        </div>

        {loading ? (
          <p>Loading appointments...</p>
        ) : (
          <div className="table-wrap">
            <table className="finance-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>Service</th>
                  <th>Status</th>
                  <th>Price</th>
                </tr>
              </thead>
              <tbody>
                {appointments.length === 0 ? (
                  <tr>
                    <td colSpan={6}>There are no appointments for today.</td>
                  </tr>
                ) : (
                  appointments.map((appointment) => (
                    <tr key={appointment.id}>
                      <td>{appointment.appointmentTime}</td>
                      <td>{appointment.customerName}</td>
                      <td>{appointment.customerPhone}</td>
                      <td>{appointment.serviceName}</td>
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                          <span className={`status-pill status-${appointment.status}`}>
                            {appointment.status}
                          </span>

                          {(appointment.status === "pending" || appointment.status === "confirmed") && (
                            <div className="status-action-group">
                              {appointment.status === "pending" ? (
                                <button
                                  type="button"
                                  onClick={() => handleUpdateAppointmentStatus(appointment.id, "confirmed")}
                                  disabled={statusUpdatingIds[appointment.id]}
                                  className="status-action-btn status-action-confirm"
                                >
                                  {statusUpdatingIds[appointment.id] ? "Updating..." : "Confirm"}
                                </button>
                              ) : null}

                              {appointment.status === "confirmed" ? (
                                <button
                                  type="button"
                                  onClick={() => handleUpdateAppointmentStatus(appointment.id, "done")}
                                  disabled={statusUpdatingIds[appointment.id]}
                                  className="status-action-btn status-action-confirm"
                                >
                                  {statusUpdatingIds[appointment.id] ? "Updating..." : "Mark Done"}
                                </button>
                              ) : null}

                              <button
                                type="button"
                                onClick={() => handleUpdateAppointmentStatus(appointment.id, "cancelled")}
                                disabled={statusUpdatingIds[appointment.id]}
                                className="status-action-btn status-action-cancel"
                              >
                                {statusUpdatingIds[appointment.id] ? "Updating..." : "Cancel"}
                              </button>
                            </div>
                          )}

                          {statusUpdateErrors[appointment.id] ? (
                            <p style={{ color: "#e74c3c", margin: 0, fontSize: "0.8rem" }}>
                              {statusUpdateErrors[appointment.id]}
                            </p>
                          ) : null}
                        </div>
                      </td>
                      <td>{currency.format(appointment.totalPrice)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="finance-panel" aria-labelledby="chart-heading">
        <div className="panel-title-row">
          <h2 id="chart-heading">Revenue last 7 days</h2>
        </div>
        <div className="mini-chart">
          {weeklySummary.byDay.length === 0 ? (
            <p>No revenue recorded for the weekly range.</p>
          ) : (
            weeklySummary.byDay.map((entry) => (
              <div key={entry.date} className="chart-row">
                <span>{entry.date}</span>
                <div className="chart-bar-track">
                  <div
                    className="chart-bar-fill"
                    style={{ width: `${Math.max((entry.value / maxDailyValue) * 100, 6)}%` }}
                  />
                </div>
                <strong>{currency.format(entry.value)}</strong>
              </div>
            ))
          )}
        </div>
      </section>
    </section>
  );
}
