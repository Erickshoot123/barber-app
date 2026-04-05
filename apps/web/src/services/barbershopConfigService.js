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

export async function getBarbershopConfig() {
  assertSupabase();

  const { data, error } = await supabase
    .from("barbershop_config")
    .select("id, name, address, phone, email, logo_url, open_time, close_time, slot_duration_minutes, working_days, created_at, updated_at")
    .limit(1)
    .maybeSingle();

  if (error) {
    logError("Error en getBarbershopConfig", error);
    throw new Error("No se pudo cargar la configuración de la barbería.");
  }

  return data || null;
}

export async function updateBarbershopConfig(updates) {
  assertSupabase();

  const currentConfig = await getBarbershopConfig();
  if (!currentConfig || !currentConfig.id) {
    throw new Error("No se encontró configuración de barbería para actualizar.");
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
    logError("Error en updateBarbershopConfig", error);
    throw new Error("No se pudo actualizar la configuración de la barbería.");
  }

  return data;
}
