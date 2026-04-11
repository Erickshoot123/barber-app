-- ============================================================
-- BUGFIXES MIGRATION
-- Apply these statements in order to the running Supabase project.
-- All functions use CREATE OR REPLACE — safe to re-run.
-- ============================================================

-- ── Fix 1: check_booking_rate_limit ──────────────────────────
-- Called by the frontend before booking to prevent spam.
-- Raises an exception (surfaces as RPC error) when the same phone
-- or email has 3+ non-cancelled appointments in the last hour.

CREATE OR REPLACE FUNCTION public.check_booking_rate_limit(
  p_email TEXT,
  p_phone TEXT
)
RETURNS VOID AS $$
DECLARE
  v_count INTEGER;
BEGIN
  -- Check by phone (stored directly on appointments)
  SELECT COUNT(*) INTO v_count
  FROM public.appointments
  WHERE customer_phone = p_phone
    AND created_at > NOW() - INTERVAL '1 hour'
    AND status NOT IN ('cancelled');

  IF v_count >= 3 THEN
    RAISE EXCEPTION 'Too many bookings from this phone number. Please try again later.';
  END IF;

  -- Check by email via guest_customers join
  SELECT COUNT(*) INTO v_count
  FROM public.appointments a
  JOIN public.guest_customers gc ON gc.id = a.guest_customer_id
  WHERE gc.email = p_email
    AND a.created_at > NOW() - INTERVAL '1 hour'
    AND a.status NOT IN ('cancelled');

  IF v_count >= 3 THEN
    RAISE EXCEPTION 'Too many bookings from this email. Please try again later.';
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ── Fix 2a: Partial unique index to prevent duplicate exact slots ──
-- Prevents two rows with the same (barber, date, time) when status
-- is not cancelled. Acts as a DB-level safety net.

CREATE UNIQUE INDEX IF NOT EXISTS idx_appointments_unique_slot
ON public.appointments (barber_id, appointment_date, appointment_time)
WHERE status NOT IN ('cancelled');


-- ── Fix 2b: book_appointment with advisory lock (anti-TOCTOU) ────
-- Uses pg_advisory_xact_lock to serialize concurrent booking
-- attempts for the same barber+date. The lock is released
-- automatically when the transaction ends.

CREATE OR REPLACE FUNCTION public.book_appointment(
  p_barber_id UUID,
  p_service_id UUID,
  p_customer_id UUID DEFAULT NULL,
  p_customer_name TEXT DEFAULT NULL,
  p_customer_phone TEXT DEFAULT NULL,
  p_customer_email TEXT DEFAULT NULL,
  p_appointment_date DATE DEFAULT NULL,
  p_appointment_time TIME DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_service_duration INTEGER;
  v_price NUMERIC;
  v_conflicts INTEGER;
  v_guest_id UUID;
  v_new_appointment_id UUID;
  v_validation JSONB;
BEGIN
  -- Serialize concurrent requests for the same barber + date to
  -- prevent TOCTOU race conditions. Released at transaction end.
  PERFORM pg_advisory_xact_lock(
    ('x' || left(md5(p_barber_id::text || p_appointment_date::text), 16))::bit(64)::bigint
  );

  SELECT duration_minutes, price INTO v_service_duration, v_price
  FROM public.services
  WHERE id = p_service_id
  LIMIT 1;

  IF v_service_duration IS NULL THEN
    RETURN jsonb_build_object('success', false, 'message', 'Servicio no encontrado.');
  END IF;

  v_validation := public.validate_barber_slot(p_barber_id, p_appointment_date, p_appointment_time, p_customer_phone);
  IF (v_validation->>'success')::BOOLEAN IS NOT TRUE THEN
    RETURN v_validation;
  END IF;

  SELECT COUNT(*) INTO v_conflicts
  FROM public.appointments a
  WHERE a.barber_id = p_barber_id
    AND a.status IN ('pending', 'confirmed', 'in_chair')
    AND a.appointment_date = p_appointment_date
    AND (
      (a.appointment_time + (a.duration_minutes || ' minutes')::INTERVAL) > p_appointment_time
      AND a.appointment_time < (p_appointment_time + (v_service_duration || ' minutes')::INTERVAL)
    );

  IF v_conflicts > 0 THEN
    RETURN jsonb_build_object('success', false, 'message', 'El barbero ya tiene una cita que colisiona con este horario.');
  END IF;

  INSERT INTO public.guest_customers (name, phone, email)
  VALUES (p_customer_name, p_customer_phone, p_customer_email)
  ON CONFLICT (phone) DO UPDATE SET
    name = EXCLUDED.name,
    email = COALESCE(EXCLUDED.email, public.guest_customers.email)
  RETURNING id INTO v_guest_id;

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
  ) RETURNING id INTO v_new_appointment_id;

  RETURN jsonb_build_object('success', true, 'message', 'Cita creada exitosamente.', 'appointment_id', v_new_appointment_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ── Fix 6: complete_appointment_with_sales with ownership check ──
-- Verifies that the caller is either an admin or the barber assigned
-- to the appointment before allowing completion.

CREATE OR REPLACE FUNCTION public.complete_appointment_with_sales(
  p_appointment_id UUID,
  p_product_items JSONB DEFAULT '[]'::jsonb
)
RETURNS JSONB AS $$
DECLARE
  v_barber_id UUID;
  v_status TEXT;
  v_item JSONB;
  v_product_id UUID;
  v_quantity INTEGER;
  v_payment_method TEXT;
  v_unit_price NUMERIC;
  v_caller_role TEXT;
  v_caller_barber_id UUID;
BEGIN
  SELECT barber_id, status INTO v_barber_id, v_status
  FROM public.appointments
  WHERE id = p_appointment_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'message', 'Cita no encontrada.');
  END IF;

  -- Ownership check: only the assigned barber or an admin can complete
  SELECT role_name INTO v_caller_role
  FROM public.user_roles_view
  WHERE id = auth.uid();

  IF v_caller_role = 'barber' THEN
    SELECT id INTO v_caller_barber_id
    FROM public.barbers
    WHERE user_id = auth.uid();

    IF v_caller_barber_id IS DISTINCT FROM v_barber_id THEN
      RETURN jsonb_build_object('success', false, 'message', 'Sin permiso para completar esta cita.');
    END IF;
  ELSIF v_caller_role IS DISTINCT FROM 'admin' THEN
    RETURN jsonb_build_object('success', false, 'message', 'Sin permiso.');
  END IF;

  IF v_status NOT IN ('confirmed', 'in_chair') THEN
    RETURN jsonb_build_object('success', false, 'message', 'Solo se puede completar una cita confirmada o en silla.');
  END IF;

  UPDATE public.appointments
  SET status = 'completed', completed_at = NOW(), updated_at = NOW()
  WHERE id = p_appointment_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_product_items) LOOP
    v_product_id := (v_item ->> 'product_id')::UUID;
    v_quantity := COALESCE((v_item ->> 'quantity')::INT, 1);
    v_payment_method := COALESCE(v_item ->> 'payment_method', 'Efectivo');

    SELECT price INTO v_unit_price FROM public.products WHERE id = v_product_id;
    IF v_unit_price IS NULL THEN
      RAISE EXCEPTION 'Producto no encontrado %', v_product_id;
    END IF;

    INSERT INTO public.product_sales (
      appointment_id,
      product_id,
      barber_id,
      quantity,
      total_price,
      payment_method,
      created_at
    ) VALUES (
      p_appointment_id,
      v_product_id,
      v_barber_id,
      v_quantity,
      v_quantity * v_unit_price,
      v_payment_method,
      NOW()
    );
  END LOOP;

  RETURN jsonb_build_object('success', true, 'message', 'Cita completada y productos registrados.');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ── Fix 4: Rebuild trigger with correct Edge Function URL ────────
-- The original trigger had a placeholder URL. This replaces it.

CREATE OR REPLACE FUNCTION public.send_appointment_confirmation_trigger()
RETURNS trigger AS $$
DECLARE
  endpoint TEXT := 'https://aglkojxywicbqtwwxqlk.supabase.co/functions/v1/send-appointment-confirmation';
  payload JSONB;
  headers JSONB := jsonb_build_object(
    'Content-Type', 'application/json',
    'Authorization', 'Bearer ' || current_setting('app.service_role_key', true)
  );
BEGIN
  payload := jsonb_build_object('appointment_id', NEW.id);

  BEGIN
    PERFORM net.http_post(endpoint, payload::text, headers);
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'send-appointment-confirmation call failed: %', SQLERRM;
  END;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trigger_send_appointment_confirmation ON public.appointments;
CREATE TRIGGER trigger_send_appointment_confirmation
AFTER INSERT ON public.appointments
FOR EACH ROW
EXECUTE FUNCTION public.send_appointment_confirmation_trigger();

-- NOTE: For the Authorization header to work, run this once in your project:
--   ALTER DATABASE postgres SET "app.service_role_key" = '<your-service-role-key>';
-- Or set it as a Supabase secret and read via vault.decrypted_secrets.
-- The pg_net extension must be enabled: enable it from the Supabase dashboard
-- under Database → Extensions → pg_net.
