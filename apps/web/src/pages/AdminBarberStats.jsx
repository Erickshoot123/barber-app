import { useEffect, useState } from "react";
import { AVAILABLE_RANGES } from "../services/financialReportsService";
import { getBarberStatsRange } from "../services/barberStatsService";
import "./AdminBarberStats.css";
import "./admin-finance.css";

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

const pct = (n) => `${n.toFixed(1)}%`;

function initials(name) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();
}

// ── Barber detail card (expandable) ─────────────────────────────────────────

function BarberStatCard({ stat, expanded, onToggle }) {
  return (
    <article className={`barber-stat-card${expanded ? " is-expanded" : ""}`}>
      {/* Clickable summary row */}
      <button
        type="button"
        className="barber-stat-header"
        onClick={onToggle}
        aria-expanded={expanded}
      >
        <div className="barber-stat-identity">
          <span className="barber-stat-avatar">{initials(stat.barberName)}</span>
          <span className="barber-stat-name">{stat.barberName}</span>
        </div>

        <div className="barber-stat-metric">
          <span className="bsm-label">Revenue</span>
          <strong className="bsm-value bsm-gold">{currency.format(stat.revenue)}</strong>
        </div>

        <div className="barber-stat-metric">
          <span className="bsm-label">Appointments</span>
          <strong className="bsm-value">{stat.total}</strong>
        </div>

        <div className="barber-stat-metric">
          <span className="bsm-label">Avg ticket</span>
          <strong className="bsm-value">{currency.format(stat.avgTicket)}</strong>
        </div>

        <div className="barber-stat-metric">
          <span className="bsm-label">Cancel rate</span>
          <strong
            className={`bsm-value${stat.cancellationRate >= 20 ? " bsm-warn" : ""}`}
          >
            {pct(stat.cancellationRate)}
          </strong>
        </div>

        <div className="barber-stat-metric barber-stat-metric--service">
          <span className="bsm-label">Top service</span>
          <strong className="bsm-value bsm-service">
            {stat.topServices[0]?.name ?? "—"}
          </strong>
        </div>

        <span className={`barber-stat-chevron${expanded ? " open" : ""}`} aria-hidden>
          ▾
        </span>
      </button>

      {/* Expanded detail */}
      {expanded ? (
        <div className="barber-stat-detail">
          <div className="barber-detail-grid">
            {/* Status breakdown */}
            <section className="barber-detail-section">
              <h3 className="barber-detail-heading">Appointment breakdown</h3>
              <div className="table-wrap">
                <table className="finance-table barber-detail-table">
                  <thead>
                    <tr>
                      <th>Status</th>
                      <th>Count</th>
                      <th>Share</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { label: "Completed", count: stat.completed, cls: "status-completed" },
                      { label: "Cancelled", count: stat.cancelled, cls: "status-cancelled" },
                      { label: "No-show", count: stat.noShow, cls: "status-noshow" },
                      { label: "Other", count: stat.other, cls: "" },
                    ].map((row) => (
                      <tr key={row.label}>
                        <td>
                          <span className={`barber-status-dot ${row.cls}`} />
                          {row.label}
                        </td>
                        <td>{row.count}</td>
                        <td>{stat.total > 0 ? pct((row.count / stat.total) * 100) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Top services */}
            <section className="barber-detail-section">
              <h3 className="barber-detail-heading">Top services</h3>
              {stat.topServices.length === 0 ? (
                <p className="barber-detail-empty">No data</p>
              ) : (
                <div className="mini-chart">
                  {stat.topServices.map((svc) => {
                    const maxCount = stat.topServices[0].count;
                    return (
                      <div key={svc.name} className="chart-row barber-chart-row">
                        <span title={svc.name}>{svc.name}</span>
                        <div className="chart-bar-track">
                          <div
                            className="chart-bar-fill"
                            style={{ width: `${(svc.count / maxCount) * 100}%` }}
                          />
                        </div>
                        <strong>{svc.count}</strong>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Peak demand */}
            <section className="barber-detail-section barber-detail-section--peak">
              <h3 className="barber-detail-heading">Peak demand</h3>
              <dl className="barber-peak-list">
                <div className="barber-peak-item">
                  <dt>Busiest day</dt>
                  <dd>{stat.peakDow}</dd>
                </div>
                <div className="barber-peak-item">
                  <dt>Busiest hour</dt>
                  <dd>{stat.peakHourLabel}</dd>
                </div>
                <div className="barber-peak-item">
                  <dt>Completed</dt>
                  <dd>{stat.completed} appts</dd>
                </div>
              </dl>
            </section>
          </div>
        </div>
      ) : null}
    </article>
  );
}

// ── Main page ────────────────────────────────────────────────────────────────

export default function AdminBarberStats() {
  const [range, setRange] = useState("mensual");
  const [stats, setStats] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");

    getBarberStatsRange(range)
      .then((data) => {
        if (!cancelled) setStats(data);
      })
      .catch((err) => {
        if (!cancelled) setError("Unable to load barber statistics.");
        console.error(err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [range]);

  const maxRevenue = Math.max(...stats.map((s) => s.revenue), 1);
  const totalRevenue = stats.reduce((sum, s) => sum + s.revenue, 0);
  const totalCompleted = stats.reduce((sum, s) => sum + s.completed, 0);

  function handleToggle(barberId) {
    setExpandedId((prev) => (prev === barberId ? null : barberId));
  }

  return (
    <section className="finance-shell" aria-labelledby="barber-stats-title">
      {/* Header */}
      <header className="finance-header">
        <p className="finance-tag">Analytics</p>
        <h1 id="barber-stats-title">Statistics by barber</h1>
        <p>Compare performance, revenue, and demand across all barbers.</p>
      </header>

      {/* Range chips */}
      <div className="finance-filter-row">
        {AVAILABLE_RANGES.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`filter-chip${item.id === range ? " active" : ""}`}
            onClick={() => setRange(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error ? <p className="finance-error">{error}</p> : null}

      {/* KPI summary */}
      <div className="finance-kpis">
        <article className="finance-kpi-card">
          <h2>Total revenue</h2>
          <strong>{currency.format(totalRevenue)}</strong>
        </article>
        <article className="finance-kpi-card">
          <h2>Completed appointments</h2>
          <strong>{totalCompleted}</strong>
        </article>
        <article className="finance-kpi-card">
          <h2>Active barbers</h2>
          <strong>{stats.length}</strong>
        </article>
      </div>

      {/* Revenue comparison bar chart */}
      <section className="finance-panel" aria-labelledby="revenue-chart-title">
        <div className="panel-title-row">
          <h2 id="revenue-chart-title">Revenue comparison</h2>
          {loading ? <span>Loading…</span> : null}
        </div>
        {stats.length === 0 && !loading ? (
          <p className="barber-stats-empty">No data for this period.</p>
        ) : (
          <div className="mini-chart">
            {stats.map((s) => (
              <div key={s.barberId} className="chart-row">
                <span>{s.barberName}</span>
                <div className="chart-bar-track">
                  <div
                    className="chart-bar-fill"
                    style={{ width: `${(s.revenue / maxRevenue) * 100}%` }}
                  />
                </div>
                <strong>{currency.format(s.revenue)}</strong>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Barber cards */}
      {stats.length > 0 ? (
        <section aria-labelledby="barber-cards-title">
          <div className="panel-title-row" style={{ marginBottom: "0.75rem" }}>
            <h2 id="barber-cards-title">Individual performance</h2>
            <span>{stats.length} barber{stats.length !== 1 ? "s" : ""}</span>
          </div>
          <div className="barber-stats-list">
            {stats.map((s) => (
              <BarberStatCard
                key={s.barberId}
                stat={s}
                expanded={expandedId === s.barberId}
                onToggle={() => handleToggle(s.barberId)}
              />
            ))}
          </div>
        </section>
      ) : null}
    </section>
  );
}
