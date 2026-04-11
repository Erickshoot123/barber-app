import { useEffect, useMemo, useState } from "react";
import { useBarber } from "../hooks/useBarber";
import { useBarberSales } from "../hooks/useBarberSales";
import { getBarberSalesRange } from "../services/salesReportService";
import "./BarberSales.css";

const PAYMENT_METHODS = [
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card" }
];

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2
});

function toLocalDateStr(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDateTime(isoString) {
  if (!isoString) return "—";
  const d = new Date(isoString);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) +
    " " +
    d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
}

function sevenDaysAgo() {
  const d = new Date();
  d.setDate(d.getDate() - 6);
  return toLocalDateStr(d);
}

export default function BarberSales() {
  const { barber, loading: barberLoading, error: barberError } = useBarber();
  const [selectedProductId, setSelectedProductId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0].value);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");

  const { barberId, products, sales, loading, error: salesError, createSale } = useBarberSales(barber?.id);

  // ── History range ──────────────────────────────────────────────
  const todayStr = useMemo(() => toLocalDateStr(new Date()), []);
  const [histStart, setHistStart] = useState(sevenDaysAgo);
  const [histEnd, setHistEnd] = useState(todayStr);
  const [histData, setHistData] = useState([]);
  const [histTotal, setHistTotal] = useState(0);
  const [histLoading, setHistLoading] = useState(false);
  const [histError, setHistError] = useState("");

  useEffect(() => {
    if (!selectedProductId && products.length > 0) {
      setSelectedProductId(products[0].id);
    }
  }, [products, selectedProductId]);

  // Load history whenever barberId or date range changes
  useEffect(() => {
    if (!barberId || !histStart || !histEnd) return;
    let cancelled = false;

    setHistLoading(true);
    setHistError("");

    getBarberSalesRange(barberId, histStart, histEnd)
      .then((result) => {
        if (cancelled) return;
        setHistData(result.data);
        setHistTotal(result.periodTotal);
      })
      .catch((err) => {
        if (cancelled) return;
        setHistError(err.message || "Unable to load sales history.");
      })
      .finally(() => {
        if (!cancelled) setHistLoading(false);
      });

    return () => { cancelled = true; };
  }, [barberId, histStart, histEnd]);

  const selectedProduct = useMemo(
    () => products.find((product) => product.id === selectedProductId) ?? products[0] ?? null,
    [products, selectedProductId]
  );

  const subtotal = selectedProduct ? selectedProduct.price * quantity : 0;

  const handleConfirm = async () => {
    if (!selectedProduct) {
      setError("Please select a product.");
      return;
    }
    if (!barberId) {
      setError("Unable to identify the barber.");
      return;
    }
    if (quantity <= 0 || quantity > selectedProduct.stock) {
      setError("Invalid quantity. Check available stock.");
      return;
    }

    setError("");
    setStatusMessage("");

    try {
      await createSale({
        productId: selectedProduct.id,
        quantity,
        totalPrice: Number((selectedProduct.price * quantity).toFixed(2)),
        paymentMethod
      });
      setStatusMessage(`Sale recorded: ${selectedProduct.name} x${quantity}.`);
      setQuantity(1);
      setSelectedProductId(products.length > 0 ? products[0].id : "");
      // Refresh history if today is within range
      if (histEnd >= todayStr) {
        getBarberSalesRange(barberId, histStart, histEnd).then((r) => {
          setHistData(r.data);
          setHistTotal(r.periodTotal);
        }).catch(() => {});
      }
    } catch (saleError) {
      console.error("Error registrando venta:", saleError);
      setError(saleError?.message || "Unable to record the sale.");
    }
  };

  return (
    <section className="barber-sales-shell">
      <header className="barber-sales-header">
        <div>
          <p className="section-tag">Sales terminal</p>
          <h1>POS Register</h1>
          <p>Record product sales and manage inventory from the barber station.</p>
          {barberError ? <p className="form-error">{barberError}</p> : null}
        </div>
      </header>

      {/* ── POS + Today's sales ── */}
      <div className="product-sale-shell">
        <div className="sale-panel">
          <label>
            Product
            <select
              value={selectedProduct?.id ?? ""}
              onChange={(e) => setSelectedProductId(e.target.value)}
              disabled={loading || barberLoading}
            >
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} - ${product.price.toFixed(2)} ({product.stock} in stock)
                </option>
              ))}
            </select>
          </label>

          <label>
            Quantity
            <input
              type="number"
              min="1"
              max={selectedProduct?.stock ?? 1}
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              disabled={loading || barberLoading}
            />
          </label>

          <label>
            Payment method
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              disabled={loading || barberLoading}
            >
              {PAYMENT_METHODS.map((method) => (
                <option key={method.value} value={method.value}>
                  {method.label}
                </option>
              ))}
            </select>
          </label>

          <div className="summary-card">
            <p>Unit price</p>
            <strong>${selectedProduct?.price.toFixed(2) ?? "0.00"}</strong>
            <p>Total</p>
            <strong>${subtotal.toFixed(2)}</strong>
          </div>

          {error ? <p className="form-error">{error}</p> : null}
          {statusMessage ? <p className="toast-success">{statusMessage}</p> : null}
          {salesError ? <p className="form-error">{salesError}</p> : null}

          <button
            className="button button-primary"
            onClick={handleConfirm}
            disabled={loading || barberLoading || !selectedProduct || subtotal <= 0}
          >
            {loading || barberLoading ? "Updating..." : "Record sale"}
          </button>
        </div>

        {/* Today's quick view */}
        <div className="product-table-card">
          <h2>Today's sales</h2>
          <p>Sales recorded today by this barber.</p>
          <div className="table-wrap">
            <table className="sales-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Qty</th>
                  <th>Total</th>
                  <th>Payment</th>
                </tr>
              </thead>
              <tbody>
                {sales.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="cell-centered">No sales recorded today.</td>
                  </tr>
                ) : (
                  sales.map((sale) => (
                    <tr key={sale.id}>
                      <td>{sale.productName}</td>
                      <td>{sale.quantity}</td>
                      <td>${sale.totalPrice.toFixed(2)}</td>
                      <td>{sale.paymentMethod === "cash" ? "Cash" : "Card"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ── Sales History ── */}
      <div className="product-table-card" style={{ marginTop: "1.25rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "1rem", marginBottom: "1rem" }}>
          <div>
            <h2>Sales history</h2>
            <p>Your product sales for the selected period.</p>
          </div>
          {/* Period total */}
          {!histLoading && histData.length > 0 ? (
            <div style={{
              background: "rgba(200,169,110,0.08)",
              border: "1px solid rgba(200,169,110,0.2)",
              borderRadius: "var(--radius-md)",
              padding: "0.65rem 1rem",
              textAlign: "right"
            }}>
              <p style={{ margin: 0, fontSize: "var(--text-xs)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--color-text-secondary)" }}>
                Period total
              </p>
              <strong style={{ color: "var(--color-gold)", fontFamily: "var(--font-display)", fontSize: "var(--text-xl)" }}>
                {currency.format(histTotal)}
              </strong>
            </div>
          ) : null}
        </div>

        {/* Date range picker */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem", marginBottom: "1rem" }}>
          <label style={{ display: "flex", flexDirection: "column", gap: "0.35rem", fontSize: "var(--text-xs)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", color: "var(--color-text-secondary)" }}>
            From
            <input
              type="date"
              value={histStart}
              max={histEnd}
              onChange={(e) => setHistStart(e.target.value)}
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: "0.35rem", fontSize: "var(--text-xs)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", color: "var(--color-text-secondary)" }}>
            To
            <input
              type="date"
              value={histEnd}
              min={histStart}
              max={todayStr}
              onChange={(e) => setHistEnd(e.target.value)}
            />
          </label>
        </div>

        {histError ? (
          <p style={{ color: "var(--color-error, #e05252)", fontSize: "var(--text-sm)", margin: "0 0 0.75rem" }}>{histError}</p>
        ) : null}

        <div className="table-wrap">
          <table className="sales-table">
            <thead>
              <tr>
                <th>Date &amp; Time</th>
                <th>Product</th>
                <th>Qty</th>
                <th>Payment</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {histLoading ? (
                <tr>
                  <td colSpan="5" className="cell-centered">Loading…</td>
                </tr>
              ) : histData.length === 0 ? (
                <tr>
                  <td colSpan="5" className="cell-centered">No sales in this period.</td>
                </tr>
              ) : (
                histData.map((row) => (
                  <tr key={row.id}>
                    <td style={{ whiteSpace: "nowrap" }}>{formatDateTime(row.createdAt)}</td>
                    <td>{row.productName}</td>
                    <td>{row.quantity}</td>
                    <td style={{ textTransform: "capitalize" }}>{row.paymentMethod}</td>
                    <td style={{ fontWeight: 700 }}>${row.totalPrice.toFixed(2)}</td>
                  </tr>
                ))
              )}
            </tbody>
            {!histLoading && histData.length > 0 ? (
              <tfoot>
                <tr>
                  <td
                    colSpan={4}
                    style={{
                      textAlign: "right",
                      padding: "0.65rem",
                      fontSize: "var(--text-xs)",
                      fontWeight: 700,
                      textTransform: "uppercase",
                      letterSpacing: "0.07em",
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
                      borderTop: "1px solid var(--color-border)"
                    }}
                  >
                    {currency.format(histTotal)}
                  </td>
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      </div>
    </section>
  );
}
