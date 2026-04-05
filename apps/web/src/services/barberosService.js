import { supabase } from "./supabaseClient";

export async function getBarbersList() {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("barbers")
    .select("id, specialization, is_available, users(full_name)")
    .order("created_at", { ascending: true });

  if (error) {
    throw error;
  }

  return (data ?? []).map((item) => ({
    id: item.id,
    name: item.users?.full_name ?? "Barbero",
    specialization: item.specialization,
    isActive: item.is_available
  }));
}
