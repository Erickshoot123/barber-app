-- ============================================================
-- VALIDATE_BARBER_SLOT MIGRATION
-- Run in your Supabase SQL editor.
-- Requires: blocked_slots table (BLOCKED_SLOTS_MIGRATION.sql)
-- ============================================================

-- ── Step 1: create validate_barber_slot ──────────────────────
--
-- Called by book_appointment before inserting a new appointment.
-- Checks two things:
--   1. The slot does not overlap any existing non-cancelled appointment.
--   2. The slot does not fall inside an admin-created blocked_slot.
--
-- Parameters (must match the positional call in book_appointment):
--   p_barber_id       — barber being booked
--   p_date            — appointment date
--   p_time            — appointment start time
--   p_service_duration — service length in minutes, passed as TEXT
--                        (see book_appointment update below for why)
--
-- Returns JSONB: { "success": boolean, "message": text }
-- ────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.validate_barber_slot(
  p_barber_id        UUID,
  p_date             DATE,
  p_time             TIME WITHOUT TIME ZONE,
  p_service_duration TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_duration_min    INTEGER;
  v_slot_end        TIME WITHOUT TIME ZONE;
  v_conflict_appt   INTEGER;
  v_conflict_blocked INTEGER;
BEGIN
  -- ── Parse duration ──────────────────────────────────────────
  -- Falls back to 30 min if the value is not a valid integer
  -- (defensive against callers that pass a non-numeric value).
  BEGIN
    v_duration_min := p_service_duration::INTEGER;
    IF v_duration_min IS NULL OR v_duration_min <= 0 THEN
      v_duration_min := 30;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    v_duration_min := 30;
  END;

  v_slot_end := p_time + (v_duration_min || ' minutes')::INTERVAL;

  -- ── Check 1: existing appointment overlap ──────────────────
  -- An existing appointment conflicts when:
  --   existing_start < new_end  AND  existing_end > new_start
  -- duration_minutes comes from the joined services row because
  -- appointments does not store that column directly.
  SELECT COUNT(*) INTO v_conflict_appt
  FROM public.appointments a
  JOIN public.services s ON s.id = a.service_id
  WHERE a.barber_id        = p_barber_id
    AND a.appointment_date = p_date
    AND a.status NOT IN ('cancelled')
    AND a.appointment_time                                                         < v_slot_end
    AND (a.appointment_time + (COALESCE(s.duration_minutes, 30) || ' minutes')::INTERVAL) > p_time;

  IF v_conflict_appt > 0 THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Time slot unavailable: an appointment already exists in that interval.'
    );
  END IF;

  -- ── Check 2: admin-blocked slot overlap ────────────────────
  -- blocked_slots rows with barber_id = this barber  OR  barber_id IS NULL
  -- (NULL means the block applies to all barbers).
  SELECT COUNT(*) INTO v_conflict_blocked
  FROM public.blocked_slots bs
  WHERE bs.date = p_date
    AND (bs.barber_id = p_barber_id OR bs.barber_id IS NULL)
    AND bs.start_time < v_slot_end
    AND bs.end_time   > p_time;

  IF v_conflict_blocked > 0 THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Time slot blocked by administrator.'
    );
  END IF;

  RETURN jsonb_build_object('success', true, 'message', 'Slot available.');
END;
$$;


-- ── Step 2: update book_appointment ──────────────────────────
--
-- The only change vs BUGFIXES_MIGRATION.sql is line:
--   BEFORE: validate_barber_slot(..., p_customer_phone)
--   AFTER:  validate_barber_slot(..., v_service_duration::TEXT)
--
-- This passes the actual service duration (already fetched from
-- the services table at that point) so validate_barber_slot can
-- compute the correct end-time for both overlap checks.
-- The redundant overlap check inside book_appointment (lines after
-- the validate call) is kept as a second safety net inside the
-- advisory lock.
-- ────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.book_appointment(
  p_barber_id        UUID,
  p_service_id       UUID,
  p_customer_id      UUID    DEFAULT NULL,
  p_customer_name    TEXT    DEFAULT NULL,
  p_customer_phone   TEXT    DEFAULT NULL,
  p_customer_email   TEXT    DEFAULT NULL,
  p_appointment_date DATE    DEFAULT NULL,
  p_appointment_time TIME    DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_service_duration    INTEGER;
  v_price               NUMERIC;
  v_conflicts           INTEGER;
  v_guest_id            UUID;
  v_new_appointment_id  UUID;
  v_validation          JSONB;
BEGIN
  -- Serialize concurrent requests for the same barber + date to
  -- prevent TOCTOU race conditions.  Lock released at txn end.
  PERFORM pg_advisory_xact_lock(
    ('x' || left(md5(p_barber_id::text || p_appointment_date::text), 16))::bit(64)::bigint
  );

  -- Fetch service details
  SELECT duration_minutes, price
    INTO v_service_duration, v_price
    FROM public.services
   WHERE id = p_service_id
   LIMIT 1;

  IF v_service_duration IS NULL THEN
    RETURN jsonb_build_object('success', false, 'message', 'Service not found.');
  END IF;

  -- Validate slot: pass duration (not phone) so validate_barber_slot
  -- can compute the correct overlap window.
  v_validation := public.validate_barber_slot(
    p_barber_id,
    p_appointment_date,
    p_appointment_time,
    v_service_duration::TEXT   -- ← was p_customer_phone
  );

  IF (v_validation->>'success')::BOOLEAN IS NOT TRUE THEN
    RETURN v_validation;
  END IF;

  -- Second safety net inside the advisory lock (catches any race
  -- that slipped past validate_barber_slot).
  SELECT COUNT(*) INTO v_conflicts
    FROM public.appointments a
   WHERE a.barber_id        = p_barber_id
     AND a.status           IN ('pending', 'confirmed', 'in_chair')
     AND a.appointment_date = p_appointment_date
     AND (
           (a.appointment_time + (a.duration_minutes || ' minutes')::INTERVAL) > p_appointment_time
       AND  a.appointment_time < (p_appointment_time + (v_service_duration || ' minutes')::INTERVAL)
     );

  IF v_conflicts > 0 THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'The barber already has an appointment that conflicts with this time slot.'
    );
  END IF;

  -- Upsert guest customer
  INSERT INTO public.guest_customers (name, phone, email)
  VALUES (p_customer_name, p_customer_phone, p_customer_email)
  ON CONFLICT (phone) DO UPDATE SET
    name  = EXCLUDED.name,
    email = COALESCE(EXCLUDED.email, public.guest_customers.email)
  RETURNING id INTO v_guest_id;

  -- Insert appointment
  INSERT INTO public.appointments (
    customer_id,
    guest_customer_id,
    customer_name,
    customer_phone,
    barber_id,
    service_id,
    appointment_date,
    appointment_time,
    duration_minutes,
    status,
    total_price,
    created_at,
    updated_at
  ) VALUES (
    p_customer_id,
    v_guest_id,
    p_customer_name,
    p_customer_phone,
    p_barber_id,
    p_service_id,
    p_appointment_date,
    p_appointment_time,
    v_service_duration,
    'pending',
    v_price,
    NOW(),
    NOW()
  )
  RETURNING id INTO v_new_appointment_id;

  RETURN jsonb_build_object(
    'success',        true,
    'message',        'Appointment created successfully.',
    'appointment_id', v_new_appointment_id
  );
END;
$$;

-- ── Grant execute (Supabase anon/authenticated need this) ─────
GRANT EXECUTE ON FUNCTION public.validate_barber_slot(UUID, DATE, TIME WITHOUT TIME ZONE, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.book_appointment(UUID, UUID, UUID, TEXT, TEXT, TEXT, DATE, TIME) TO anon, authenticated;
