import { supabase } from "./supabaseClient";

const toDateInput = (date) => date.toISOString().slice(0, 10);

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
