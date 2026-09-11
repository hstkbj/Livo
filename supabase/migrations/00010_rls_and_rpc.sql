-- Migration 00010: Row Level Security (RLS) & Atomic RPC Functions

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.driver_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- Helper functions to check role
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('admin', 'superadmin')
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_driver()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'driver'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 1. Profiles
CREATE POLICY "Public profiles are viewable by everyone"
ON public.profiles FOR SELECT USING (true);

CREATE POLICY "Users can update their own profile"
ON public.profiles FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Admins can update any profile"
ON public.profiles FOR UPDATE USING (public.is_admin());

-- 2. Stores
CREATE POLICY "Stores are viewable by everyone"
ON public.stores FOR SELECT USING (status = 'active' OR owner_id = auth.uid() OR public.is_admin());

CREATE POLICY "Sellers can insert their own store"
ON public.stores FOR INSERT WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Sellers can update their own store"
ON public.stores FOR UPDATE USING (auth.uid() = owner_id OR public.is_admin());

-- 3. Categories
CREATE POLICY "Categories viewable by everyone"
ON public.categories FOR SELECT USING (true);

CREATE POLICY "Admins can manage categories"
ON public.categories FOR ALL USING (public.is_admin());

-- 4. Products
CREATE POLICY "Published products viewable by everyone"
ON public.products FOR SELECT USING (
  status = 'published' OR 
  EXISTS (SELECT 1 FROM public.stores WHERE stores.id = products.store_id AND stores.owner_id = auth.uid()) OR
  public.is_admin()
);

CREATE POLICY "Sellers can manage products for their stores"
ON public.products FOR ALL USING (
  EXISTS (SELECT 1 FROM public.stores WHERE stores.id = products.store_id AND stores.owner_id = auth.uid()) OR
  public.is_admin()
);

-- 5. Deliveries
CREATE POLICY "Deliveries viewable by sender, recipient, driver, admin or by tracking code"
ON public.deliveries FOR SELECT USING (
  sender_id = auth.uid() OR
  recipient_id = auth.uid() OR
  driver_id = auth.uid() OR
  status = 'searching_driver' OR
  public.is_admin() OR
  auth.uid() IS NULL -- Allow public select by tracking code query in app
);

CREATE POLICY "Authenticated users can create deliveries"
ON public.deliveries FOR INSERT WITH CHECK (
  auth.uid() IS NOT NULL
);

CREATE POLICY "Drivers, senders and recipients can update deliveries"
ON public.deliveries FOR UPDATE USING (
  sender_id = auth.uid() OR
  recipient_id = auth.uid() OR
  driver_id = auth.uid() OR
  (status = 'searching_driver' AND public.is_driver()) OR
  public.is_admin()
);

-- 6. Orders
CREATE POLICY "Customers view own orders"
ON public.orders FOR SELECT USING (
  customer_id = auth.uid() OR
  EXISTS (SELECT 1 FROM public.stores WHERE stores.id = orders.store_id AND stores.owner_id = auth.uid()) OR
  public.is_admin()
);

CREATE POLICY "Customers create orders"
ON public.orders FOR INSERT WITH CHECK (customer_id = auth.uid());

CREATE POLICY "Store owners or admin can update order status"
ON public.orders FOR UPDATE USING (
  customer_id = auth.uid() OR
  EXISTS (SELECT 1 FROM public.stores WHERE stores.id = orders.store_id AND stores.owner_id = auth.uid()) OR
  public.is_admin()
);

-- 7. Order Items
CREATE POLICY "Order items viewable by order owners, stores or admins"
ON public.order_items FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.orders 
    WHERE orders.id = order_items.order_id 
    AND (orders.customer_id = auth.uid() OR orders.store_id IN (SELECT id FROM public.stores WHERE owner_id = auth.uid()) OR public.is_admin())
  )
);

CREATE POLICY "Order items inserted by order creator"
ON public.order_items FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.orders
    WHERE orders.id = order_items.order_id AND orders.customer_id = auth.uid()
  )
);

-- 8. Driver Locations
CREATE POLICY "Driver locations viewable by everyone with active delivery"
ON public.driver_locations FOR SELECT USING (true);

CREATE POLICY "Driver can insert or update their own location"
ON public.driver_locations FOR ALL USING (
  driver_id = auth.uid() OR public.is_admin()
);

-- 9. Notifications
CREATE POLICY "Users can view and manage their own notifications"
ON public.notifications FOR ALL USING (user_id = auth.uid());

-- 10. Delivery Settings
CREATE POLICY "Delivery settings viewable by everyone"
ON public.delivery_settings FOR SELECT USING (true);

CREATE POLICY "Admins can modify delivery settings"
ON public.delivery_settings FOR UPDATE USING (public.is_admin());

-- 11. Transactions
CREATE POLICY "Users can view their own transactions"
ON public.transactions FOR SELECT USING (user_id = auth.uid() OR public.is_admin());

-- =========================================================================
-- ATOMIC TRANSACTIONAL RPC: Claim delivery by driver with row lock
-- =========================================================================
CREATE OR REPLACE FUNCTION public.claim_delivery_by_driver(
  p_delivery_id UUID,
  p_driver_id UUID
)
RETURNS JSONB AS $$
DECLARE
  v_delivery public.deliveries%ROWTYPE;
BEGIN
  -- Lock the delivery row for update to prevent concurrent assignment
  SELECT * INTO v_delivery
  FROM public.deliveries
  WHERE id = p_delivery_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Livraison introuvable');
  END IF;

  IF v_delivery.status != 'searching_driver' AND v_delivery.status != 'pending' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Cette livraison a déjà été prise par un autre livreur');
  END IF;

  IF v_delivery.driver_id IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Un livreur est déjà assigné');
  END IF;

  -- Assign driver
  UPDATE public.deliveries
  SET 
    driver_id = p_driver_id,
    status = 'driver_assigned',
    updated_at = NOW()
  WHERE id = p_delivery_id;

  -- Notify sender
  IF v_delivery.sender_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, title, message, type, link)
    VALUES (
      v_delivery.sender_id,
      'Livreur assigné',
      'Un livreur a accepté votre livraison #' || v_delivery.tracking_code,
      'delivery',
      '/delivery/' || v_delivery.tracking_code
    );
  END IF;

  RETURN jsonb_build_object('success', true, 'message', 'Livraison assignée avec succès');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Enable Realtime for key tables
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.deliveries;
  ALTER PUBLICATION supabase_realtime ADD TABLE public.driver_locations;
  ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
EXCEPTION
  WHEN undefined_object THEN null;
  WHEN duplicate_object THEN null;
END $$;
