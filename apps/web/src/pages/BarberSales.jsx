import { useEffect, useMemo, useState } from "react";
import { useBarber } from "../hooks/useBarber";
import { useBarberSales } from "../hooks/useBarberSales";
import "./BarberSales.css";

const PAYMENT_METHODS = [
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card" }
];

export default function BarberSales() {
  const { barber, loading: barberLoading, error: barberError } = useBarber();
  const [selectedProductId, setSelectedProductId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0].value);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");

  const { barberId, products, sales, loading, error: salesError, createSale } = useBarberSales(barber?.id);

  useEffect(() => {
    if (!selectedProductId && products.length > 0) {
      setSelectedProductId(products[0].id);
    }
  }, [products, selectedProductId]);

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

        <div className="product-table-card">
          <h2>Today's sales</h2>
          <p>List of sales recorded today by this barber.</p>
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
                    <td colSpan="4" className="cell-centered">
                      No sales recorded today.
                    </td>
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
    </section>
  );
}
