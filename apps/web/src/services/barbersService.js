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

export async function getBarbers() {
  assertSupabase();

  const { data, error } = await supabase
    .from("barbers")
    .select("id, name, is_available, created_at, user_id")
    .order("name", { ascending: true });

  if (error) {
    logError("Error en getBarbers", error);
    throw new Error("No se pudo cargar la lista de barberos.");
  }

  return data ?? [];
}

export async function updateBarber(id, updates) {
  assertSupabase();

  const { data, error } = await supabase
    .from("barbers")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    logError("Error en updateBarber", error);
    throw new Error("No se pudo actualizar el barbero.");
  }

  return data;
}

export async function toggleBarberAvailability(id, currentValue) {
  return updateBarber(id, { is_available: !currentValue });
}

export async function deleteBarber(id) {
  assertSupabase();

  const { data, error } = await supabase
    .from("barbers")
    .delete()
    .eq("id", id)
    .select()
    .single();

  if (error) {
    logError("Error en deleteBarber", error);
    throw new Error("No se pudo eliminar el barbero.");
  }

  return data;
}

export async function createBarber({ name, email, password }) {
  assertSupabase();

  const session = await supabase.auth.getSession();
  const accessToken = session?.data?.session?.access_token;

  if (!accessToken) {
    throw new Error("Debes iniciar sesión para crear un barbero.");
  }

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, "");
  if (!supabaseUrl) {
    throw new Error("VITE_SUPABASE_URL no está configurado.");
  }

  const response = await fetch(`${supabaseUrl}/functions/v1/create-barber`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`
    },
    body: JSON.stringify({ name, email, password })
  });

  const result = await response.json();

  if (!response.ok || result?.error) {
    throw new Error(result?.error || "No se pudo crear el barbero.");
  }

  return result;
}
