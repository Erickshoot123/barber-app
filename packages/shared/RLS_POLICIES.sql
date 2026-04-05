-- RLS policies for barbers and admin access

ALTER TABLE barbers ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_sales ENABLE ROW LEVEL SECURITY;

-- Barbers can select their own barbero record
CREATE POLICY "barbers_select_own_row" ON barbers
FOR SELECT TO authenticated
USING (
  (SELECT role_name FROM user_roles_view WHERE id = auth.uid()) = 'barber'
  AND user_id = auth.uid()
);

-- Admins have full access to barbers
CREATE POLICY "admins_full_access_barbers" ON barbers
FOR ALL TO authenticated
USING ((SELECT role_name FROM user_roles_view WHERE id = auth.uid()) = 'admin')
WITH CHECK ((SELECT role_name FROM user_roles_view WHERE id = auth.uid()) = 'admin');

-- Barbers can select and update their own appointments
CREATE POLICY "barbers_select_own_appointments" ON appointments
FOR SELECT TO authenticated
USING (
  (SELECT role_name FROM user_roles_view WHERE id = auth.uid()) = 'barber'
  AND barber_id = (SELECT id FROM barbers WHERE user_id = auth.uid())
);

CREATE POLICY "barbers_update_own_appointments" ON appointments
FOR UPDATE TO authenticated
USING (
  (SELECT role_name FROM user_roles_view WHERE id = auth.uid()) = 'barber'
  AND barber_id = (SELECT id FROM barbers WHERE user_id = auth.uid())
)
WITH CHECK (
  (SELECT role_name FROM user_roles_view WHERE id = auth.uid()) = 'barber'
  AND barber_id = (SELECT id FROM barbers WHERE user_id = auth.uid())
);

-- Admins have full access to appointments
CREATE POLICY "admins_full_access_appointments" ON appointments
FOR ALL TO authenticated
USING ((SELECT role_name FROM user_roles_view WHERE id = auth.uid()) = 'admin')
WITH CHECK ((SELECT role_name FROM user_roles_view WHERE id = auth.uid()) = 'admin');

-- Barbers can select all active products
CREATE POLICY "barbers_select_products" ON products
FOR SELECT TO authenticated
USING ((SELECT role_name FROM user_roles_view WHERE id = auth.uid()) IN ('admin', 'barber'));

-- Barbers can update product stock
CREATE POLICY "barbers_update_products" ON products
FOR UPDATE TO authenticated
USING ((SELECT role_name FROM user_roles_view WHERE id = auth.uid()) IN ('admin', 'barber'))
WITH CHECK ((SELECT role_name FROM user_roles_view WHERE id = auth.uid()) IN ('admin', 'barber'));

-- Admins have full access to products
CREATE POLICY "admins_full_access_products" ON products
FOR ALL TO authenticated
USING ((SELECT role_name FROM user_roles_view WHERE id = auth.uid()) = 'admin')
WITH CHECK ((SELECT role_name FROM user_roles_view WHERE id = auth.uid()) = 'admin');

-- Barbers can insert product sales only for their own barber id
CREATE POLICY "barbers_insert_sales" ON product_sales
FOR INSERT TO authenticated
WITH CHECK (
  (SELECT role_name FROM user_roles_view WHERE id = auth.uid()) = 'barber'
  AND barber_id = (SELECT id FROM barbers WHERE user_id = auth.uid())
);

-- Admins have full access to product_sales
CREATE POLICY "admins_full_access_product_sales" ON product_sales
FOR ALL TO authenticated
USING ((SELECT role_name FROM user_roles_view WHERE id = auth.uid()) = 'admin')
WITH CHECK ((SELECT role_name FROM user_roles_view WHERE id = auth.uid()) = 'admin');
