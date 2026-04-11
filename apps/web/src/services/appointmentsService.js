import { supabase } from "./supabaseClient";

const isDev = import.meta.env.DEV;
const logError = (message, error) => {
  if (isDev) {
    console.error(message, error);
  }
};

const assertSupabase = () => {
  if (!supabase) {
    throw new Error("Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.");
  }
};

const E164_PHONE_REGEX = /^\+[1-9]\d{1,14}$/;

export async function getServicesCatalog() {
  assertSupabase();

  const { data, error } = await supabase
    .from("services")
    .select("id, name, description, duration_minutes, price, category, is_active")
    .order("name", { ascending: true });

  if (error) {
    logError("Error in getServicesCatalog", error);
    throw new Error("Unable to load the services catalog. Please try again later.");
  }

  if (!data || data.length === 0) {
    throw new Error("No services are available at this time.");
  }

  return data.map((service) => ({
    id: service.id,
    name: service.name,
    description: service.description ?? "",
    durationMinutes: Number(service.duration_minutes ?? 0),
    price: Number(Number(service.price ?? 0).toFixed(2)),
    category: service.category ?? "",
    isActive: Boolean(service.is_active)
  }));
}

export async function getBarbersCatalog() {
  assertSupabase();

  const { data, error } = await supabase
    .from("barbers")
    .select("id, user_id, name, is_available")
    .eq("is_available", true)
    .not("user_id", "is", null)
    .order("id", { ascending: true });

  if (error) {
    logError("Error in getBarbersCatalog", error);
    throw new Error("Unable to load the barbers catalog. Please try again later.");
  }

  if (!data || data.length === 0) {
    throw new Error("No barbers are available at this time.");
  }

  return data.map((barber) => ({
    id: barber.id,
    name: barber.name || "Barber"
  }));
}

export async function bookAppointment({
  barberId,
  serviceId,
  customerName,
  customerPhone,
  customerEmail,
  appointmentDate,
  appointmentTime
}) {
  assertSupabase();

  const rpc = await supabase.rpc("book_appointment", {
    p_barber_id: barberId,
    p_service_id: serviceId,
    p_customer_name: customerName,
    p_customer_phone: customerPhone,
    p_customer_email: customerEmail,
    p_appointment_date: appointmentDate,
    p_appointment_time: appointmentTime
  });

  if (rpc.error) {
    // Full error dump — always visible so we can diagnose Supabase RPC issues
    console.error("[book_appointment] RPC error (full):", JSON.stringify(rpc.error, null, 2));
    console.error("[book_appointment] code:", rpc.error.code, "| message:", rpc.error.message, "| details:", rpc.error.details, "| hint:", rpc.error.hint);
    logError("Error book_appointment RPC", rpc.error);
    if (rpc.error.message?.includes("Horario ocupado")) {
      return { success: false, conflict: true, message: "Time slot is already booked. Please choose another time." };
    }
    throw rpc.error;
  }

  if (!rpc.data) {
    return { success: false, conflict: true, message: "Time slot is already booked. Please choose another time." };
  }

  if (!rpc.data.success) {
    return { success: false, conflict: true, message: rpc.data.message || "Time slot is already booked. Please choose another time." };
  }

  return { success: true, conflict: false, appointmentId: rpc.data.appointment_id };
}

export async function getAvailableSlots(barberId, appointmentDate, allSlots = null, serviceDuration = 30, excludeAppointmentId = null) {
  assertSupabase();

  const fallbackSlots = ["09:00", "10:30", "12:00", "14:30", "16:00", "18:00"];
  const candidateSlots = Array.isArray(allSlots) && allSlots.length > 0 ? allSlots : fallbackSlots;

  let appointmentsQuery = supabase
    .from("appointments")
    .select("appointment_time")
    .eq("barber_id", barberId)
    .eq("appointment_date", appointmentDate)
    .neq("status", "cancelled");

  if (excludeAppointmentId && excludeAppointmentId !== "undefined") {
    appointmentsQuery = appointmentsQuery.neq("id", excludeAppointmentId);
  }

  // Run appointments and blocked_slots queries in parallel.
  // blocked_slots degrades gracefully if the table doesn't exist yet.
  const blockedPromise = supabase
    .from("blocked_slots")
    .select("start_time, end_time")
    .eq("date", appointmentDate)
    .or(`barber_id.eq.${barberId},barber_id.is.null`)
    .then((r) => r)
    .catch(() => ({ data: [], error: null }));

  const [appointmentsResult, blockedResult] = await Promise.all([
    appointmentsQuery,
    blockedPromise
  ]);

  if (appointmentsResult.error) {
    logError("Error getAvailableSlots", appointmentsResult.error);
    throw new Error("Unable to load available time slots.");
  }

  if (blockedResult.error) {
    logError("Error getAvailableSlots blocked_slots", blockedResult.error);
  }

  const toMinutes = (timeStr) => {
    const [h, m] = String(timeStr).split(":").map(Number);
    return h * 60 + m;
  };

  const bookedIntervals = (appointmentsResult.data ?? []).map((item) => ({
    start: toMinutes(item.appointment_time),
    end: toMinutes(item.appointment_time) + serviceDuration
  }));

  const blockedIntervals = (blockedResult.data ?? []).map((item) => ({
    start: toMinutes(item.start_time),
    end: toMinutes(item.end_time)
  }));

  return candidateSlots.filter((slot) => {
    const slotStart = toMinutes(slot);
    const slotEnd = slotStart + serviceDuration;
    const overlaps = ({ start, end }) => slotStart < end && slotEnd > start;
    return !bookedIntervals.some(overlaps) && !blockedIntervals.some(overlaps);
  });
}

export async function createGuestAppointment(payload) {
  assertSupabase();

  const normalizedPhone = String(payload.phone || "").trim().replace(/[\s-()]/g, "");
  if (!E164_PHONE_REGEX.test(normalizedPhone)) {
    throw new Error("Phone must be in international E.164 format, e.g. +5215512345678.");
  }

  if (!payload.customerName?.trim()) {
    throw new Error("Enter the customer's name.");
  }

  if (!payload.customerEmail?.trim()) {
    throw new Error("Enter the customer's email address.");
  }

  if (!payload.barberId) {
    throw new Error("Select the barber for the appointment.");
  }

  if (!payload.serviceId) {
    throw new Error("Select the service for the appointment.");
  }

  if (!payload.date || !payload.time) {
    throw new Error("Complete the appointment date and time.");
  }

  const { data: conflict, error: conflictError } = await supabase
    .from("appointments")
    .select("id")
    .eq("barber_id", payload.barberId)
    .eq("appointment_date", payload.date)
    .eq("appointment_time", payload.time)
    .neq("status", "cancelled")
    .limit(1)
    .maybeSingle();

  if (conflictError) {
    logError("Error checking appointment conflict", conflictError);
    throw new Error("Unable to validate time slot availability. Please try again.");
  }

  if (conflict?.id) {
    throw new Error("This time slot is no longer available. Please choose another.");
  }

  const { error: rateLimitError } = await supabase.rpc("check_booking_rate_limit", {
    p_email: payload.customerEmail.trim(),
    p_phone: normalizedPhone
  });

  if (rateLimitError) {
    throw new Error(rateLimitError.message || "Too many appointments booked. Please try again later.");
  }

  const booking = await bookAppointment({
    barberId: payload.barberId,
    serviceId: payload.serviceId,
    customerName: payload.customerName.trim(),
    customerPhone: normalizedPhone,
    customerEmail: payload.customerEmail.trim(),
    appointmentDate: payload.date,
    appointmentTime: payload.time
  });

  if (!booking.success && booking.conflict) {
    throw new Error(booking.message || "Time slot is already booked. Try another.");
  }

  const servicePrice = Number(payload.price ?? 0);

  return {
    id: null,
    appointmentDate: payload.date,
    appointmentTime: payload.time,
    totalPrice: servicePrice,
    appointmentId: booking.appointmentId
  };
}

export async function getBarberAppointments(barberId, appointmentDate) {
  assertSupabase();

  const { data, error } = await supabase
    .from("appointments")
    .select(`id, appointment_date, appointment_time, status, customer_name, customer_phone, total_price, service_id, guest_customer_id, guest_customers(name), services(name)`)
    .eq("barber_id", barberId)
    .eq("appointment_date", appointmentDate)
    .order("appointment_time", { ascending: true });

  if (error) {
    logError("Error getBarberAppointments", error);
    throw error;
  }

  return (data ?? []).map((appointment) => ({
    ...appointment,
    serviceName: appointment.services?.name ?? "Service",
    guestName: appointment.guest_customers?.name ?? appointment.customer_name ?? "Customer",
    appointmentTime: appointment.appointment_time ?? "-"
  }));
}

export async function getAppointmentDetails(appointmentId) {
  assertSupabase();

  const { data, error } = await supabase
    .from("appointments")
    .select(`id, barber_id, appointment_date, appointment_time, status, customer_name, customer_phone, total_price, service_id, services(name, duration_minutes)`)
    .eq("id", appointmentId)
    .maybeSingle();

  if (error) {
    logError("Error getAppointmentDetails", error);
    throw error;
  }

  if (!data) {
    return null;
  }

  return {
    ...data,
    serviceName: data.services?.name ?? "Service",
    durationMinutes: Number(data.services?.duration_minutes ?? 30),
    appointmentTime: data.appointment_time
  };
}

export async function rescheduleAppointment(appointmentId, newDate, newTime) {
  assertSupabase();

  const { data, error } = await supabase
    .from("appointments")
    .update({ appointment_date: newDate, appointment_time: newTime })
    .eq("id", appointmentId)
    .in("status", ["pending", "confirmed"])
    .select("id, appointment_date, appointment_time, status")
    .maybeSingle();

  if (error) {
    logError("Error rescheduleAppointment", error);
    throw error;
  }

  if (!data) {
    throw new Error("Appointment not found or cannot be rescheduled in its current status.");
  }

  return data;
}

export async function getGuestCustomerHistory(customerPhone, excludeAppointmentId = null) {
  assertSupabase();

  let query = supabase
    .from("appointments")
    .select(`id, appointment_date, appointment_time, status, customer_name, total_price, service_id, services(name)`)
    .eq("customer_phone", customerPhone)
    .order("appointment_date", { ascending: false })
    .order("appointment_time", { ascending: false });

  if (excludeAppointmentId) {
    query = query.neq("id", excludeAppointmentId);
  }

  const { data, error } = await query;

  if (error) {
    logError("Error getGuestCustomerHistory", error);
    throw error;
  }

  const appointmentsHistory = (data ?? []).map((item) => ({
    id: item.id,
    appointmentDate: item.appointment_date,
    appointmentTime: item.appointment_time,
    status: item.status,
    customerName: item.customer_name,
    totalPrice: Number(item.total_price ?? 0),
    serviceName: item.services?.name ?? "Service"
  }));

  if (appointmentsHistory.length === 0) {
    return { appointments: [] };
  }

  const appointmentIds = appointmentsHistory.map((item) => item.id);
  const { data: salesData, error: salesError } = await supabase
    .from("product_sales")
    .select("appointment_id, quantity, total_price, products(name)")
    .in("appointment_id", appointmentIds);

  if (salesError) {
    logError("Error getGuestCustomerHistory product sales", salesError);
    throw salesError;
  }

  const productsByAppointment = (salesData ?? []).reduce((acc, sale) => {
    const appointmentId = sale.appointment_id;
    if (!acc[appointmentId]) {
      acc[appointmentId] = [];
    }
    acc[appointmentId].push({
      quantity: Number(sale.quantity ?? 0),
      totalPrice: Number(sale.total_price ?? 0),
      productName: sale.products?.name ?? "Product"
    });
    return acc;
  }, {});

  return {
    appointments: appointmentsHistory,
    productsByAppointment
  };
}

export async function updateAppointmentStatus(appointmentId, status) {
  assertSupabase();

  const { data, error } = await supabase
    .from("appointments")
    .update({ status })
    .eq("id", appointmentId)
    .select()
    .single();

  if (error) {
    logError("Error updateAppointmentStatus", error);
    throw error;
  }

  return data;
}

export async function updateAppointmentStatusAdmin(appointmentId, newStatus) {
  assertSupabase();

  const validStatuses = ["pending", "confirmed", "in_chair", "completed", "no_show", "cancelled"];
  if (!validStatuses.includes(newStatus)) {
    throw new Error("Invalid appointment status.");
  }

  const { data, error } = await supabase
    .from("appointments")
    .update({ status: newStatus })
    .eq("id", appointmentId)
    .select()
    .single();

  if (error) {
    logError("Error updateAppointmentStatusAdmin", error);
    throw error;
  }

  return data;
}

export async function getAllBarbers() {
  assertSupabase();

  const { data, error } = await supabase
    .from("barbers")
    .select("id, name")
    .order("name", { ascending: true });

  if (error) {
    logError("Error getAllBarbers", error);
    throw error;
  }

  return data ?? [];
}

export async function getAppointmentsFiltered({
  startDate,
  endDate,
  barberId = null,
  status = null,
  search = "",
  page = 1,
  pageSize = 20
}) {
  assertSupabase();

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("appointments")
    .select(
      `id,
       appointment_date,
       appointment_time,
       status,
       customer_name,
       customer_phone,
       total_price,
       barber_id,
       guest_customers(name),
       services(name),
       barbers(name)`,
      { count: "exact" }
    )
    .gte("appointment_date", startDate)
    .lte("appointment_date", endDate)
    .order("appointment_date", { ascending: false })
    .order("appointment_time", { ascending: false })
    .range(from, to);

  if (barberId) query = query.eq("barber_id", barberId);
  if (status) query = query.eq("status", status);
  if (search && search.trim()) {
    const s = search.trim();
    query = query.or(`customer_name.ilike.%${s}%,customer_phone.ilike.%${s}%`);
  }

  const { data, error, count } = await query;

  if (error) {
    logError("Error getAppointmentsFiltered", error);
    throw new Error("Unable to load appointment history.");
  }

  return {
    data: (data ?? []).map((a) => ({
      id: a.id,
      appointmentDate: a.appointment_date,
      appointmentTime: (a.appointment_time ?? "").slice(0, 5),
      status: a.status,
      customerName: a.guest_customers?.name ?? a.customer_name ?? "Customer",
      customerPhone: a.customer_phone ?? "—",
      serviceName: a.services?.name ?? "—",
      barberName: a.barbers?.name ?? "—",
      totalPrice: Number(a.total_price ?? 0)
    })),
    totalCount: count ?? 0
  };
}

export async function completeAppointmentWithProductSales(appointmentId, productItems) {
  assertSupabase();

  const { data, error } = await supabase.rpc("complete_appointment_with_sales", {
    p_appointment_id: appointmentId,
    p_product_items: productItems
  });

  if (error) {
    logError("Error completeAppointmentWithProductSales", error);
    throw error;
  }

  return data;
}

