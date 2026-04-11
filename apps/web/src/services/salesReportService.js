import { supabase } from "./supabaseClient";

const isDev = import.meta.env.DEV;
const logError = (msg, err) => { if (isDev) console.error(msg, err); };

const toDateInput = (date) => date.toISOString().slice(0, 10);

/**
 * Paginated product_sales for admin.
 * Joins barber, product, and appointment (for customer info — nullable).
 * Also returns periodTotal: sum of ALL matching rows (not just the page).
 */
export async function getAdminProductSalesFiltered({
  startDate,
  endDate,
  barberId = null,
  page = 1,
  pageSize = 20
}) {
  if (!supabase) return { data: [], totalCount: 0, periodTotal: 0 };

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const endTs = endDate + "T23:59:59";

  let pageQuery = supabase
    .from("product_sales")
    .select(
      `id,
       created_at,
       quantity,
       total_price,
       payment_method,
       barbers(name),
       products(name),
       appointments(customer_name, customer_phone)`,
      { count: "exact" }
    )
    .gte("created_at", startDate)
    .lte("created_at", endTs)
    .order("created_at", { ascending: false })
    .range(from, to);

  let totalQuery = supabase
    .from("product_sales")
    .select("total_price")
    .gte("created_at", startDate)
    .lte("created_at", endTs);

  if (barberId) {
    pageQuery = pageQuery.eq("barber_id", barberId);
    totalQuery = totalQuery.eq("barber_id", barberId);
  }

  const [pageResult, totalResult] = await Promise.all([pageQuery, totalQuery]);

  if (pageResult.error) {
    logError("getAdminProductSalesFiltered page", pageResult.error);
    throw new Error("Unable to load sales data.");
  }
  if (totalResult.error) {
    logError("getAdminProductSalesFiltered total", totalResult.error);
    throw new Error("Unable to compute period total.");
  }

  const periodTotal = (totalResult.data ?? []).reduce(
    (sum, r) => sum + Number(r.total_price ?? 0),
    0
  );

  return {
    data: (pageResult.data ?? []).map((s) => ({
      id: s.id,
      createdAt: s.created_at,
      barberName: s.barbers?.name ?? "—",
      productName: s.products?.name ?? "—",
      customerName: s.appointments?.customer_name ?? "—",
      customerPhone: s.appointments?.customer_phone ?? "",
      quantity: Number(s.quantity ?? 0),
      totalPrice: Number(s.total_price ?? 0),
      paymentMethod: s.payment_method ?? "—"
    })),
    totalCount: pageResult.count ?? 0,
    periodTotal
  };
}

/**
 * All product_sales for a specific barber in a date range.
 * Used by the barber's own history view.
 */
export async function getBarberSalesRange(barberId, startDate, endDate) {
  if (!supabase || !barberId) return { data: [], periodTotal: 0 };

  const { data, error } = await supabase
    .from("product_sales")
    .select("id, created_at, quantity, total_price, payment_method, products(name)")
    .eq("barber_id", barberId)
    .gte("created_at", startDate)
    .lte("created_at", endDate + "T23:59:59")
    .order("created_at", { ascending: false });

  if (error) {
    logError("getBarberSalesRange", error);
    throw new Error("Unable to load sales history.");
  }

  const rows = (data ?? []).map((s) => ({
    id: s.id,
    createdAt: s.created_at,
    productName: s.products?.name ?? "Product",
    quantity: Number(s.quantity ?? 0),
    totalPrice: Number(s.total_price ?? 0),
    paymentMethod: s.payment_method ?? "—"
  }));

  return {
    data: rows,
    periodTotal: rows.reduce((sum, r) => sum + r.totalPrice, 0)
  };
}

export async function getDailyProductRevenue() {
  if (!supabase) {
    return { cashTotal: 0, terminalTotal: 0, totalRevenue: 0 };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const startIso = today.toISOString();
  const endIso = tomorrow.toISOString();

  const { data, error } = await supabase
    .from("product_sales")
    .select("payment_method, total_price")
    .gte("created_at", startIso)
    .lt("created_at", endIso);

  if (error) {
    throw error;
  }

  return (data ?? []).reduce(
    (acc, row) => {
      const amount = Number(row.total_price ?? 0);
      const method = String(row.payment_method ?? "").toLowerCase();

      if (method.includes("efectivo")) {
        acc.cashTotal += amount;
      } else if (method.includes("terminal")) {
        acc.terminalTotal += amount;
      } else {
        acc.otherTotal += amount;
      }

      acc.totalRevenue += amount;
      return acc;
    },
    { cashTotal: 0, terminalTotal: 0, otherTotal: 0, totalRevenue: 0 }
  );
}
