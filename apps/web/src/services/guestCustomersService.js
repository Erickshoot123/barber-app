import { supabase } from "./supabaseClient";

const isDev = import.meta.env.DEV;
const logError = (message, error) => {
  if (isDev) console.error(message, error);
};

const assertSupabase = () => {
  if (!supabase) {
    throw new Error("Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.");
  }
};

/**
 * Search guest_customers by name, phone, or email.
 * Returns each customer enriched with appointment stats:
 * totalVisits, lastVisit, totalSpent.
 * Empty searchTerm returns the 50 most recently updated customers.
 */
export async function searchGuestCustomers(searchTerm = "") {
  assertSupabase();

  let query = supabase
    .from("guest_customers")
    .select("id, name, phone, email, created_at")
    .order("created_at", { ascending: false })
    .limit(50);

  const term = searchTerm.trim();
  if (term) {
    query = query.or(`name.ilike.%${term}%,phone.ilike.%${term}%,email.ilike.%${term}%`);
  }

  const { data: customers, error: customersError } = await query;

  if (customersError) {
    logError("Error searchGuestCustomers", customersError);
    throw new Error("Unable to search customers. Please try again.");
  }

  if (!customers || customers.length === 0) return [];

  // Batch-fetch appointment stats by phone to avoid N+1
  const phones = customers.map((c) => c.phone).filter(Boolean);

  const { data: appointments, error: apptError } = await supabase
    .from("appointments")
    .select("customer_phone, status, appointment_date, total_price")
    .in("customer_phone", phones);

  if (apptError) {
    logError("Error searchGuestCustomers - appointments", apptError);
    throw new Error("Unable to load customer appointment data.");
  }

  // Group appointments by phone
  const apptsByPhone = (appointments ?? []).reduce((acc, appt) => {
    const phone = appt.customer_phone;
    if (!acc[phone]) acc[phone] = [];
    acc[phone].push(appt);
    return acc;
  }, {});

  return customers.map((customer) => {
    const appts = apptsByPhone[customer.phone] ?? [];
    const completedAppts = appts.filter((a) => a.status === "completed");
    const sortedDates = appts
      .filter((a) => a.appointment_date)
      .map((a) => a.appointment_date)
      .sort();

    return {
      id: customer.id,
      name: customer.name,
      phone: customer.phone ?? "",
      email: customer.email ?? "",
      createdAt: customer.created_at,
      totalVisits: appts.length,
      lastVisit: sortedDates.length > 0 ? sortedDates[sortedDates.length - 1] : null,
      totalSpent: completedAppts.reduce((sum, a) => sum + Number(a.total_price ?? 0), 0)
    };
  });
}
