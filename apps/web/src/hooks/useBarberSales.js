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
      setError(fetchError?.message || "Unable to load products.");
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
      setError(fetchError?.message || "Unable to load today's sales.");
      setSales([]);
    }
  }, [barberId]);

  useEffect(() => {
    if (!barberId) return;
    setLoading(true);
    setError("");
    Promise.all([loadProducts(), loadSales()])
      .catch((fetchError) => setError(fetchError?.message || "Error loading sales data."))
      .finally(() => setLoading(false));
  }, [barberId, loadProducts, loadSales]);

  const createSale = useCallback(
    async ({ productId, quantity, totalPrice, paymentMethod }) => {
      if (!barberId) {
        throw new Error("Unable to identify the barber.");
      }

      setLoading(true);
      setError("");
      try {
        const sale = await createProductSale({ productId, barberId, quantity, totalPrice, paymentMethod });
        await loadProducts();
        await loadSales();
        return sale;
      } catch (saleError) {
        setError(saleError?.message || "Unable to register the sale.");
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
