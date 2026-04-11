import { useEffect, useRef, useState } from "react";
import { searchGuestCustomers } from "../services/guestCustomersService";
import { getGuestCustomerHistory } from "../services/appointmentsService";
import LoadingSkeleton from "../components/ui/LoadingSkeleton";
import EmptyState from "../components/ui/EmptyState";
import "./admin-finance.css";
import "./AdminClientes.css";

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2
});

function getInitials(name = "") {
  return name
    .trim()
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

export default function AdminClientes() {
  const [searchInput, setSearchInput] = useState("");
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [detailCustomer, setDetailCustomer] = useState(null);
  const [detailHistory, setDetailHistory] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  const debounceRef = useRef(null);

  // Close detail modal on Escape
  useEffect(() => {
    const handler = (event) => {
      if (event.key === "Escape") closeDetail();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  // Initial load + debounced search
  useEffect(() => {
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      runSearch(searchInput);
    }, 300);
    return () => clearTimeout(debounceRef.current);
  }, [searchInput]);

  const runSearch = async (term) => {
    setLoading(true);
    setError("");
    try {
      const results = await searchGuestCustomers(term);
      setCustomers(results);
    } catch (err) {
      setError(err.message || "Unable to load customers.");
    } finally {
      setLoading(false);
    }
  };

  const openDetail = async (customer) => {
    setDetailCustomer(customer);
    setDetailHistory(null);
    setDetailError("");
    setDetailLoading(true);
    try {
      const history = await getGuestCustomerHistory(customer.phone);
      setDetailHistory(history);
    } catch (err) {
      setDetailError(err.message || "Unable to load customer history.");
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetail = () => {
    setDetailCustomer(null);
    setDetailHistory(null);
    setDetailError("");
  };

  return (
    <section className="clientes-shell" aria-labelledby="clientes-title">
      {/* ── Page Header ── */}
      <header className="finance-header">
        <p className="finance-tag">Client Management</p>
        <h1 id="clientes-title">Guest Clients</h1>
        <p>Search by name, phone, or email to view appointment history and spending.</p>
      </header>

      {/* ── Search ── */}
      <div className="finance-panel">
        <div className="clientes-search-wrap">
          <span className="clientes-search-icon" aria-hidden="true">🔍</span>
          <input
            type="search"
            className="clientes-search-input"
            placeholder="Search by name, phone, or email…"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label="Search clients"
          />
        </div>
      </div>

      {/* ── Results ── */}
      <section className="finance-panel" aria-labelledby="clientes-results-heading">
        <div className="panel-title-row">
          <h2 id="clientes-results-heading">
            {searchInput.trim() ? "Search results" : "Recent clients"}
          </h2>
          {!loading && customers.length > 0 ? (
            <span className="clientes-stat">{customers.length} shown</span>
          ) : null}
        </div>

        {error ? (
          <p style={{ color: "var(--color-error)", fontSize: "var(--text-sm)" }}>{error}</p>
        ) : null}

        {loading ? (
          <LoadingSkeleton rows={6} type="table" />
        ) : (
          <div className="table-wrap">
            <table className="finance-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>Email</th>
                  <th>Visits</th>
                  <th>Last visit</th>
                  <th>Total spent</th>
                </tr>
              </thead>
              <tbody>
                {customers.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ padding: 0 }}>
                      <EmptyState
                        icon="👤"
                        title="No clients found"
                        description={
                          searchInput.trim()
                            ? "Try a different name, phone, or email."
                            : "Guest clients will appear here once they book an appointment."
                        }
                      />
                    </td>
                  </tr>
                ) : (
                  customers.map((customer) => (
                    <tr
                      key={customer.id}
                      className="clientes-row"
                      onClick={() => openDetail(customer)}
                      title="Click to view history"
                    >
                      <td>
                        <div className="client-cell">
                          <div className="client-avatar">{getInitials(customer.name)}</div>
                          {customer.name}
                        </div>
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>{customer.phone || "—"}</td>
                      <td style={{ color: "var(--color-text-secondary)" }}>{customer.email || "—"}</td>
                      <td style={{ fontWeight: 700, color: "var(--color-text)", textAlign: "center" }}>
                        {customer.totalVisits}
                      </td>
                      <td style={{ whiteSpace: "nowrap", color: "var(--color-text-secondary)" }}>
                        {customer.lastVisit ?? "—"}
                      </td>
                      <td style={{ fontWeight: 700, color: "var(--color-text)", whiteSpace: "nowrap" }}>
                        {currency.format(customer.totalSpent)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ── Detail Modal ── */}
      {detailCustomer ? (
        <div
          className="clientes-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clientes-detail-name"
          onClick={(e) => { if (e.target === e.currentTarget) closeDetail(); }}
        >
          <div className="clientes-detail-panel">
            <div className="clientes-detail-header">
              <div>
                <h2 id="clientes-detail-name" className="clientes-detail-name">{detailCustomer.name}</h2>
                <p className="clientes-detail-meta">
                  {[detailCustomer.phone, detailCustomer.email].filter(Boolean).join(" · ")}
                </p>
              </div>
              <button
                type="button"
                className="clientes-detail-close"
                onClick={closeDetail}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            {/* Stats strip */}
            <div className="clientes-stats-strip">
              <div className="clientes-stat-card">
                <strong>{detailCustomer.totalVisits}</strong>
                <small>Total visits</small>
              </div>
              <div className="clientes-stat-card">
                <strong>{detailCustomer.lastVisit ?? "—"}</strong>
                <small>Last visit</small>
              </div>
              <div className="clientes-stat-card">
                <strong>{currency.format(detailCustomer.totalSpent)}</strong>
                <small>Total spent</small>
              </div>
            </div>

            {/* History */}
            <p className="clientes-history-title">Appointment history</p>

            {detailLoading ? (
              <LoadingSkeleton rows={4} type="list" />
            ) : detailError ? (
              <p style={{ color: "var(--color-error)", fontSize: "var(--text-sm)" }}>{detailError}</p>
            ) : detailHistory && detailHistory.appointments.length > 0 ? (
              detailHistory.appointments.map((item) => (
                <div key={item.id} className="clientes-history-entry">
                  <div className="clientes-history-row">
                    <div>
                      <p className="clientes-history-service">{item.serviceName}</p>
                      <p className="clientes-history-date">
                        {item.appointmentDate} · {String(item.appointmentTime ?? "").slice(0, 5)}
                      </p>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <span className={`status-badge status-${item.status}`}>{item.status}</span>
                      <p className="clientes-history-price" style={{ marginTop: "0.35rem" }}>
                        {currency.format(item.totalPrice)}
                      </p>
                    </div>
                  </div>
                  {detailHistory.productsByAppointment?.[item.id]?.length > 0 ? (
                    <ul className="clientes-products-list">
                      {detailHistory.productsByAppointment[item.id].map((p, idx) => (
                        <li key={`${item.id}-${idx}`}>
                          {p.productName} × {p.quantity} · {currency.format(p.totalPrice)}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ))
            ) : (
              <div className="clientes-empty">No appointment history found for this customer.</div>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
