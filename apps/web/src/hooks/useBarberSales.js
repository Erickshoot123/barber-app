import { useEffect, useState, useCallback } from "react";
import { getProductsForSale, createProductSale, getBarberTodaySales } from "../services/productService";

export function useBarberSales(barberId) {
  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadProducts = useCallback(async () => {
    try {
      const catalog = await getProductsForSale();
      setProducts(catalog);
    } catch (fetchError) {
      setError(fetchError?.message || "No se pudieron cargar los productos.");
      setProducts([]);
    }
  }, []);

  const loadSales = useCallback(async () => {
    if (!barberId) {
      setSales([]);
      return;
    }

    try {
      const todaysSales = await getBarberTodaySales(barberId);
      setSales(todaysSales);
    } catch (fetchError) {
      setError(fetchError?.message || "No se pudieron cargar las ventas de hoy.");
      setSales([]);
    }
  }, [barberId]);

  useEffect(() => {
    if (!barberId) return;
    setLoading(true);
    setError("");
    Promise.all([loadProducts(), loadSales()])
      .catch((fetchError) => setError(fetchError?.message || "Error cargando datos de ventas."))
      .finally(() => setLoading(false));
  }, [barberId, loadProducts, loadSales]);

  const createSale = useCallback(
    async ({ productId, quantity, totalPrice, paymentMethod }) => {
      if (!barberId) {
        throw new Error("No se pudo identificar al barbero.");
      }

      setLoading(true);
      setError("");
      try {
        const sale = await createProductSale({ productId, barberId, quantity, totalPrice, paymentMethod });
        await loadProducts();
        await loadSales();
        return sale;
      } catch (saleError) {
        setError(saleError?.message || "No se pudo registrar la venta.");
        throw saleError;
      } finally {
        setLoading(false);
      }
    },
    [barberId, loadProducts, loadSales]
  );

  return {
    barberId,
    products,
    sales,
    loading,
    error,
    refresh: loadSales,
    createSale
  };
}
