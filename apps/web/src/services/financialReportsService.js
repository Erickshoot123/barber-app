import { supabase } from "./supabaseClient";

const REPORT_RANGES = {
  semanal: 7,
  mensual: 30,
  semestral: 182,
  anual: 365
};

const toDateInput = (date) => date.toISOString().slice(0, 10);

const getRangeStart = (rangeKey) => {
  const days = REPORT_RANGES[rangeKey] ?? REPORT_RANGES.semanal;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));
  return toDateInput(start);
};

const getToday = () => toDateInput(new Date());

export async function getTodayAppointmentsChronological() {
  const today = getToday();

  if (!supabase) {
    return [];
  }

  const { data, error } = await supabase
    .from("appointments")
    .select(
      "id, appointment_date, appointment_time, status, total_price, customer_name, customer_phone, services(name, price)"
    )
    .eq("appointment_date", today)
    .order("appointment_time", { ascending: true });

  if (error) {
    throw error;
  }

  return (data ?? []).map((item) => ({
    id: item.id,
    appointmentDate: item.appointment_date,
    appointmentTime: item.appointment_time,
    status: item.status,
    totalPrice: Number(item.total_price ?? item.services?.price ?? 0),
    customerName: item.customer_name || "Customer",
    customerPhone: item.customer_phone || "-",
    serviceName: item.services?.name || "Service"
  }));
}

export async function getDailyCashCut() {
  const today = getToday();

  if (!supabase) {
    return { total: 0, completedCount: 0 };
  }

  const { data, error } = await supabase
    .from("appointments")
    .select("total_price")
    .eq("appointment_date", today)
    .eq("status", "completed")

  if (error) {
    throw error;
  }

  const total = (data ?? []).reduce((sum, row) => sum + Number(row.total_price ?? 0), 0);
  return { total, completedCount: (data ?? []).length };
}

export async function getRevenueSummaryByRange(rangeKey = "semanal") {
  const startDate = getRangeStart(rangeKey);
  const endDate = getToday();

  if (!supabase) {
    return {
      rangeKey,
      totalRevenue: 0,
      completedCount: 0,
      averageTicket: 0,
      byDay: []
    };
  }

  const { data, error } = await supabase
    .from("appointments")
    .select("appointment_date, total_price")
    .eq("status", "completed")
    .gte("appointment_date", startDate)
    .lte("appointment_date", endDate)
    .order("appointment_date", { ascending: true });

  if (error) {
    throw error;
  }

  const byDayMap = new Map();
  let totalRevenue = 0;

  (data ?? []).forEach((row) => {
    const amount = Number(row.total_price ?? 0);
    totalRevenue += amount;
    byDayMap.set(row.appointment_date, (byDayMap.get(row.appointment_date) ?? 0) + amount);
  });

  const byDay = Array.from(byDayMap.entries()).map(([date, value]) => ({ date, value }));
  const completedCount = (data ?? []).length;
  const averageTicket = completedCount > 0 ? totalRevenue / completedCount : 0;

  return {
    rangeKey,
    totalRevenue,
    completedCount,
    averageTicket,
    byDay
  };
}

export async function getBarberPayout(barberId, payoutDate) {
  if (!supabase || !barberId || !payoutDate) {
    return {
      service_total: 0,
      product_total: 0,
      service_commission: 0,
      product_commission: 0,
      total_payout: 0
    };
  }

  const { data, error } = await supabase.rpc("get_barber_payout", {
    p_barber_id: barberId,
    p_date: payoutDate
  });

  if (error) {
    throw error;
  }

  return data ?? {
    service_total: 0,
    product_total: 0,
    service_commission: 0,
    product_commission: 0,
    total_payout: 0
  };
}

export async function getBarberPayoutRange(barberId, startDate, endDate) {
  if (!supabase || !barberId || !startDate || !endDate) {
    return {
      service_total: 0,
      product_total: 0
    };
  }

  const { data: appointments, error: appointmentsError } = await supabase
    .from("appointments")
    .select("total_price")
    .eq("barber_id", barberId)
    .eq("status", "completed")
    .gte("appointment_date", startDate)
    .lte("appointment_date", endDate)

  if (appointmentsError) {
    throw appointmentsError;
  }

  const { data: productSales, error: salesError } = await supabase
    .from("product_sales")
    .select("total_price")
    .eq("barber_id", barberId)
    .gte("created_at", startDate)
    .lte("created_at", endDate + "T23:59:59")

  if (salesError) {
    throw salesError;
  }

  const serviceTotal = (appointments ?? []).reduce((sum, item) => sum + Number(item.total_price ?? 0), 0);
  const productTotal = (productSales ?? []).reduce((sum, item) => sum + Number(item.total_price ?? 0), 0);

  return {
    service_total: serviceTotal,
    product_total: productTotal
  };
}

export const AVAILABLE_RANGES = [
  { id: "semanal", label: "Weekly" },
  { id: "mensual", label: "Monthly" },
  { id: "semestral", label: "Semiannual" },
  { id: "anual", label: "Annual" }
];
