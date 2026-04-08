import { useEffect, useMemo, useState } from "react";
import {
  AVAILABLE_RANGES,
  getRevenueSummaryByRange
} from "../services/financialReportsService";
import "./admin-finance.css";

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2
});

export default function AdminReportes() {
  const [range, setRange] = useState("mensual");
  const [summary, setSummary] = useState({
    totalRevenue: 0,
    completedCount: 0,
    averageTicket: 0,
    byDay: []
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchSummary = async () => {
      setLoading(true);
      setError("");
      try {
        const result = await getRevenueSummaryByRange(range);
        setSummary(result);
      } catch (fetchError) {
        console.error(fetchError);
        setError("Unable to load the report for this range.");
      } finally {
        setLoading(false);
      }
    };

    fetchSummary();
  }, [range]);

  const groupedRows = useMemo(() => {
    return summary.byDay.map((entry) => ({
      ...entry,
      revenue: currency.format(entry.value)
    }));
  }, [summary.byDay]);

  return (
    <section className="finance-shell" aria-labelledby="admin-reports-title">
      <header className="finance-header">
        <p className="finance-tag">Financial Reports</p>
        <h1 id="admin-reports-title">Revenue by time range</h1>
        <p>Filter revenue by weekly, monthly, semiannual, and annual periods.</p>
      </header>

      <div className="finance-filter-row">
        {AVAILABLE_RANGES.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`filter-chip ${item.id === range ? "active" : ""}`}
            onClick={() => setRange(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error ? <p className="finance-error">{error}</p> : null}

      <div className="finance-kpis">
        <article className="finance-kpi-card">
          <h2>Total revenue</h2>
          <strong>{currency.format(summary.totalRevenue)}</strong>
        </article>
        <article className="finance-kpi-card">
          <h2>Completed appointments</h2>
          <strong>{summary.completedCount}</strong>
        </article>
        <article className="finance-kpi-card">
          <h2>Average ticket</h2>
          <strong>{currency.format(summary.averageTicket)}</strong>
        </article>
      </div>

      <section className="finance-panel" aria-labelledby="summary-table-title">
        <div className="panel-title-row">
          <h2 id="summary-table-title">Summary table</h2>
          {loading ? <span>Loading...</span> : null}
        </div>

        <div className="table-wrap">
          <table className="finance-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Revenue</th>
              </tr>
            </thead>
            <tbody>
              {groupedRows.length === 0 ? (
                <tr>
                  <td colSpan={2}>No data available for this range.</td>
                </tr>
              ) : (
                groupedRows.map((row) => (
                  <tr key={row.date}>
                    <td>{row.date}</td>
                    <td>{row.revenue}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  );
}
