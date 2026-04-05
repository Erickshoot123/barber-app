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

export async function getAppointmentByToken(token) {
  assertSupabase();

  const { data, error } = await supabase
    .from("appointments")
    .select(
      `id, barber_id, guest_customer_id, service_id, appointment_date, appointment_time, total_price, status, customer_name, customer_phone, cancellation_token, guest_customers(name,email), services(name,price), barbers(name)`
    )
    .eq("cancellation_token", token)
    .neq("status", "cancelled")
    .neq("status", "done")
    .maybeSingle();

  if (error) {
    logError("Error en getAppointmentByToken", error);
    throw new Error("No se pudo consultar la cita.");
  }

  if (!data) {
    return null;
  }

  return {
    ...data,
    guest_name: data.guest_customers?.name ?? data.customer_name,
    guest_email: data.guest_customers?.email ?? "",
    service_name: data.services?.name ?? "",
    service_price: Number(data.services?.price ?? 0),
    barber_name: data.barbers?.name ?? ""
  };
}

export async function cancelAppointmentByToken(token) {
  assertSupabase();

  const appointment = await getAppointmentByToken(token);
  if (!appointment) {
    throw new Error("Este link de cancelación no es válido o la cita ya fue cancelada.");
  }

  const appointmentDateTime = new Date(`${appointment.appointment_date}T${appointment.appointment_time}`);
  const now = new Date();
  const diffMs = appointmentDateTime - now;
  const diffHours = diffMs / (1000 * 60 * 60);

  if (diffMs < 0) {
    throw new Error("Esta cita ya pasó.");
  }

  if (diffHours < 2) {
    throw new Error("No es posible cancelar con menos de 2 horas de anticipación.");
  }

  const { data, error } = await supabase
    .from("appointments")
    .update({ status: "cancelled" })
    .eq("cancellation_token", token)
    .select()
    .single();

  if (error) {
    logError("Error en cancelAppointmentByToken", error);
    throw new Error("No se pudo cancelar la cita. Intenta de nuevo más tarde.");
  }

  fetch("https://aglkojxywicbqtwwxqlk.supabase.co/functions/v1/send-cancellation-confirmation", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ appointment_id: data.id })
  }).catch((sendError) => {
    console.error("Error sending cancellation confirmation email:", sendError);
  });

  return data;
}
