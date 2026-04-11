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

export async function getAppointmentByToken(token) {
  assertSupabase();

  const { data, error } = await supabase
    .from("appointments")
    .select(
      `id, barber_id, guest_customer_id, service_id, appointment_date, appointment_time, total_price, status, customer_name, customer_phone, cancellation_token, guest_customers(name,email), services(name,price), barbers(name)`
    )
    .eq("cancellation_token", token)
    .neq("status", "cancelled")
    .neq("status", "completed")
    .maybeSingle();

  if (error) {
    logError("Error in getAppointmentByToken", error);
    throw new Error("Unable to query the appointment.");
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
    throw new Error("This cancellation link is invalid or the appointment has already been cancelled.");
  }

  const appointmentDateTime = new Date(`${appointment.appointment_date}T${appointment.appointment_time}`);
  const now = new Date();
  const diffMs = appointmentDateTime - now;
  const diffHours = diffMs / (1000 * 60 * 60);

  if (diffMs < 0) {
    throw new Error("This appointment has already passed.");
  }

  if (diffHours < 2) {
    throw new Error("Cannot cancel less than 2 hours before the appointment.");
  }

  const { data, error } = await supabase
    .from("appointments")
    .update({ status: "cancelled" })
    .eq("cancellation_token", token)
    .select()
    .single();

  if (error) {
    logError("Error in cancelAppointmentByToken", error);
    throw new Error("Unable to cancel the appointment. Please try again later.");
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
