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

export async function getBarbershopConfig() {
  assertSupabase();

  const { data, error } = await supabase
    .from("barbershop_config")
    .select("id, name, address, phone, email, logo_url, open_time, close_time, slot_duration_minutes, working_days, created_at, updated_at")
    .limit(1)
    .maybeSingle();

  if (error) {
    logError("Error in getBarbershopConfig", error);
    throw new Error("Unable to load barbershop configuration.");
  }

  return data || null;
}

export async function updateBarbershopConfig(updates) {
  assertSupabase();

  const currentConfig = await getBarbershopConfig();
  if (!currentConfig || !currentConfig.id) {
    throw new Error("No barbershop configuration found to update.");
  }

  const payload = {
    ...updates,
    updated_at: new Date().toISOString()
  };

  const { data, error } = await supabase
    .from("barbershop_config")
    .update(payload)
    .eq("id", currentConfig.id)
    .select()
    .single();

  if (error) {
    logError("Error in updateBarbershopConfig", error);
    throw new Error("Unable to update barbershop configuration.");
  }

  return data;
}
