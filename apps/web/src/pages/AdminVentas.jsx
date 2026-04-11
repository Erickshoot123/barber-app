import { useEffect, useRef, useState } from "react";
import { getAdminProductSalesFiltered } from "../services/salesReportService";
import { getAllBarbers } from "../services/appointmentsService";
import LoadingSkeleton from "../components/ui/LoadingSkeleton";
import EmptyState from "../components/ui/EmptyState";
import "./admin-finance.css";

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2
});

const PAGE_SIZE = 20;

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function sevenDaysAgoStr() {
  const d = new Date();
  d.setDate(d.getDate() - 6);
  return d.toISOString().slice(0, 10);
}

function formatDateTime(isoString) {
  if (!isoString) return "—";
  const d = new Date(isoString);
  const date = d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const time = d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${date} ${time}`;
}

export default function AdminVentas() {
  const [startDate, setStartDate] = useState(sevenDaysAgoStr);
  const [endDate, setEndDate] = useState(todayStr);
  const [barberId, setBarberId] = useState("");
  const [allBarbers, setAllBarbers] = useState([]);

  const [data, setData] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [periodTotal, setPeriodTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const activeFilters = [barberId].filter(Boolean).length;

  // Load barbers once
  useEffect(() => {
    getAllBarbers()
      .then(setAllBarbers)
      .catch(() => {});
  }, []);

  // Load sales whenever filters or page change
  useEffect(() => {
    if (!startDate || !endDate) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const result = await getAdminProductSalesFiltered({
          startDate,
          endDate,
          barberId: barberId || null,
          page,
          pageSize: PAGE_SIZE
        });
        if (cancelled) return;
        setData(result.data);
        setTotalCount(result.totalCount);
        setPeriodTotal(result.periodTotal);
      } catch (err) {
        if (cancelled) return;
        setError(err.message || "Unable to load sales data.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => { cancelled = true; };
  }, [startDate, endDate, barberId, page]);

  const handleFilterChange = (setter) => (e) => {
    setter(e.target.value);
    setPage(1);
  };

  const resetFilters = () => {
    setStartDate(sevenDaysAgoStr());
    setEndDate(todayStr());
    setBarberId("");
    setPage(1);
  };

  return (
    <section className="finance-shell" aria-labelledby="ventas-title">
      {/* ── Header ── */}
      <header className="finance-header">
        <p className="finance-tag">Sales History</p>
        <h1 id="ventas-title">Product sales</h1>
        <p>All product transactions across barbers, filtered by date range.</p>
      </header>

      {/* ── Period KPI ── */}
      <div className="finance-kpis" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
        <article className="finance-kpi-card">
          <h2>Period total</h2>
          <strong>{currency.format(periodTotal)}</strong>
          <p>
            {startDate} → {endDate}
            {barberId
              ? ` · ${allBarbers.find((b) => b.id === barberId)?.name ?? "Barber"}`
              : " · All barbers"}
          </p>
        </article>
        <article className="finance-kpi-card">
          <h2>Transactions</h2>
          <strong>{totalCount.toLocaleString()}</strong>
          <p>Sales in the selected period</p>
        </article>
        {totalCount > 0 ? (
          <article className="finance-kpi-card">
            <h2>Average sale</h2>
            <strong>{currency.format(periodTotal / totalCount)}</strong>
            <p>Per transaction</p>
          </article>
        ) : null}
      </div>

      {/* ── Filters ── */}
      <section className="finance-panel" aria-label="Filters">
        <div className="hist-filter-grid">
          <label className="hist-filter-label">
            Start date
            <input
              type="date"
              value={startDate}
              max={endDate}
              onChange={handleFilterChange(setStartDate)}
            />
          </label>
          <label className="hist-filter-label">
            End date
            <input
              type="date"
              value={endDate}
              min={startDate}
              onChange={handleFilterChange(setEndDate)}
            />
          </label>
          <label className="hist-filter-label">
            Barber
            <select value={barberId} onChange={handleFilterChange(setBarberId)}>
              <option value="">All barbers</option>
              {allBarbers.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </label>
        </div>
        {activeFilters > 0 ? (
          <button type="button" className="hist-reset-btn" onClick={resetFilters}>
            Clear filters
          </button>
        ) : null}
      </section>

      {/* ── Table ── */}
      <section className="finance-panel history-panel" aria-labelledby="ventas-table-heading">
        <div className="panel-title-row">
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <h2 id="ventas-table-heading">Transactions</h2>
            {totalCount > 0 ? (
              <span className="hist-count-badge">{totalCount.toLocaleString()}</span>
            ) : null}
          </div>
        </div>

        {error ? (
          <div className="hist-error">
            {error}
            <button type="button" onClick={() => setPage((p) => p)}>Retry</button>
          </div>
        ) : null}

        {loading ? (
          <LoadingSkeleton rows={8} type="table" />
        ) : (
          <div className="table-wrap">
            <table className="finance-table hist-table">
              <thead>
                <tr>
                  <th>Date &amp; Time</th>
                  <th>Barber</th>
                  <th>Customer</th>
                  <th>Product</th>
                  <th>Qty</th>
                  <th>Payment</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {data.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ padding: 0 }}>
                      <EmptyState
                        icon="🛍️"
                        title="No sales found"
                        description="Try adjusting the date range or barber filter."
                        action={
                          activeFilters > 0 ? (
                            <button
                              type="button"
                              className="status-action-btn status-action-confirm"
                              onClick={resetFilters}
                            >
                              Clear filters
                            </button>
                          ) : null
                        }
                      />
                    </td>
                  </tr>
                ) : (
                  data.map((row) => (
                    <tr key={row.id}>
                      <td style={{ whiteSpace: "nowrap", color: "var(--color-text)" }}>
                        {formatDateTime(row.createdAt)}
                      </td>
                      <td style={{ color: "var(--color-text)" }}>{row.barberName}</td>
                      <td>
                        <span style={{ color: "var(--color-text-secondary)" }}>
                          {row.customerName}
                        </span>
                        {row.customerPhone ? (
                          <span style={{ display: "block", fontSize: "var(--text-xs)", color: "var(--color-text-muted)" }}>
                            {row.customerPhone}
                          </span>
                        ) : null}
                      </td>
                      <td style={{ color: "var(--color-text)" }}>{row.productName}</td>
                      <td style={{ textAlign: "center", fontWeight: 700, color: "var(--color-text)" }}>
                        {row.quantity}
                      </td>
                      <td style={{ textTransform: "capitalize" }}>{row.paymentMethod}</td>
                      <td style={{ fontWeight: 700, color: "var(--color-text)", whiteSpace: "nowrap" }}>
                        {currency.format(row.totalPrice)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {data.length > 0 ? (
                <tfoot>
                  <tr>
                    <td
                      colSpan={6}
                      style={{
                        textAlign: "right",
                        padding: "0.75rem",
                        fontSize: "var(--text-xs)",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        letterSpacing: "0.08em",
                        color: "var(--color-text-secondary)",
                        borderTop: "1px solid var(--color-border)"
                      }}
                    >
                      Period total
                    </td>
                    <td
                      style={{
                        fontWeight: 700,
                        color: "var(--color-gold)",
                        fontFamily: "var(--font-display)",
                        fontSize: "var(--text-base)",
                        whiteSpace: "nowrap",
                        borderTop: "1px solid var(--color-border)"
                      }}
                    >
                      {currency.format(periodTotal)}
                    </td>
                  </tr>
                </tfoot>
              ) : null}
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalCount > PAGE_SIZE ? (
          <div className="hist-pagination">
            <span className="hist-page-info">
              Page {page} of {totalPages} · {totalCount} records
            </span>
            <div className="hist-page-btns">
              <button
                type="button"
                className="hist-page-btn"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1 || loading}
              >
                ← Prev
              </button>
              <button
                type="button"
                className="hist-page-btn"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages || loading}
              >
                Next →
              </button>
            </div>
          </div>
        ) : null}
      </section>
    </section>
  );
}
