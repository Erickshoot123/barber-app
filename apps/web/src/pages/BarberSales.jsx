import { useEffect, useMemo, useState } from "react";
import { useBarber } from "../hooks/useBarber";
import { useBarberSales } from "../hooks/useBarberSales";
import "./BarberSales.css";

const PAYMENT_METHODS = [
  { value: "cash", label: "Efectivo" },
  { value: "card", label: "Tarjeta" }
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
      setError("Selecciona un producto.");
      return;
    }

    if (!barberId) {
      setError("No se pudo identificar al barbero.");
      return;
    }

    if (quantity <= 0 || quantity > selectedProduct.stock) {
      setError("Cantidad inválida. Verifica el stock disponible.");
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
      setStatusMessage(`Venta registrada: ${selectedProduct.name} x${quantity}.`);
      setQuantity(1);
      setSelectedProductId(products.length > 0 ? products[0].id : "");
    } catch (saleError) {
      console.error("Error registrando venta:", saleError);
      setError(saleError?.message || "No se pudo registrar la venta.");
    }
  };

  return (
    <section className="barber-sales-shell">
      <header className="barber-sales-header">
        <div>
          <p className="section-tag">Terminal de ventas</p>
          <h1>Registro POS</h1>
          <p>Registra ventas de productos y controla el inventario desde la estación del barbero.</p>
          {barberError ? <p className="form-error">{barberError}</p> : null}
        </div>
      </header>

      <div className="product-sale-shell">
        <div className="sale-panel">
          <label>
            Producto
            <select
              value={selectedProduct?.id ?? ""}
              onChange={(e) => setSelectedProductId(e.target.value)}
              disabled={loading || barberLoading}
            >
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} - ${product.price.toFixed(2)} ({product.stock} en stock)
                </option>
              ))}
            </select>
          </label>

          <label>
            Cantidad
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
            Método de pago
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
            <p>Precio unitario</p>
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
            {loading || barberLoading ? "Actualizando..." : "Registrar venta"}
          </button>
        </div>

        <div className="product-table-card">
          <h2>Ventas del día</h2>
          <p>Lista de ventas realizadas hoy por este barbero.</p>
          <div className="table-wrap">
            <table className="sales-table">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Cant.</th>
                  <th>Total</th>
                  <th>Pago</th>
                </tr>
              </thead>
              <tbody>
                {sales.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="cell-centered">
                      No hay ventas registradas hoy.
                    </td>
                  </tr>
                ) : (
                  sales.map((sale) => (
                    <tr key={sale.id}>
                      <td>{sale.productName}</td>
                      <td>{sale.quantity}</td>
                      <td>${sale.totalPrice.toFixed(2)}</td>
                      <td>{sale.paymentMethod === "cash" ? "Efectivo" : "Tarjeta"}</td>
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
