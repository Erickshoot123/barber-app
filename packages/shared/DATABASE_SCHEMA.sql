-- ============================================================
-- SCHEMA RBAC: Role-Based Access Control
-- Base de datos para Barberia Premium
-- ============================================================

-- Tabla: Usuarios (Users)
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  phone VARCHAR(20),
  avatar_url TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  is_active BOOLEAN DEFAULT true,
  CONSTRAINT email_format CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}$')
);

-- Tabla: Roles
CREATE TABLE roles (
  id SERIAL PRIMARY KEY,
  name VARCHAR(50) NOT NULL UNIQUE, -- "admin", "barber", "user"
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabla: User-Role Mapping (Muchos a Muchos)
CREATE TABLE user_roles (
  id SERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, role_id)
);

-- Tabla: Permisos (Permissions)
CREATE TABLE permissions (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE, -- "view_dashboard", "manage_bookings", etc
  description TEXT,
  resource VARCHAR(50), -- "bookings", "services", "analytics"
  action VARCHAR(50) -- "read", "create", "update", "delete"
);

-- Tabla: Role-Permission Mapping (Muchos a Muchos)
CREATE TABLE role_permissions (
  id SERIAL PRIMARY KEY,
  role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id INTEGER NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  UNIQUE(role_id, permission_id)
);

-- Tabla: Servicios (Services)
CREATE TABLE services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  description TEXT,
  duration_minutes INTEGER NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  commission_pct DECIMAL(5, 4) NOT NULL DEFAULT 0.40,
  category VARCHAR(100),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Tabla: Barberos (Barbers)
CREATE TABLE barbers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  specialization TEXT,
  rating DECIMAL(3, 2),
  commission_pct DECIMAL(5, 4),
  is_available BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Tabla: Guest Customers
CREATE TABLE guest_customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  phone VARCHAR(20) NOT NULL UNIQUE,
  email VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Tabla: Citas (Appointments)
CREATE TABLE appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES users(id) ON DELETE CASCADE,
  guest_customer_id UUID REFERENCES guest_customers(id) ON DELETE SET NULL,
  barber_id UUID NOT NULL REFERENCES barbers(id) ON DELETE RESTRICT,
  service_id UUID NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
  appointment_date DATE NOT NULL,
  appointment_time TIME NOT NULL,
  duration_minutes INTEGER,
  status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'in_chair', 'completed', 'no_show', 'cancelled')),
  customer_name VARCHAR(120),
  customer_phone VARCHAR(20),
  notes TEXT,
  total_price DECIMAL(10, 2),
  completed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT valid_time CHECK (appointment_time >= '07:00:00' AND appointment_time < '22:00:00')
);

-- Tabla: Horarios Disponibles (Barber Availability)
CREATE TABLE barber_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  barber_id UUID NOT NULL REFERENCES barbers(id) ON DELETE CASCADE,
  day_of_week INTEGER NOT NULL DEFAULT 0, -- 0=Monday, 6=Sunday
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  lunch_start TIME,
  lunch_end TIME,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT valid_day CHECK (day_of_week >= 0 AND day_of_week < 7),
  CONSTRAINT valid_schedule CHECK (start_time < end_time)
);

-- Tabla: Slots bloqueados y vacaciones
CREATE TABLE barber_blocked_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  barber_id UUID NOT NULL REFERENCES barbers(id) ON DELETE CASCADE,
  blocked_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  reason TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT valid_blocked_time CHECK (start_time < end_time)
);

-- Tabla: Blacklist de clientes por telefono
CREATE TABLE client_blacklist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone VARCHAR(20) NOT NULL UNIQUE,
  reason TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabla: Pagos (Payments)
CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id UUID NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
  amount DECIMAL(10, 2) NOT NULL,
  payment_method VARCHAR(50), -- "cash", "card", "wallet"
  status VARCHAR(50) DEFAULT 'pending', -- "pending", "completed", "failed", "refunded"
  transaction_id VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Tabla: Resenas (Reviews)
CREATE TABLE reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id UUID NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  barber_id UUID NOT NULL REFERENCES barbers(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Tabla: Productos (POS)
CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  stock INTEGER NOT NULL DEFAULT 0,
  category TEXT DEFAULT 'General',
  image_url TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Tabla: Ventas de productos
CREATE TABLE product_sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id UUID REFERENCES appointments(id) ON DELETE SET NULL,
  product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  barber_id UUID REFERENCES barbers(id) ON DELETE SET NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  total_price DECIMAL(10, 2) NOT NULL,
  payment_method TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Función que resta stock automáticamente
CREATE OR REPLACE FUNCTION reduce_product_stock()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.product_id IS NULL THEN
    RAISE EXCEPTION 'product_id es requerido.';
  END IF;

  IF (SELECT stock FROM products WHERE id = NEW.product_id) < NEW.quantity THEN
    RAISE EXCEPTION 'Stock insuficiente para el producto seleccionado.';
  END IF;

  UPDATE products
  SET stock = stock - NEW.quantity,
      updated_at = CURRENT_TIMESTAMP
  WHERE id = NEW.product_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tr_reduce_stock ON product_sales;
CREATE TRIGGER tr_reduce_stock
AFTER INSERT ON product_sales
FOR EACH ROW
EXECUTE FUNCTION reduce_product_stock();

-- Políticas de seguridad RLS para productos y ventas
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_sales ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_products_public" ON products
FOR SELECT USING (true);

CREATE POLICY "admin_manage_products" ON products
FOR ALL TO authenticated
USING ((SELECT role_name FROM user_roles_view WHERE id = auth.uid()) IN ('admin', 'manager'));

CREATE POLICY "staff_insert_sales" ON product_sales
FOR INSERT TO authenticated
WITH CHECK ((SELECT role_name FROM user_roles_view WHERE id = auth.uid()) IN ('admin', 'manager', 'barber'));

CREATE POLICY "admin_view_sales" ON product_sales
FOR SELECT TO authenticated
USING ((SELECT role_name FROM user_roles_view WHERE id = auth.uid()) IN ('admin', 'manager'));

CREATE POLICY "barber_view_own_sales" ON product_sales
FOR SELECT TO authenticated
USING (
  (SELECT role_name FROM user_roles_view WHERE id = auth.uid()) = 'barber'
  AND barber_id = (SELECT id FROM barbers WHERE user_id = auth.uid())
);

-- RLS para citas y clientes invitados
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE guest_customers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_insert_appointments" ON appointments;
DROP POLICY IF EXISTS "staff_manage_appointments" ON appointments;
DROP POLICY IF EXISTS "public_insert_guest_customers" ON guest_customers;
DROP POLICY IF EXISTS "staff_select_guest_customers" ON guest_customers;

CREATE POLICY "public_agenda_insert" ON appointments
FOR INSERT TO anon, authenticated
WITH CHECK (true);

CREATE POLICY "staff_manage_appointments" ON appointments
FOR ALL TO authenticated
USING (
  (SELECT role_name FROM user_roles_view WHERE id = auth.uid()) IN ('admin', 'manager')
  OR (
    (SELECT role_name FROM user_roles_view WHERE id = auth.uid()) = 'barber'
    AND barber_id = (SELECT id FROM barbers WHERE user_id = auth.uid())
  )
)
WITH CHECK (
  (SELECT role_name FROM user_roles_view WHERE id = auth.uid()) IN ('admin', 'manager')
  OR (
    (SELECT role_name FROM user_roles_view WHERE id = auth.uid()) = 'barber'
    AND barber_id = (SELECT id FROM barbers WHERE user_id = auth.uid())
  )
);

CREATE POLICY "public_guest_register" ON guest_customers
FOR INSERT TO anon, authenticated
WITH CHECK (true);

CREATE POLICY "staff_view_guest_customers" ON guest_customers
FOR SELECT TO authenticated
USING ((SELECT role_name FROM user_roles_view WHERE id = auth.uid()) IN ('admin', 'manager', 'barber'));

-- Tabla: Analytics (KPIs diarios)
CREATE TABLE daily_analytics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  analytics_date DATE NOT NULL UNIQUE,
  total_revenue DECIMAL(12, 2) DEFAULT 0,
  completed_appointments INTEGER DEFAULT 0,
  new_customers INTEGER DEFAULT 0,
  average_ticket DECIMAL(10, 2) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- ÍNDICES PARA OPTIMIZAR QUERIES
-- ============================================================

-- Índices de búsqueda frecuente
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_appointments_customer_id ON appointments(customer_id);
CREATE INDEX idx_appointments_barber_id ON appointments(barber_id);
CREATE INDEX idx_appointments_status ON appointments(status);
CREATE INDEX idx_appointments_date ON appointments(appointment_date);
CREATE INDEX idx_barbers_user_id ON barbers(user_id);
CREATE INDEX idx_payments_status ON payments(status);
CREATE INDEX idx_reviews_barber_id ON reviews(barber_id);
CREATE INDEX idx_reviews_customer_id ON reviews(customer_id);

-- Índices compuestos para queries complejas
CREATE INDEX idx_appointments_barber_date ON appointments(barber_id, appointment_date);
CREATE INDEX idx_user_roles_user_id ON user_roles(user_id);
CREATE INDEX idx_user_roles_role_id ON user_roles(role_id);
CREATE INDEX idx_role_permissions_role_id ON role_permissions(role_id);

-- ============================================================
-- INSERCIONES INICIALES (SEEDING)
-- ============================================================

-- Insertar roles
INSERT INTO roles (name, description) VALUES
  ('admin', 'Administrador del sistema - acceso total'),
  ('barber', 'Barbero - gestión de citas y perfil'),
  ('user', 'Cliente - reserva de citas y perfil');

-- Insertar permisos
INSERT INTO permissions (name, description, resource, action) VALUES
  ('view_dashboard', 'Ver dashboard', 'dashboard', 'read'),
  ('manage_bookings', 'Crear y gestionar citas', 'appointments', 'create'),
  ('view_bookings', 'Ver citas', 'appointments', 'read'),
  ('manage_services', 'Crear y editar servicios', 'services', 'create'),
  ('manage_barbers', 'Gestionar barberos', 'barbers', 'create'),
  ('view_analytics', 'Ver analytics y reportes', 'analytics', 'read'),
  ('manage_users', 'Gestionar usuarios', 'users', 'create');

-- Asignar permisos a roles
INSERT INTO role_permissions (role_id, permission_id) VALUES
  -- Admin: todos los permisos
  ((SELECT id FROM roles WHERE name='admin'), (SELECT id FROM permissions WHERE name='view_dashboard')),
  ((SELECT id FROM roles WHERE name='admin'), (SELECT id FROM permissions WHERE name='manage_bookings')),
  ((SELECT id FROM roles WHERE name='admin'), (SELECT id FROM permissions WHERE name='manage_services')),
  ((SELECT id FROM roles WHERE name='admin'), (SELECT id FROM permissions WHERE name='manage_barbers')),
  ((SELECT id FROM roles WHERE name='admin'), (SELECT id FROM permissions WHERE name='view_analytics')),
  ((SELECT id FROM roles WHERE name='admin'), (SELECT id FROM permissions WHERE name='manage_users')),
  -- Barber: ver y gestionar citas propias
  ((SELECT id FROM roles WHERE name='barber'), (SELECT id FROM permissions WHERE name='view_bookings')),
  ((SELECT id FROM roles WHERE name='barber'), (SELECT id FROM permissions WHERE name='view_dashboard')),
  -- User: ver y crear citas
  ((SELECT id FROM roles WHERE name='user'), (SELECT id FROM permissions WHERE name='manage_bookings')),
  ((SELECT id FROM roles WHERE name='user'), (SELECT id FROM permissions WHERE name='view_bookings'));

-- Servicios de ejemplo
INSERT INTO services (name, description, duration_minutes, price, category) VALUES
  ('Corte Clasico', 'Corte tradicional con acabado preciso', 45, 14.00, 'haircut'),
  ('Fade Premium', 'Degradado moderno con perfilado detallado', 60, 20.00, 'haircut'),
  ('Ritual de Barba', 'Toalla caliente, perfilado y nutrido', 35, 12.00, 'beard'),
  ('Corte + Barba', 'Servicio combinado completo', 80, 28.00, 'combo');

-- ============================================================
-- VISTAS ÚTILES PARA LA APLICACIÓN
-- ============================================================

-- Vista: Obtener roles de un usuario
CREATE VIEW user_roles_view WITH (security_invoker = on) AS
SELECT ur.user_id AS id,
       r.name AS role_name
FROM user_roles ur
JOIN roles r ON ur.role_id = r.id;

GRANT SELECT ON user_roles_view TO anon, authenticated;

-- Vista: Obtener permisos de un usuario
CREATE VIEW user_permissions_view AS
SELECT DISTINCT u.id, u.email, p.name as permission_name
FROM users u
LEFT JOIN user_roles ur ON u.id = ur.user_id
LEFT JOIN role_permissions rp ON ur.role_id = rp.role_id
LEFT JOIN permissions p ON rp.permission_id = p.id;

-- Vista: Disponibilidad de barberos por fecha
CREATE VIEW barber_availability_view AS
SELECT b.id, b.user_id, u.full_name, u.phone,
  COUNT(CASE WHEN a.status = 'completed' THEN 1 END) as completed_appointments,
  COUNT(CASE WHEN a.status = 'pending' THEN 1 END) as pending_appointments,
  ROUND(COALESCE(r.rating, 0), 1) as average_rating
FROM barbers b
LEFT JOIN users u ON b.user_id = u.id
LEFT JOIN appointments a ON b.id = a.barber_id
LEFT JOIN (SELECT barber_id, AVG(rating) as rating FROM reviews GROUP BY barber_id) r ON b.id = r.barber_id
GROUP BY b.id, b.user_id, u.full_name, u.phone, r.rating;

-- RPC: valida si un horario es válido para el barbero
CREATE OR REPLACE FUNCTION public.validate_barber_slot(
  p_barber_id UUID,
  p_appointment_date DATE,
  p_appointment_time TIME,
  p_customer_phone TEXT
)
RETURNS JSONB AS $$
DECLARE
  v_day_of_week INTEGER;
  v_working_slot BOOLEAN;
  v_blocked_count INTEGER;
BEGIN
  IF p_customer_phone IS NOT NULL AND EXISTS (
    SELECT 1 FROM client_blacklist WHERE phone = p_customer_phone
  ) THEN
    RETURN jsonb_build_object('success', false, 'message', 'Tu número ha sido restringido por inasistencias');
  END IF;

  v_day_of_week := EXTRACT(ISODOW FROM p_appointment_date)::INTEGER - 1;

  SELECT TRUE INTO v_working_slot
  FROM barber_schedules
  WHERE barber_id = p_barber_id
    AND day_of_week = v_day_of_week
    AND is_active
    AND p_appointment_time >= start_time
    AND p_appointment_time < end_time
    AND (lunch_start IS NULL OR p_appointment_time < lunch_start OR p_appointment_time >= lunch_end)
  LIMIT 1;

  IF v_working_slot IS NOT TRUE THEN
    RETURN jsonb_build_object('success', false, 'message', 'El barbero no trabaja en ese horario o está en hora de comida.');
  END IF;

  SELECT COUNT(*) INTO v_blocked_count
  FROM barber_blocked_slots
  WHERE barber_id = p_barber_id
    AND blocked_date = p_appointment_date
    AND p_appointment_time >= start_time
    AND p_appointment_time < end_time;

  IF v_blocked_count > 0 THEN
    RETURN jsonb_build_object('success', false, 'message', 'Este horario está bloqueado para el barbero.');
  END IF;

  RETURN jsonb_build_object('success', true, 'message', 'Horario válido para reserva.');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC: booking atomico con verificación de horario, bloqueos y blacklist
CREATE OR REPLACE FUNCTION public.book_appointment(
  p_barber_id UUID,
  p_service_id UUID,
  p_customer_id UUID DEFAULT NULL,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_customer_email TEXT,
  p_appointment_date DATE,
  p_appointment_time TIME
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

-- RPC: finalizar cita y registrar venta de productos ligada a la cita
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
BEGIN
  SELECT barber_id, status INTO v_barber_id, v_status
  FROM public.appointments
  WHERE id = p_appointment_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'message', 'Cita no encontrada.');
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

CREATE OR REPLACE FUNCTION public.get_barber_payout(
  p_barber_id UUID,
  p_date DATE
)
RETURNS TABLE(
  service_total NUMERIC,
  product_total NUMERIC,
  service_commission NUMERIC,
  product_commission NUMERIC,
  total_payout NUMERIC
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    COALESCE((SELECT SUM(a.total_price)
      FROM public.appointments a
      JOIN public.services s ON s.id = a.service_id
      WHERE a.barber_id = p_barber_id
        AND a.appointment_date = p_date
        AND a.status = 'completed'
    ), 0),
    COALESCE((SELECT SUM(ps.total_price)
      FROM public.product_sales ps
      WHERE ps.barber_id = p_barber_id
        AND ps.created_at::date = p_date
    ), 0),
    COALESCE((SELECT SUM(a.total_price * COALESCE(b.commission_pct, s.commission_pct, 0.4))
      FROM public.appointments a
      JOIN public.services s ON s.id = a.service_id
      JOIN public.barbers b ON b.id = a.barber_id
      WHERE a.barber_id = p_barber_id
        AND a.appointment_date = p_date
        AND a.status = 'completed'
    ), 0),
    COALESCE((SELECT SUM(ps.total_price * COALESCE(b.commission_pct, s.commission_pct, 0.4))
      FROM public.product_sales ps
      JOIN public.barbers b ON b.id = ps.barber_id
      LEFT JOIN public.appointments a ON a.id = ps.appointment_id
      LEFT JOIN public.services s ON s.id = a.service_id
      WHERE ps.barber_id = p_barber_id
        AND ps.created_at::date = p_date
    ), 0),
    COALESCE((SELECT SUM(a.total_price * COALESCE(b.commission_pct, s.commission_pct, 0.4))
      FROM public.appointments a
      JOIN public.services s ON s.id = a.service_id
      JOIN public.barbers b ON b.id = a.barber_id
      WHERE a.barber_id = p_barber_id
        AND a.appointment_date = p_date
        AND a.status = 'completed'
    ), 0) + COALESCE((SELECT SUM(ps.total_price * COALESCE(b.commission_pct, s.commission_pct, 0.4))
      FROM public.product_sales ps
      JOIN public.barbers b ON b.id = ps.barber_id
      LEFT JOIN public.appointments a ON a.id = ps.appointment_id
      LEFT JOIN public.services s ON s.id = a.service_id
      WHERE ps.barber_id = p_barber_id
        AND ps.created_at::date = p_date
    ), 0);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.block_client_by_no_show()
RETURNS TRIGGER AS $$
DECLARE
  v_no_show_count INTEGER;
BEGIN
  IF NEW.status <> 'no_show' OR OLD.status = 'no_show' THEN
    RETURN NEW;
  END IF;

  IF NEW.customer_phone IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT COUNT(*) INTO v_no_show_count
  FROM public.appointments
  WHERE customer_phone = NEW.customer_phone
    AND status = 'no_show';

  IF v_no_show_count >= 3 THEN
    INSERT INTO client_blacklist (phone, reason, created_at)
    VALUES (NEW.customer_phone, 'Restringido después de 3 no-shows', NOW())
    ON CONFLICT (phone) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_block_client_blacklist ON public.appointments;
CREATE TRIGGER trg_block_client_blacklist
AFTER UPDATE OF status ON public.appointments
FOR EACH ROW
EXECUTE FUNCTION public.block_client_by_no_show();

-- ============================================================
-- ENDPOINT QUERIES RECOMENDADAS
-- ============================================================

-- 1. Obtener todas las citas de un cliente con detalles
-- SELECT a.id, a.appointment_date, a.appointment_time, s.name as service, 
--   u.full_name as barber_name, a.status, a.total_price
-- FROM appointments a
-- JOIN services s ON a.service_id = s.id
-- JOIN barbers b ON a.barber_id = b.id
-- JOIN users u ON b.user_id = u.id
-- WHERE a.customer_id = $1
-- ORDER BY a.appointment_date DESC;

-- 2. Dashboard KPI admin
-- SELECT 
--   (SELECT SUM(total_price) FROM appointments WHERE status='completed' AND appointment_date = CURRENT_DATE) as daily_revenue,
--   (SELECT COUNT(*) FROM appointments WHERE status='completed' AND appointment_date = CURRENT_DATE) as completed_today,
--   (SELECT AVG(total_price) FROM appointments WHERE status='completed' AND appointment_date = CURRENT_DATE) as avg_ticket,
--   (SELECT COUNT(DISTINCT customer_id) FROM appointments WHERE status='completed' AND appointment_date = CURRENT_DATE) as customers_today;

-- 3. Horarios disponibles de un barbero
-- SELECT bs.id, bs.day_of_week, bs.start_time, bs.end_time
-- FROM barber_schedules bs
-- WHERE bs.barber_id = $1 AND bs.is_active = true
-- ORDER BY bs.day_of_week;
