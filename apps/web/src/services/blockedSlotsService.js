import { supabase } from "./supabaseClient";

const isDev = import.meta.env.DEV;
const logError = (msg, err) => { if (isDev) console.error(msg, err); };

const assertSupabase = () => {
  if (!supabase) throw new Error("Supabase is not configured.");
};

/**
 * Fetch all blocked slots for a given date and barber.
 * If barberId is null, returns all blocked slots for that date.
 * Returns an empty array (not a throw) if the table doesn't exist yet,
 * so getAvailableSlots degrades gracefully before the migration runs.
 */
export async function getBlockedSlotsForDate(barberId, date) {
  if (!supabase || !date) return [];

  try {
    let query = supabase
      .from("blocked_slots")
      .select("id, start_time, end_time, reason, barber_id")
      .eq("date", date);

    if (barberId) {
      // Include rows for this barber OR rows with no barber (all-barbers block)
      query = query.or(`barber_id.eq.${barberId},barber_id.is.null`);
    }

    const { data, error } = await query;

    if (error) {
      // Table may not exist yet — degrade gracefully
      logError("getBlockedSlotsForDate", error);
      return [];
    }

    return (data ?? []).map((b) => ({
      id: b.id,
      startTime: String(b.start_time).slice(0, 5),
      endTime: String(b.end_time).slice(0, 5),
      reason: b.reason ?? "",
      barberId: b.barber_id
    }));
  } catch {
    return [];
  }
}

/**
 * Fetch all blocked slots (for admin management view).
 * Joined with barbers(name) for display.
 * Ordered by date desc, start_time asc.
 */
export async function getAllBlockedSlots() {
  assertSupabase();

  const { data, error } = await supabase
    .from("blocked_slots")
    .select("id, date, start_time, end_time, reason, barber_id, barbers(name), created_at")
    .order("date", { ascending: false })
    .order("start_time", { ascending: true });

  if (error) {
    logError("getAllBlockedSlots", error);
    throw new Error("Unable to load blocked slots.");
  }

  return (data ?? []).map((b) => ({
    id: b.id,
    date: b.date,
    startTime: String(b.start_time).slice(0, 5),
    endTime: String(b.end_time).slice(0, 5),
    reason: b.reason ?? "",
    barberId: b.barber_id,
    barberName: b.barbers?.name ?? null,
    createdAt: b.created_at
  }));
}

/**
 * Create a new blocked slot.
 * Pass barberId = null to block all barbers.
 */
export async function createBlockedSlot({ barberId = null, date, startTime, endTime, reason = "" }) {
  assertSupabase();

  if (!date || !startTime || !endTime) {
    throw new Error("Date, start time, and end time are required.");
  }
  if (endTime <= startTime) {
    throw new Error("End time must be after start time.");
  }

  const { data, error } = await supabase
    .from("blocked_slots")
    .insert([{
      barber_id: barberId || null,
      date,
      start_time: startTime,
      end_time: endTime,
      reason: reason.trim() || null
    }])
    .select()
    .single();

  if (error) {
    logError("createBlockedSlot", error);
    throw new Error("Unable to create blocked slot.");
  }

  return data;
}

/**
 * Delete a blocked slot by id.
 */
export async function deleteBlockedSlot(id) {
  assertSupabase();

  const { error } = await supabase
    .from("blocked_slots")
    .delete()
    .eq("id", id);

  if (error) {
    logError("deleteBlockedSlot", error);
    throw new Error("Unable to delete blocked slot.");
  }
}
