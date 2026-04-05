import { supabase } from "./supabaseClient";

const isDev = import.meta.env.DEV;
const logError = (message, error) => {
  if (isDev) {
    console.error(message, error);
  }
};

const assertSupabase = () => {
  if (!supabase) {
    throw new Error("Supabase no está configurado. Configure VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.");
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
    logError("Error en getServicesCatalog", error);
    throw new Error("No se pudo cargar el catálogo de servicios. Intenta nuevamente más tarde.");
  }

  if (!data || data.length === 0) {
    throw new Error("No hay servicios disponibles en este momento.");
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
    logError("Error en getBarbersCatalog", error);
    throw new Error("No se pudo cargar el catálogo de barberos. Intenta nuevamente más tarde.");
  }

  if (!data || data.length === 0) {
    throw new Error("No hay barberos disponibles en este momento.");
  }

  return data.map((barber) => ({
    id: barber.id,
    name: barber.name || "Barbero"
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
    logError("Error book_appointment RPC", rpc.error);
    if (rpc.error.message?.includes("Horario ocupado")) {
      return { success: false, conflict: true, message: "Horario ocupado. Por favor elige otro horario." };
    }
    throw rpc.error;
  }

  if (!rpc.data) {
    return { success: false, conflict: true, message: "Horario ocupado. Por favor elige otro horario." };
  }

  if (!rpc.data.success) {
    return { success: false, conflict: true, message: rpc.data.message || "Horario ocupado. Por favor elige otro horario." };
  }

  return { success: true, conflict: false, appointmentId: rpc.data.appointment_id };
}

export async function getAvailableSlots(barberId, appointmentDate, allSlots = null) {
  assertSupabase();

  const fallbackSlots = ["09:00", "10:30", "12:00", "14:30", "16:00", "18:00"];
  const candidateSlots = Array.isArray(allSlots) && allSlots.length > 0 ? allSlots : fallbackSlots;

  const { data, error } = await supabase
    .from("appointments")
    .select("appointment_time")
    .eq("barber_id", barberId)
    .eq("appointment_date", appointmentDate)
    .neq("status", "cancelled");

  if (error) {
    logError("Error getAvailableSlots", error);
    throw new Error("No se pudieron cargar los horarios disponibles.");
  }

  const bookedTimes = (data ?? []).map((item) => item.appointment_time);
  return candidateSlots.filter((slot) => !bookedTimes.includes(slot));
}

export async function createGuestAppointment(payload) {
  assertSupabase();

  const normalizedPhone = String(payload.phone || "").trim().replace(/[\s-()]/g, "");
  if (!E164_PHONE_REGEX.test(normalizedPhone)) {
    throw new Error("El teléfono debe estar en formato internacional E.164, ej. +5215512345678.");
  }

  if (!payload.customerName?.trim()) {
    throw new Error("Ingresa el nombre del cliente.");
  }

  if (!payload.customerEmail?.trim()) {
    throw new Error("Ingresa el correo electrónico del cliente.");
  }

  if (!payload.barberId) {
    throw new Error("Selecciona el barbero para la cita.");
  }

  if (!payload.serviceId) {
    throw new Error("Selecciona el servicio para la cita.");
  }

  if (!payload.date || !payload.time) {
    throw new Error("Completa la fecha y hora de la cita.");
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
    throw new Error("No se pudo validar la disponibilidad del horario. Intenta de nuevo.");
  }

  if (conflict?.id) {
    throw new Error("Este horario ya no está disponible. Por favor elige otro.");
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
    throw new Error(booking.message || "Horario ocupado. Intenta otro.");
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
    serviceName: appointment.services?.name ?? "Servicio",
    guestName: appointment.guest_customers?.name ?? appointment.customer_name ?? "Cliente",
    appointmentTime: appointment.appointment_time ?? "-"
  }));
}

export async function getAppointmentDetails(appointmentId) {
  assertSupabase();

  const { data, error } = await supabase
    .from("appointments")
    .select(`id, appointment_date, appointment_time, status, customer_name, customer_phone, total_price, service_id, services(name)`)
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
    serviceName: data.services?.name ?? "Servicio",
    appointmentTime: data.appointment_time
  };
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
    serviceName: item.services?.name ?? "Servicio"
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
      productName: sale.products?.name ?? "Producto"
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

