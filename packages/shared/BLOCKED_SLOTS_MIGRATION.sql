-- ============================================================
-- BLOCKED SLOTS MIGRATION
-- Run once in your Supabase SQL editor.
-- ============================================================

-- ── Table ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.blocked_slots (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  barber_id   UUID        REFERENCES public.barbers(id) ON DELETE CASCADE,
  -- NULL barber_id means "all barbers blocked"
  date        DATE        NOT NULL,
  start_time  TIME        NOT NULL,
  end_time    TIME        NOT NULL,
  reason      TEXT,
  created_by  UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT blocked_slots_time_order CHECK (end_time > start_time)
);

-- Index for the availability query (barber + date lookup)
CREATE INDEX IF NOT EXISTS idx_blocked_slots_barber_date
  ON public.blocked_slots (date, barber_id);

-- ── Row Level Security ────────────────────────────────────────
ALTER TABLE public.blocked_slots ENABLE ROW LEVEL SECURITY;

-- Anon + authenticated can read (needed by getAvailableSlots on the booking page)
CREATE POLICY "blocked_slots_read_all"
  ON public.blocked_slots
  FOR SELECT
  USING (true);

-- Only admins can insert / update / delete
CREATE POLICY "blocked_slots_admin_write"
  ON public.blocked_slots
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles_view
      WHERE id = auth.uid() AND role_name = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_roles_view
      WHERE id = auth.uid() AND role_name = 'admin'
    )
  );
