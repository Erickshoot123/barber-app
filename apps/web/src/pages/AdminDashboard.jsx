import { useEffect, useMemo, useState } from "react";
import {
  getDailyCashCut,
  getRevenueSummaryByRange,
  getTodayAppointmentsChronological
} from "../services/financialReportsService";
import { getDailyProductRevenue } from "../services/salesReportService";
import { supabase } from "../services/supabaseClient";
import ServiceError from "../components/common/ServiceError";
import ExportButtons from "../components/admin/ExportButtons";
import "./admin-finance.css";

const currency = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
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
        setError("Estamos actualizando nuestro sistema de citas. Por favor intenta de nuevo más tarde.");
        setHasServiceError(true);
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, [retryTrigger]);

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
        <p className="finance-tag">Panel de Administracion</p>
        <h1 id="admin-dashboard-title">Control diario y corte de caja</h1>
        <p>Resumen financiero en tiempo real basado en citas completadas.</p>
      </header>

      {newAppointmentAlert ? (
        <div className="finance-alert" style={{ marginBottom: "1rem", padding: "1rem", borderRadius: "0.75rem", background: "#fff4e5", color: "#8a5200", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>¡Nueva cita recibida! Revisa el panel de citas para atenderla.</span>
          <button
            type="button"
            onClick={() => setNewAppointmentAlert(false)}
            style={{ border: "none", background: "transparent", color: "#8a5200", cursor: "pointer", fontWeight: 700 }}
          >
            Cerrar
          </button>
        </div>
      ) : null}

      <ExportButtons data={appointments} reportName="Reporte_Diario_Citas" />

      {error ? <p className="finance-error">{error}</p> : null}

      <div className="finance-kpis">
        <article className="finance-kpi-card">
          <h2>Corte de caja diario</h2>
          <strong>{currency.format(cashCut.total)}</strong>
          <p>{cashCut.completedCount} citas finalizadas hoy</p>
        </article>

        <article className="finance-kpi-card">
          <h2>Ingreso semanal</h2>
          <strong>{currency.format(weeklySummary.totalRevenue)}</strong>
          <p>{weeklySummary.completedCount} citas completadas</p>
        </article>

        <article className="finance-kpi-card">
          <h2>Ticket promedio</h2>
          <strong>{currency.format(weeklySummary.averageTicket)}</strong>
          <p>Promedio por cita finalizada</p>
        </article>

        <article className="finance-kpi-card">
          <h2>Ingresos por productos</h2>
          <strong>{currency.format(productRevenue.totalRevenue)}</strong>
          <p>
            Efectivo {currency.format(productRevenue.cashTotal)} • Terminal 
            {currency.format(productRevenue.terminalTotal)}
          </p>
        </article>
      </div>

      <section className="finance-panel" aria-labelledby="daily-bookings-heading">
        <div className="panel-title-row">
          <h2 id="daily-bookings-heading">Gestor de citas del dia</h2>
          <span>{appointments.length} registros</span>
        </div>

        {loading ? (
          <p>Cargando citas...</p>
        ) : (
          <div className="table-wrap">
            <table className="finance-table">
              <thead>
                <tr>
                  <th>Hora</th>
                  <th>Cliente</th>
                  <th>Telefono</th>
                  <th>Servicio</th>
                  <th>Estado</th>
                  <th>Precio</th>
                </tr>
              </thead>
              <tbody>
                {appointments.length === 0 ? (
                  <tr>
                    <td colSpan={6}>No hay citas para hoy.</td>
                  </tr>
                ) : (
                  appointments.map((appointment) => (
                    <tr key={appointment.id}>
                      <td>{appointment.appointmentTime}</td>
                      <td>{appointment.customerName}</td>
                      <td>{appointment.customerPhone}</td>
                      <td>{appointment.serviceName}</td>
                      <td>
                        <span className={`status-pill status-${appointment.status}`}>
                          {appointment.status}
                        </span>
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
          <h2 id="chart-heading">Ingresos ultimos 7 dias</h2>
        </div>
        <div className="mini-chart">
          {weeklySummary.byDay.length === 0 ? (
            <p>Sin ingresos registrados en el rango semanal.</p>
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
