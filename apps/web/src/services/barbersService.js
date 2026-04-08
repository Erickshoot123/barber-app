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

export async function getBarbers() {
  assertSupabase();

  const { data, error } = await supabase
    .from("barbers")
    .select("id, name, is_available, created_at, user_id")
    .order("name", { ascending: true });

  if (error) {
    logError("Error in getBarbers", error);
    throw new Error("Unable to load the barbers list.");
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
    logError("Error in updateBarber", error);
    throw new Error("Unable to update the barber.");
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
    logError("Error in deleteBarber", error);
    throw new Error("Unable to delete the barber.");
  }

  return data;
}

export async function createBarber({ name, email, password }) {
  assertSupabase();

  const session = await supabase.auth.getSession();
  const accessToken = session?.data?.session?.access_token;

  if (!accessToken) {
    throw new Error("You must be signed in to create a barber.");
  }

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, "");
  if (!supabaseUrl) {
    throw new Error("VITE_SUPABASE_URL is not configured.");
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
    throw new Error(result?.error || "Unable to create the barber.");
  }

  return result;
}
