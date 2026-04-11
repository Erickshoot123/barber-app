import { useEffect, useMemo, useRef, useState } from "react";
import {
  getDailyCashCut,
  getRevenueSummaryByRange,
  getTodayAppointmentsChronological
} from "../services/financialReportsService";
import { getDailyProductRevenue } from "../services/salesReportService";
import {
  updateAppointmentStatusAdmin,
  getAppointmentsFiltered,
  getAllBarbers
} from "../services/appointmentsService";
import { supabase } from "../services/supabaseClient";
import { useNotifications } from "../context/NotificationsContext";
import ServiceError from "../components/common/ServiceError";
import ExportButtons from "../components/admin/ExportButtons";
import LoadingSkeleton from "../components/ui/LoadingSkeleton";
import EmptyState from "../components/ui/EmptyState";
import RescheduleModal from "../components/common/RescheduleModal";
import "./admin-finance.css";

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2
});

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" }
];

const PAGE_SIZE = 20;

function getInitials(name = "") {
  return name
    .trim()
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function sevenDaysAgoStr() {
  const d = new Date();
  d.setDate(d.getDate() - 6);
  return d.toISOString().slice(0, 10);
}

function exportRowsToCSV(rows, filename) {
  const headers = ["Date", "Time", "Customer", "Phone", "Service", "Barber", "Status", "Price"];
  const lines = [
    headers.join(","),
    ...rows.map((r) =>
      [
        r.appointmentDate,
        r.appointmentTime,
        `"${r.customerName}"`,
        r.customerPhone,
        `"${r.serviceName}"`,
        `"${r.barberName}"`,
        r.status,
        r.totalPrice.toFixed(2)
      ].join(",")
    )
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filename}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AdminDashboard() {
  const { markAllSeen } = useNotifications();

  // ── Mark notifications seen on mount ───────────────────────────
  useEffect(() => { markAllSeen(); }, []);

  // ── Today's dashboard ──────────────────────────────────────────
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
  const [rescheduleId, setRescheduleId] = useState(null);

  // ── Appointment History ─────────────────────────────────────────
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [histStartDate, setHistStartDate] = useState(sevenDaysAgoStr);
  const [histEndDate, setHistEndDate] = useState(todayStr);
  const [histBarberId, setHistBarberId] = useState("");
  const [histStatus, setHistStatus] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [histSearch, setHistSearch] = useState("");
  const [histPage, setHistPage] = useState(1);
  const [histData, setHistData] = useState([]);
  const [histTotal, setHistTotal] = useState(0);
  const [histLoading, setHistLoading] = useState(false);
  const [histError, setHistError] = useState("");
  const [allBarbers, setAllBarbers] = useState([]);
  const [exporting, setExporting] = useState(false);
  const debounceRef = useRef(null);

  const histTotalPages = Math.max(1, Math.ceil(histTotal / PAGE_SIZE));
  const activeFilterCount = [histBarberId, histStatus, histSearch].filter(Boolean).length;

  // ── Realtime: new appointments ──────────────────────────────────
  useEffect(() => {
    const channel = supabase
      .channel("appointments-realtime")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "appointments" }, () => {
        setNewAppointmentAlert(true);
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  // ── Load today's dashboard ──────────────────────────────────────
  const refreshAppointments = async () => {
    setLoading(true);
    setError("");
    try {
      const todayAppointments = await getTodayAppointmentsChronological();
      setAppointments(todayAppointments);
      setHasServiceError(false);
    } catch (fetchError) {
      if (import.meta.env.DEV) console.error(fetchError);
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
        setAppointments(todayAppointments);
        setCashCut(dailyCut);
        setWeeklySummary(weekly);
        setProductRevenue(productRev);
        setHasServiceError(false);
      } catch (fetchError) {
        if (import.meta.env.DEV) console.error(fetchError);
        setError("We are updating our appointment system. Please try again later.");
        setHasServiceError(true);
      } finally {
        setLoading(false);
      }
    };
    loadDashboard();
  }, [retryTrigger]);

  // ── Load barbers for filter ─────────────────────────────────────
  useEffect(() => {
    getAllBarbers()
      .then(setAllBarbers)
      .catch((err) => { if (import.meta.env.DEV) console.error(err); });
  }, []);

  // ── Debounce search input ───────────────────────────────────────
  useEffect(() => {
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setHistSearch(searchInput);
      setHistPage(1);
    }, 300);
    return () => clearTimeout(debounceRef.current);
  }, [searchInput]);

  // ── Load appointment history ────────────────────────────────────
  useEffect(() => {
    const load = async () => {
      setHistLoading(true);
      setHistError("");
      try {
        const result = await getAppointmentsFiltered({
          startDate: histStartDate,
          endDate: histEndDate,
          barberId: histBarberId || null,
          status: histStatus || null,
          search: histSearch,
          page: histPage,
          pageSize: PAGE_SIZE
        });
        setHistData(result.data);
        setHistTotal(result.totalCount);
      } catch (err) {
        setHistError(err.message || "Unable to load history.");
      } finally {
        setHistLoading(false);
      }
    };
    load();
  }, [histStartDate, histEndDate, histBarberId, histStatus, histSearch, histPage]);

  // ── Today status update ─────────────────────────────────────────
  const handleUpdateAppointmentStatus = async (appointmentId, newStatus) => {
    setStatusUpdateErrors((prev) => ({ ...prev, [appointmentId]: "" }));
    setStatusUpdatingIds((prev) => ({ ...prev, [appointmentId]: true }));
    try {
      await updateAppointmentStatusAdmin(appointmentId, newStatus);
      await refreshAppointments();
    } catch (updateError) {
      if (import.meta.env.DEV) console.error(updateError);
      setStatusUpdateErrors((prev) => ({
        ...prev,
        [appointmentId]: updateError?.message || "Unable to update appointment status."
      }));
    } finally {
      setStatusUpdatingIds((prev) => ({ ...prev, [appointmentId]: false }));
    }
  };

  const maxDailyValue = useMemo(() => {
    const max = Math.max(...weeklySummary.byDay.map((e) => e.value), 0);
    return max > 0 ? max : 1;
  }, [weeklySummary.byDay]);

  const handleRetry = () => {
    setHasServiceError(false);
    setError("");
    setRetryTrigger((prev) => prev + 1);
  };

  // ── CSV Export ──────────────────────────────────────────────────
  const handleExportHistory = async () => {
    setExporting(true);
    try {
      const result = await getAppointmentsFiltered({
        startDate: histStartDate,
        endDate: histEndDate,
        barberId: histBarberId || null,
        status: histStatus || null,
        search: histSearch,
        page: 1,
        pageSize: 10000
      });
      exportRowsToCSV(result.data, "Appointment_History");
    } catch (err) {
      if (import.meta.env.DEV) console.error(err);
    } finally {
      setExporting(false);
    }
  };

  const resetFilters = () => {
    setHistStartDate(sevenDaysAgoStr());
    setHistEndDate(todayStr());
    setHistBarberId("");
    setHistStatus("");
    setSearchInput("");
    setHistSearch("");
    setHistPage(1);
  };

  if (hasServiceError) {
    return <ServiceError onRetry={handleRetry} />;
  }

  return (
    <section className="finance-shell" aria-labelledby="admin-dashboard-title">
      {/* ── Page Header ── */}
      <header className="finance-header">
        <p className="finance-tag">Admin Dashboard</p>
        <h1 id="admin-dashboard-title">Daily control and cash cut</h1>
        <p>Real-time financial overview based on completed appointments.</p>
      </header>

      {newAppointmentAlert ? (
        <div className="finance-alert">
          <span>New appointment received! Check the appointments panel to handle it.</span>
          <button type="button" onClick={() => setNewAppointmentAlert(false)}>Dismiss</button>
        </div>
      ) : null}

      <ExportButtons data={appointments} reportName="Daily_Appointments_Report" />
      {error ? <p className="finance-error">{error}</p> : null}

      {/* ── KPI Cards ── */}
      {loading ? (
        <LoadingSkeleton rows={4} type="card" />
      ) : (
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
              Cash {currency.format(productRevenue.cashTotal)} · Terminal{" "}
              {currency.format(productRevenue.terminalTotal)}
            </p>
          </article>
        </div>
      )}

      {/* ── Today's Appointments ── */}
      <section className="finance-panel" aria-labelledby="daily-bookings-heading">
        <div className="panel-title-row">
          <h2 id="daily-bookings-heading">Today's appointments manager</h2>
          <span>{appointments.length} records</span>
        </div>

        {loading ? (
          <LoadingSkeleton rows={5} type="table" />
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
                    <td colSpan={6} style={{ padding: 0 }}>
                      <EmptyState icon="📅" title="No appointments today" description="New bookings will appear here in real-time." />
                    </td>
                  </tr>
                ) : (
                  appointments.map((appointment) => (
                    <tr key={appointment.id}>
                      <td style={{ fontWeight: 700, color: "var(--color-text)", whiteSpace: "nowrap" }}>
                        {appointment.appointmentTime}
                      </td>
                      <td>
                        <div className="client-cell">
                          <div className="client-avatar">{getInitials(appointment.customerName)}</div>
                          {appointment.customerName}
                        </div>
                      </td>
                      <td>{appointment.customerPhone}</td>
                      <td>{appointment.serviceName}</td>
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                          <span className={`status-badge status-${appointment.status}`}>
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
                                  {statusUpdatingIds[appointment.id] ? "Updating…" : "Confirm"}
                                </button>
                              ) : null}
                              {appointment.status === "confirmed" ? (
                                <button
                                  type="button"
                                  onClick={() => handleUpdateAppointmentStatus(appointment.id, "completed")}
                                  disabled={statusUpdatingIds[appointment.id]}
                                  className="status-action-btn status-action-confirm"
                                >
                                  {statusUpdatingIds[appointment.id] ? "Updating…" : "Mark Completed"}
                                </button>
                              ) : null}
                              <button
                                type="button"
                                onClick={() => handleUpdateAppointmentStatus(appointment.id, "cancelled")}
                                disabled={statusUpdatingIds[appointment.id]}
                                className="status-action-btn status-action-cancel"
                              >
                                {statusUpdatingIds[appointment.id] ? "Updating…" : "Cancel"}
                              </button>
                              <button
                                type="button"
                                onClick={() => setRescheduleId(appointment.id)}
                                disabled={statusUpdatingIds[appointment.id]}
                                className="status-action-btn status-action-confirm"
                              >
                                Reschedule
                              </button>
                            </div>
                          )}
                          {statusUpdateErrors[appointment.id] ? (
                            <p style={{ color: "var(--color-error)", margin: 0, fontSize: "var(--text-xs)" }}>
                              {statusUpdateErrors[appointment.id]}
                            </p>
                          ) : null}
                        </div>
                      </td>
                      <td style={{ fontWeight: 700, color: "var(--color-text)", whiteSpace: "nowrap" }}>
                        {currency.format(appointment.totalPrice)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ── Revenue Chart ── */}
      <section className="finance-panel" aria-labelledby="chart-heading">
        <div className="panel-title-row">
          <h2 id="chart-heading">Revenue last 7 days</h2>
        </div>
        {loading ? (
          <LoadingSkeleton rows={7} type="list" />
        ) : (
          <div className="mini-chart">
            {weeklySummary.byDay.length === 0 ? (
              <EmptyState icon="📊" title="No revenue data" description="Revenue from completed appointments will appear here." />
            ) : (
              weeklySummary.byDay.map((entry) => (
                <div key={entry.date} className="chart-row">
                  <span>{entry.date}</span>
                  <div className="chart-bar-track">
                    <div className="chart-bar-fill" style={{ width: `${Math.max((entry.value / maxDailyValue) * 100, 6)}%` }} />
                  </div>
                  <strong>{currency.format(entry.value)}</strong>
                </div>
              ))
            )}
          </div>
        )}
      </section>

      {/* ════════════════════════════════════════════════════════════
          APPOINTMENT HISTORY
          ════════════════════════════════════════════════════════════ */}
      <section className="finance-panel history-panel" aria-labelledby="history-heading">
        {/* Header row */}
        <div className="panel-title-row">
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <h2 id="history-heading">Appointment History</h2>
            {histTotal > 0 ? (
              <span className="hist-count-badge">{histTotal.toLocaleString()}</span>
            ) : null}
          </div>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            <button
              type="button"
              className={`filter-toggle-btn${filtersOpen ? " open" : ""}`}
              onClick={() => setFiltersOpen((v) => !v)}
              aria-expanded={filtersOpen}
            >
              Filters
              {activeFilterCount > 0 ? (
                <span className="filter-active-badge">{activeFilterCount}</span>
              ) : null}
              <span className="filter-toggle-arrow">{filtersOpen ? "▲" : "▼"}</span>
            </button>
            <button
              type="button"
              className="export-btn"
              onClick={handleExportHistory}
              disabled={exporting || histTotal === 0}
            >
              {exporting ? "Exporting…" : "Export CSV"}
            </button>
          </div>
        </div>

        {/* Collapsible filters */}
        {filtersOpen ? (
          <div className="hist-filter-panel">
            <div className="hist-filter-grid">
              <label className="hist-filter-label">
                Start date
                <input
                  type="date"
                  value={histStartDate}
                  onChange={(e) => { setHistStartDate(e.target.value); setHistPage(1); }}
                />
              </label>
              <label className="hist-filter-label">
                End date
                <input
                  type="date"
                  value={histEndDate}
                  onChange={(e) => { setHistEndDate(e.target.value); setHistPage(1); }}
                />
              </label>
              <label className="hist-filter-label">
                Barber
                <select
                  value={histBarberId}
                  onChange={(e) => { setHistBarberId(e.target.value); setHistPage(1); }}
                >
                  <option value="">All barbers</option>
                  {allBarbers.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </label>
              <label className="hist-filter-label">
                Status
                <select
                  value={histStatus}
                  onChange={(e) => { setHistStatus(e.target.value); setHistPage(1); }}
                >
                  {STATUS_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </label>
              <label className="hist-filter-label hist-search-label">
                Search client
                <input
                  type="search"
                  placeholder="Name or phone…"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                />
              </label>
            </div>
            {activeFilterCount > 0 ? (
              <button type="button" className="hist-reset-btn" onClick={resetFilters}>
                Clear filters
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Error */}
        {histError ? (
          <div className="hist-error">
            {histError}
            <button type="button" onClick={() => setHistPage((p) => p)}>Retry</button>
          </div>
        ) : null}

        {/* Table */}
        {histLoading ? (
          <LoadingSkeleton rows={6} type="table" />
        ) : (
          <div className="table-wrap">
            <table className="finance-table hist-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>Service</th>
                  <th>Barber</th>
                  <th>Status</th>
                  <th>Price</th>
                </tr>
              </thead>
              <tbody>
                {histData.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ padding: 0 }}>
                      <EmptyState
                        icon="🔍"
                        title="No results"
                        description="Try adjusting the date range or filters."
                        action={
                          activeFilterCount > 0 ? (
                            <button type="button" className="status-action-btn status-action-confirm" onClick={resetFilters}>
                              Clear filters
                            </button>
                          ) : null
                        }
                      />
                    </td>
                  </tr>
                ) : (
                  histData.map((row) => (
                    <tr key={row.id}>
                      <td style={{ whiteSpace: "nowrap", color: "var(--color-text)" }}>{row.appointmentDate}</td>
                      <td style={{ whiteSpace: "nowrap", fontWeight: 700, color: "var(--color-text)" }}>{row.appointmentTime}</td>
                      <td>
                        <div className="client-cell">
                          <div className="client-avatar">{getInitials(row.customerName)}</div>
                          {row.customerName}
                        </div>
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>{row.customerPhone}</td>
                      <td>{row.serviceName}</td>
                      <td>{row.barberName}</td>
                      <td>
                        <span className={`status-badge status-${row.status}`}>{row.status}</span>
                      </td>
                      <td style={{ whiteSpace: "nowrap", fontWeight: 700, color: "var(--color-text)" }}>
                        {currency.format(row.totalPrice)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {histTotal > PAGE_SIZE ? (
          <div className="hist-pagination">
            <span className="hist-page-info">
              Page {histPage} of {histTotalPages} · {histTotal} records
            </span>
            <div className="hist-page-btns">
              <button
                type="button"
                className="hist-page-btn"
                onClick={() => setHistPage((p) => Math.max(1, p - 1))}
                disabled={histPage === 1 || histLoading}
              >
                ← Prev
              </button>
              <button
                type="button"
                className="hist-page-btn"
                onClick={() => setHistPage((p) => Math.min(histTotalPages, p + 1))}
                disabled={histPage === histTotalPages || histLoading}
              >
                Next →
              </button>
            </div>
          </div>
        ) : null}
      </section>

      {rescheduleId ? (
        <RescheduleModal
          appointmentId={rescheduleId}
          onConfirm={() => { setRescheduleId(null); refreshAppointments(); }}
          onClose={() => setRescheduleId(null)}
        />
      ) : null}
    </section>
  );
}
