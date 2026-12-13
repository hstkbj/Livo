-- Migration 00011: Sécurité (RLS durcie) et workflow métier côté serveur
--
-- Objectifs
--   1. Plus aucune écriture sensible depuis le navigateur : prix, frais de livraison,
--      statuts, rôles et assignations passent par des fonctions SECURITY DEFINER.
--   2. Personne ne peut se promouvoir admin (inscription ou mise à jour du profil).
--   3. Les données personnelles (profils, livraisons, positions) ne sont lisibles que
--      par les personnes concernées.
--   4. Le workflow vendeur -> livraison -> livreur est piloté par la base.
--
-- Premier administrateur : à créer une seule fois depuis le SQL Editor Supabase
--   UPDATE public.profiles SET role = 'superadmin' WHERE email = 'vous@exemple.com';

-- ---------------------------------------------------------------------------
-- 0. Évolutions de schéma
-- ---------------------------------------------------------------------------
ALTER TABLE public.stores ALTER COLUMN status SET DEFAULT 'pending';
CREATE UNIQUE INDEX IF NOT EXISTS uq_stores_owner ON public.stores(owner_id);

ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'cash'
        CHECK (payment_method IN ('cash', 'mobile_money')),
    ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'unpaid'
        CHECK (payment_status IN ('unpaid', 'paid', 'refunded'));

ALTER TABLE public.deliveries
    ADD COLUMN IF NOT EXISTS platform_fee NUMERIC(10, 2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS driver_earning NUMERIC(10, 2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS assigned_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ;

ALTER TABLE public.delivery_settings
    ADD COLUMN IF NOT EXISTS platform_fee_percent NUMERIC(5, 2) NOT NULL DEFAULT 15
        CHECK (platform_fee_percent >= 0 AND platform_fee_percent <= 50),
    ADD COLUMN IF NOT EXISTS fallback_distance_km NUMERIC(5, 2) NOT NULL DEFAULT 3
        CHECK (fallback_distance_km > 0);

-- ---------------------------------------------------------------------------
-- 1. Fonctions utilitaires (rôles)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('admin', 'superadmin')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_driver()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'driver'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_approved_driver()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'driver' AND is_driver_approved = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_seller()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'seller'
  );
$$;

-- L'utilisateur courant est-il concerné par cette livraison ?
CREATE OR REPLACE FUNCTION public.is_delivery_participant(p_delivery_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.deliveries d
      WHERE d.id = p_delivery_id
        AND (d.sender_id = auth.uid() OR d.recipient_id = auth.uid() OR d.driver_id = auth.uid())
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.driver_owns_delivery(p_delivery_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.deliveries d
    WHERE d.id = p_delivery_id AND d.driver_id = auth.uid()
  );
$$;

-- Le profil p_profile_id est-il le livreur d'une livraison où je suis impliqué ?
CREATE OR REPLACE FUNCTION public.is_my_driver(p_profile_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.deliveries d
    WHERE d.driver_id = p_profile_id
      AND (d.sender_id = auth.uid() OR d.recipient_id = auth.uid())
  );
$$;

-- ---------------------------------------------------------------------------
-- 2. Calculs serveur : distance, tarif, code de suivi, notifications
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.haversine_km(
  lat1 DOUBLE PRECISION, lon1 DOUBLE PRECISION,
  lat2 DOUBLE PRECISION, lon2 DOUBLE PRECISION
) RETURNS NUMERIC LANGUAGE sql IMMUTABLE AS $$
  SELECT round((
    6371 * 2 * asin(sqrt(
      power(sin(radians(lat2 - lat1) / 2), 2) +
      cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lon2 - lon1) / 2), 2)
    ))
  )::numeric, 1);
$$;

-- Distance utilisée pour la tarification : GPS si disponible, sinon distance par défaut
CREATE OR REPLACE FUNCTION public.pricing_distance(
  lat1 DOUBLE PRECISION, lon1 DOUBLE PRECISION,
  lat2 DOUBLE PRECISION, lon2 DOUBLE PRECISION
) RETURNS NUMERIC LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_fallback NUMERIC;
BEGIN
  IF lat1 IS NOT NULL AND lon1 IS NOT NULL AND lat2 IS NOT NULL AND lon2 IS NOT NULL THEN
    RETURN public.haversine_km(lat1, lon1, lat2, lon2);
  END IF;
  SELECT fallback_distance_km INTO v_fallback FROM public.delivery_settings LIMIT 1;
  RETURN COALESCE(v_fallback, 3);
END;
$$;

CREATE OR REPLACE FUNCTION public.compute_delivery_fee(p_distance NUMERIC)
RETURNS NUMERIC LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.delivery_settings%ROWTYPE;
BEGIN
  SELECT * INTO s FROM public.delivery_settings LIMIT 1;
  IF NOT FOUND THEN
    s.base_fee := 500; s.price_per_km := 150; s.min_fee := 500;
  END IF;
  RETURN ceil(greatest(s.base_fee + COALESCE(p_distance, 0) * s.price_per_km, s.min_fee) / 50) * 50;
END;
$$;

CREATE OR REPLACE FUNCTION public.generate_tracking_code()
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE
  alphabet CONSTANT TEXT := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes BYTEA;
  code TEXT;
  i INT;
BEGIN
  LOOP
    bytes := gen_random_bytes(7);
    code := 'LIV-';
    FOR i IN 0..6 LOOP
      code := code || substr(alphabet, (get_byte(bytes, i) % 31) + 1, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.deliveries WHERE tracking_code = code);
  END LOOP;
  RETURN code;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_user(
  p_user_id UUID, p_title TEXT, p_message TEXT, p_type TEXT DEFAULT 'info', p_link TEXT DEFAULT NULL
) RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.notifications (user_id, title, message, type, link)
  SELECT p_user_id, p_title, p_message, p_type, p_link
  WHERE p_user_id IS NOT NULL;
$$;

-- Prévient tous les livreurs validés et disponibles qu'une course est à prendre
CREATE OR REPLACE FUNCTION public.notify_available_drivers(p_delivery_id UUID)
RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.notifications (user_id, title, message, type, link)
  SELECT p.id, 'Nouvelle course disponible',
         'Une course de ' || d.delivery_fee::int || ' FCFA attend un livreur (' || d.tracking_code || ').',
         'delivery', '/driver/dashboard'
  FROM public.profiles p, public.deliveries d
  WHERE d.id = p_delivery_id
    AND p.role = 'driver' AND p.is_driver_approved = true AND p.driver_status = 'available';
$$;

-- Remet le livreur en "available" s'il n'a plus de course en cours
CREATE OR REPLACE FUNCTION public.refresh_driver_status(p_driver_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_driver_id IS NULL THEN RETURN; END IF;
  UPDATE public.profiles
  SET driver_status = CASE
        WHEN EXISTS (
          SELECT 1 FROM public.deliveries
          WHERE driver_id = p_driver_id
            AND status IN ('driver_assigned', 'driver_arriving', 'picked_up', 'in_transit')
        ) THEN 'busy' ELSE 'available' END,
      updated_at = NOW()
  WHERE id = p_driver_id AND driver_status <> 'offline';
END;
$$;

-- ---------------------------------------------------------------------------
-- 3. Profils : création sécurisée et colonnes protégées
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_role TEXT := COALESCE(NEW.raw_user_meta_data->>'role', 'customer');
BEGIN
  -- Seuls ces trois rôles peuvent être choisis à l'inscription. Jamais admin.
  IF v_role NOT IN ('customer', 'seller', 'driver') THEN
    v_role := 'customer';
  END IF;

  INSERT INTO public.profiles (id, email, full_name, phone, role, is_driver_approved, vehicle_type)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NULLIF(left(NEW.raw_user_meta_data->>'full_name', 120), ''), split_part(NEW.email, '@', 1)),
    NULLIF(left(NEW.raw_user_meta_data->>'phone', 30), ''),
    v_role::user_role,
    false,
    CASE WHEN NEW.raw_user_meta_data->>'vehicle_type' IN ('motorcycle', 'bicycle', 'car')
         THEN NEW.raw_user_meta_data->>'vehicle_type' ELSE 'motorcycle' END
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.protect_profile_columns()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- Les appels sans utilisateur (SQL Editor, service_role) ne sont pas restreints
  IF auth.uid() IS NULL OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF NEW.id <> OLD.id OR NEW.email <> OLD.email THEN
    RAISE EXCEPTION 'Identifiant et email non modifiables ici';
  END IF;

  IF NEW.is_driver_approved IS DISTINCT FROM OLD.is_driver_approved THEN
    RAISE EXCEPTION 'La validation livreur est réservée à l''administration';
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF OLD.role NOT IN ('customer', 'seller', 'driver')
       OR NEW.role NOT IN ('customer', 'seller', 'driver') THEN
      RAISE EXCEPTION 'Changement de rôle non autorisé';
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.deliveries
      WHERE driver_id = OLD.id
        AND status IN ('driver_assigned', 'driver_arriving', 'picked_up', 'in_transit')
    ) THEN
      RAISE EXCEPTION 'Terminez vos livraisons en cours avant de changer de rôle';
    END IF;
    IF NEW.role = 'driver' THEN
      NEW.is_driver_approved := false;
      NEW.driver_status := 'offline';
    END IF;
  END IF;

  -- Un livreur non validé ne peut pas se mettre en ligne
  IF NEW.driver_status IS DISTINCT FROM OLD.driver_status
     AND NEW.driver_status <> 'offline'
     AND NOT (NEW.role = 'driver' AND NEW.is_driver_approved) THEN
    RAISE EXCEPTION 'Votre compte livreur doit d''abord être validé';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_columns ON public.profiles;
CREATE TRIGGER trg_protect_profile_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_columns();

CREATE OR REPLACE FUNCTION public.protect_store_columns()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() THEN
    RETURN NEW;
  END IF;
  IF NEW.owner_id <> OLD.owner_id OR NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'Le statut de la boutique est géré par l''administration';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_store_columns ON public.stores;
CREATE TRIGGER trg_protect_store_columns
  BEFORE UPDATE ON public.stores
  FOR EACH ROW EXECUTE FUNCTION public.protect_store_columns();

-- ---------------------------------------------------------------------------
-- 4. Politiques RLS (remplacement complet)
-- ---------------------------------------------------------------------------
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT schemaname, tablename, policyname FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('profiles','stores','products','deliveries','orders','order_items',
                        'driver_locations','notifications','delivery_settings','transactions')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', r.policyname, r.schemaname, r.tablename);
  END LOOP;
END $$;

-- profiles
CREATE POLICY profiles_select ON public.profiles FOR SELECT USING (
  id = auth.uid() OR public.is_admin() OR public.is_my_driver(id)
);
CREATE POLICY profiles_update ON public.profiles FOR UPDATE
  USING (id = auth.uid() OR public.is_admin())
  WITH CHECK (id = auth.uid() OR public.is_admin());

-- stores
CREATE POLICY stores_select ON public.stores FOR SELECT USING (
  status = 'active' OR owner_id = auth.uid() OR public.is_admin()
);
CREATE POLICY stores_insert ON public.stores FOR INSERT WITH CHECK (
  (owner_id = auth.uid() AND status = 'pending' AND public.is_seller()) OR public.is_admin()
);
CREATE POLICY stores_update ON public.stores FOR UPDATE
  USING (owner_id = auth.uid() OR public.is_admin())
  WITH CHECK (owner_id = auth.uid() OR public.is_admin());

-- products
CREATE POLICY products_select ON public.products FOR SELECT USING (
  (status = 'published' AND EXISTS (
     SELECT 1 FROM public.stores s WHERE s.id = products.store_id AND s.status = 'active'))
  OR EXISTS (SELECT 1 FROM public.stores s WHERE s.id = products.store_id AND s.owner_id = auth.uid())
  OR public.is_admin()
);
CREATE POLICY products_write ON public.products FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.stores s WHERE s.id = products.store_id AND s.owner_id = auth.uid())
    OR public.is_admin()
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.stores s WHERE s.id = products.store_id AND s.owner_id = auth.uid())
    OR public.is_admin()
  );

-- deliveries : lecture seule côté client, toute écriture passe par les fonctions
CREATE POLICY deliveries_select ON public.deliveries FOR SELECT USING (
  sender_id = auth.uid()
  OR recipient_id = auth.uid()
  OR driver_id = auth.uid()
  OR public.is_admin()
  OR (status = 'searching_driver' AND driver_id IS NULL AND public.is_approved_driver())
);

-- orders / order_items : lecture seule côté client
CREATE POLICY orders_select ON public.orders FOR SELECT USING (
  customer_id = auth.uid()
  OR EXISTS (SELECT 1 FROM public.stores s WHERE s.id = orders.store_id AND s.owner_id = auth.uid())
  OR public.is_admin()
);
CREATE POLICY order_items_select ON public.order_items FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = order_items.order_id
      AND (o.customer_id = auth.uid()
           OR EXISTS (SELECT 1 FROM public.stores s WHERE s.id = o.store_id AND s.owner_id = auth.uid())
           OR public.is_admin())
  )
);

-- driver_locations
CREATE POLICY driver_locations_select ON public.driver_locations FOR SELECT USING (
  driver_id = auth.uid()
  OR public.is_admin()
  OR (delivery_id IS NOT NULL AND public.is_delivery_participant(delivery_id))
);
CREATE POLICY driver_locations_write ON public.driver_locations FOR ALL
  USING (driver_id = auth.uid())
  WITH CHECK (
    driver_id = auth.uid()
    AND public.is_approved_driver()
    AND (delivery_id IS NULL OR public.driver_owns_delivery(delivery_id))
  );

-- notifications : chacun gère les siennes, la création passe par le serveur
CREATE POLICY notifications_select ON public.notifications FOR SELECT USING (user_id = auth.uid());
CREATE POLICY notifications_update ON public.notifications FOR UPDATE
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY notifications_delete ON public.notifications FOR DELETE USING (user_id = auth.uid());

-- delivery_settings
CREATE POLICY delivery_settings_select ON public.delivery_settings FOR SELECT USING (true);
CREATE POLICY delivery_settings_update ON public.delivery_settings FOR UPDATE
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- transactions : lecture seule, écriture par les Edge Functions (service_role)
CREATE POLICY transactions_select ON public.transactions FOR SELECT USING (
  user_id = auth.uid() OR public.is_admin()
);

-- ---------------------------------------------------------------------------
-- 5. Livraisons : création, suivi public par code, saisie du destinataire
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.quote_delivery(
  p_pickup_lat DOUBLE PRECISION DEFAULT NULL, p_pickup_lng DOUBLE PRECISION DEFAULT NULL,
  p_dest_lat DOUBLE PRECISION DEFAULT NULL, p_dest_lng DOUBLE PRECISION DEFAULT NULL
) RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_dist NUMERIC;
BEGIN
  v_dist := public.pricing_distance(p_pickup_lat, p_pickup_lng, p_dest_lat, p_dest_lng);
  RETURN jsonb_build_object('distance_km', v_dist, 'fee', public.compute_delivery_fee(v_dist));
END;
$$;

CREATE OR REPLACE FUNCTION public.create_direct_delivery(
  p_sender_name TEXT, p_sender_phone TEXT,
  p_pickup_address TEXT, p_pickup_lat DOUBLE PRECISION, p_pickup_lng DOUBLE PRECISION,
  p_package_description TEXT, p_package_weight TEXT DEFAULT NULL,
  p_special_instructions TEXT DEFAULT NULL,
  p_destination_address TEXT DEFAULT NULL,
  p_destination_lat DOUBLE PRECISION DEFAULT NULL, p_destination_lng DOUBLE PRECISION DEFAULT NULL,
  p_recipient_name TEXT DEFAULT NULL, p_recipient_phone TEXT DEFAULT NULL
) RETURNS public.deliveries LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_dist NUMERIC := 0;
  v_fee NUMERIC;
  v_has_dest BOOLEAN := COALESCE(NULLIF(trim(p_destination_address), ''), '') <> '';
  v_row public.deliveries;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Connexion requise'; END IF;
  IF COALESCE(trim(p_sender_name), '') = '' OR COALESCE(trim(p_sender_phone), '') = ''
     OR COALESCE(trim(p_pickup_address), '') = '' OR COALESCE(trim(p_package_description), '') = '' THEN
    RAISE EXCEPTION 'Renseignez l''expéditeur, l''adresse de départ et le contenu du colis';
  END IF;

  IF v_has_dest THEN
    v_dist := public.pricing_distance(p_pickup_lat, p_pickup_lng, p_destination_lat, p_destination_lng);
    v_fee := public.compute_delivery_fee(v_dist);
  ELSE
    v_fee := public.compute_delivery_fee(0);
  END IF;

  INSERT INTO public.deliveries (
    tracking_code, type, sender_id, sender_name, sender_phone,
    recipient_name, recipient_phone,
    pickup_address, pickup_latitude, pickup_longitude,
    destination_address, destination_latitude, destination_longitude,
    package_description, package_weight, special_instructions,
    distance_km, delivery_fee, status
  ) VALUES (
    public.generate_tracking_code(), 'direct', auth.uid(), trim(p_sender_name), trim(p_sender_phone),
    NULLIF(trim(p_recipient_name), ''), NULLIF(trim(p_recipient_phone), ''),
    trim(p_pickup_address), p_pickup_lat, p_pickup_lng,
    CASE WHEN v_has_dest THEN trim(p_destination_address) END,
    CASE WHEN v_has_dest THEN p_destination_lat END,
    CASE WHEN v_has_dest THEN p_destination_lng END,
    trim(p_package_description), NULLIF(trim(p_package_weight), ''), NULLIF(trim(p_special_instructions), ''),
    v_dist, v_fee,
    CASE WHEN v_has_dest THEN 'searching_driver'::delivery_status ELSE 'pending'::delivery_status END
  ) RETURNING * INTO v_row;

  IF v_has_dest THEN
    PERFORM public.notify_available_drivers(v_row.id);
  END IF;
  RETURN v_row;
END;
$$;

-- Suivi public : le code de suivi fait office de secret, aucune table n'est exposée
CREATE OR REPLACE FUNCTION public.track_delivery(p_code TEXT)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  d public.deliveries%ROWTYPE;
  drv public.profiles%ROWTYPE;
  loc public.driver_locations%ROWTYPE;
BEGIN
  SELECT * INTO d FROM public.deliveries WHERE tracking_code = upper(trim(p_code));
  IF NOT FOUND THEN RETURN NULL; END IF;

  IF d.driver_id IS NOT NULL THEN
    SELECT * INTO drv FROM public.profiles WHERE id = d.driver_id;
    SELECT * INTO loc FROM public.driver_locations
      WHERE driver_id = d.driver_id AND delivery_id = d.id AND is_active;
  END IF;

  RETURN jsonb_build_object(
    'id', d.id, 'tracking_code', d.tracking_code, 'type', d.type, 'status', d.status,
    'sender_name', d.sender_name,
    'recipient_name', d.recipient_name,
    'pickup_address', d.pickup_address,
    'pickup_latitude', d.pickup_latitude, 'pickup_longitude', d.pickup_longitude,
    'destination_address', d.destination_address,
    'destination_latitude', d.destination_latitude, 'destination_longitude', d.destination_longitude,
    'package_description', d.package_description,
    'distance_km', d.distance_km, 'delivery_fee', d.delivery_fee, 'currency', d.currency,
    'created_at', d.created_at, 'updated_at', d.updated_at,
    'driver', CASE WHEN drv.id IS NULL THEN NULL ELSE jsonb_build_object(
        'full_name', drv.full_name, 'phone', drv.phone, 'vehicle_type', drv.vehicle_type) END,
    'driver_location', CASE WHEN loc.driver_id IS NULL THEN NULL ELSE jsonb_build_object(
        'latitude', loc.latitude, 'longitude', loc.longitude, 'heading', loc.heading,
        'updated_at', loc.updated_at) END
  );
END;
$$;

-- Le destinataire (connecté ou non) renseigne son adresse grâce au code de suivi
CREATE OR REPLACE FUNCTION public.claim_delivery_by_recipient(
  p_code TEXT, p_recipient_name TEXT, p_recipient_phone TEXT,
  p_destination_address TEXT,
  p_destination_lat DOUBLE PRECISION DEFAULT NULL, p_destination_lng DOUBLE PRECISION DEFAULT NULL,
  p_special_instructions TEXT DEFAULT NULL
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  d public.deliveries%ROWTYPE;
  v_dist NUMERIC;
  v_fee NUMERIC;
BEGIN
  IF COALESCE(trim(p_recipient_name), '') = '' OR COALESCE(trim(p_recipient_phone), '') = ''
     OR COALESCE(trim(p_destination_address), '') = '' THEN
    RAISE EXCEPTION 'Renseignez votre nom, votre téléphone et l''adresse de livraison';
  END IF;

  SELECT * INTO d FROM public.deliveries WHERE tracking_code = upper(trim(p_code)) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Code de livraison invalide ou colis introuvable'; END IF;
  IF d.type <> 'direct' OR d.status <> 'pending' OR d.destination_address IS NOT NULL THEN
    RAISE EXCEPTION 'Cette livraison a déjà une adresse de destination';
  END IF;

  v_dist := public.pricing_distance(d.pickup_latitude, d.pickup_longitude, p_destination_lat, p_destination_lng);
  v_fee := public.compute_delivery_fee(v_dist);

  UPDATE public.deliveries SET
    recipient_id = COALESCE(auth.uid(), recipient_id),
    recipient_name = trim(p_recipient_name),
    recipient_phone = trim(p_recipient_phone),
    destination_address = trim(p_destination_address),
    destination_latitude = p_destination_lat,
    destination_longitude = p_destination_lng,
    special_instructions = COALESCE(NULLIF(trim(p_special_instructions), ''), special_instructions),
    distance_km = v_dist,
    delivery_fee = v_fee,
    status = 'searching_driver',
    updated_at = NOW()
  WHERE id = d.id
  RETURNING * INTO d;

  PERFORM public.notify_user(d.sender_id, 'Destinataire localisé',
    d.recipient_name || ' a renseigné son adresse. Nous cherchons un livreur.',
    'delivery', '/delivery/' || d.tracking_code);
  PERFORM public.notify_available_drivers(d.id);

  RETURN jsonb_build_object('id', d.id, 'tracking_code', d.tracking_code,
                            'delivery_fee', d.delivery_fee, 'distance_km', d.distance_km, 'status', d.status);
END;
$$;

-- ---------------------------------------------------------------------------
-- 6. Livreurs : prise en charge, progression, désistement
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.claim_delivery_by_driver(p_delivery_id UUID, p_driver_id UUID DEFAULT NULL)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  d public.deliveries%ROWTYPE;
  v_active INT;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_approved_driver() THEN
    RETURN jsonb_build_object('success', false, 'error', 'Compte livreur validé requis');
  END IF;
  IF p_driver_id IS NOT NULL AND p_driver_id <> auth.uid() THEN
    RETURN jsonb_build_object('success', false, 'error', 'Action non autorisée');
  END IF;

  SELECT count(*) INTO v_active FROM public.deliveries
   WHERE driver_id = auth.uid() AND status IN ('driver_assigned', 'driver_arriving', 'picked_up', 'in_transit');
  IF v_active >= 3 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Vous avez déjà 3 courses en cours');
  END IF;

  SELECT * INTO d FROM public.deliveries WHERE id = p_delivery_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Livraison introuvable');
  END IF;
  IF d.status <> 'searching_driver' OR d.driver_id IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Cette course a déjà été prise par un autre livreur');
  END IF;

  UPDATE public.deliveries
     SET driver_id = auth.uid(), status = 'driver_assigned', assigned_at = NOW(), updated_at = NOW()
   WHERE id = d.id;
  UPDATE public.profiles SET driver_status = 'busy', updated_at = NOW() WHERE id = auth.uid();

  PERFORM public.notify_user(d.sender_id, 'Livreur assigné',
    'Un livreur a accepté la livraison ' || d.tracking_code || '.', 'delivery', '/delivery/' || d.tracking_code);
  IF d.recipient_id IS NOT NULL AND d.recipient_id IS DISTINCT FROM d.sender_id THEN
    PERFORM public.notify_user(d.recipient_id, 'Livreur assigné',
      'Un livreur prend en charge votre colis ' || d.tracking_code || '.', 'delivery', '/delivery/' || d.tracking_code);
  END IF;

  RETURN jsonb_build_object('success', true, 'message', 'Livraison assignée avec succès');
END;
$$;

CREATE OR REPLACE FUNCTION public.update_delivery_status(p_delivery_id UUID, p_status delivery_status)
RETURNS public.deliveries LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  d public.deliveries%ROWTYPE;
  v_admin BOOLEAN := public.is_admin();
  v_allowed BOOLEAN := false;
  v_pct NUMERIC;
  v_platform NUMERIC;
  v_label TEXT;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Connexion requise'; END IF;

  SELECT * INTO d FROM public.deliveries WHERE id = p_delivery_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Livraison introuvable'; END IF;
  IF d.status = p_status THEN RETURN d; END IF;
  IF d.status IN ('delivered', 'cancelled', 'failed') AND NOT v_admin THEN
    RAISE EXCEPTION 'Cette livraison est terminée';
  END IF;

  IF v_admin THEN
    v_allowed := true;
  ELSIF d.driver_id = auth.uid() THEN
    v_allowed := (d.status, p_status) IN (
      ('driver_assigned', 'driver_arriving'), ('driver_assigned', 'picked_up'),
      ('driver_arriving', 'picked_up'),
      ('picked_up', 'in_transit'), ('picked_up', 'delivered'), ('picked_up', 'failed'),
      ('in_transit', 'delivered'), ('in_transit', 'failed')
    );
  ELSIF d.sender_id = auth.uid() AND d.type = 'direct' THEN
    v_allowed := p_status = 'cancelled' AND d.status IN ('pending', 'searching_driver');
  END IF;

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'Changement de statut non autorisé (% vers %)', d.status, p_status;
  END IF;

  UPDATE public.deliveries SET status = p_status, updated_at = NOW() WHERE id = d.id RETURNING * INTO d;

  IF p_status = 'delivered' THEN
    SELECT platform_fee_percent INTO v_pct FROM public.delivery_settings LIMIT 1;
    v_platform := round(d.delivery_fee * COALESCE(v_pct, 15) / 100);
    UPDATE public.deliveries
       SET delivered_at = NOW(), platform_fee = v_platform, driver_earning = d.delivery_fee - v_platform
     WHERE id = d.id RETURNING * INTO d;
  END IF;

  -- Synchronisation de la commande marketplace liée
  IF d.order_id IS NOT NULL THEN
    IF p_status = 'picked_up' THEN
      UPDATE public.orders SET status = 'picked_up', updated_at = NOW() WHERE id = d.order_id;
    ELSIF p_status = 'delivered' THEN
      UPDATE public.orders
         SET status = 'delivered', updated_at = NOW(),
             payment_status = CASE WHEN payment_method = 'cash' THEN 'paid' ELSE payment_status END
       WHERE id = d.order_id;
    ELSIF p_status = 'cancelled' THEN
      UPDATE public.orders SET status = 'cancelled', updated_at = NOW() WHERE id = d.order_id AND status <> 'delivered';
    END IF;
  END IF;

  IF d.driver_id IS NOT NULL AND p_status IN ('delivered', 'cancelled', 'failed') THEN
    PERFORM public.refresh_driver_status(d.driver_id);
  END IF;

  v_label := CASE p_status
    WHEN 'driver_arriving' THEN 'Le livreur arrive au point de récupération'
    WHEN 'picked_up' THEN 'Colis récupéré par le livreur'
    WHEN 'in_transit' THEN 'Colis en route vers la destination'
    WHEN 'delivered' THEN 'Colis livré avec succès'
    WHEN 'cancelled' THEN 'Livraison annulée'
    WHEN 'failed' THEN 'La livraison a échoué, le support va vous contacter'
    ELSE NULL END;
  IF v_label IS NOT NULL THEN
    PERFORM public.notify_user(d.sender_id, 'Livraison ' || d.tracking_code, v_label, 'delivery', '/delivery/' || d.tracking_code);
    IF d.recipient_id IS NOT NULL AND d.recipient_id IS DISTINCT FROM d.sender_id THEN
      PERFORM public.notify_user(d.recipient_id, 'Livraison ' || d.tracking_code, v_label, 'delivery', '/delivery/' || d.tracking_code);
    END IF;
  END IF;

  RETURN d;
END;
$$;

-- Le livreur se désiste avant d'avoir récupéré le colis : la course retourne dans la file
CREATE OR REPLACE FUNCTION public.release_delivery(p_delivery_id UUID)
RETURNS public.deliveries LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE d public.deliveries%ROWTYPE; v_driver UUID;
BEGIN
  SELECT * INTO d FROM public.deliveries WHERE id = p_delivery_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Livraison introuvable'; END IF;
  IF NOT (d.driver_id = auth.uid() OR public.is_admin()) THEN
    RAISE EXCEPTION 'Action non autorisée';
  END IF;
  IF d.status NOT IN ('driver_assigned', 'driver_arriving') THEN
    RAISE EXCEPTION 'Le colis est déjà récupéré, la course ne peut plus être libérée';
  END IF;
  v_driver := d.driver_id;
  UPDATE public.deliveries SET driver_id = NULL, assigned_at = NULL, status = 'searching_driver', updated_at = NOW()
   WHERE id = d.id RETURNING * INTO d;
  PERFORM public.refresh_driver_status(v_driver);
  PERFORM public.notify_available_drivers(d.id);
  RETURN d;
END;
$$;

-- ---------------------------------------------------------------------------
-- 7. Commandes marketplace
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_order(
  p_store_id UUID,
  p_shipping_name TEXT, p_shipping_phone TEXT, p_shipping_address TEXT,
  p_shipping_lat DOUBLE PRECISION, p_shipping_lng DOUBLE PRECISION,
  p_notes TEXT, p_items JSONB, p_payment_method TEXT DEFAULT 'cash'
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  st public.stores%ROWTYPE;
  v_subtotal NUMERIC := 0;
  v_count INT;
  v_found INT;
  v_dist NUMERIC;
  v_fee NUMERIC;
  v_delivery public.deliveries%ROWTYPE;
  v_order public.orders%ROWTYPE;
  v_items JSONB;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Connexion requise'; END IF;
  IF p_payment_method NOT IN ('cash', 'mobile_money') THEN RAISE EXCEPTION 'Mode de paiement invalide'; END IF;
  IF COALESCE(trim(p_shipping_name), '') = '' OR COALESCE(trim(p_shipping_phone), '') = ''
     OR COALESCE(trim(p_shipping_address), '') = '' THEN
    RAISE EXCEPTION 'Renseignez le nom, le téléphone et l''adresse de livraison';
  END IF;
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0
     OR jsonb_array_length(p_items) > 50 THEN
    RAISE EXCEPTION 'Panier vide ou invalide';
  END IF;

  SELECT * INTO st FROM public.stores WHERE id = p_store_id;
  IF NOT FOUND OR st.status <> 'active' THEN RAISE EXCEPTION 'Cette boutique n''est pas disponible'; END IF;
  IF st.owner_id = auth.uid() THEN RAISE EXCEPTION 'Vous ne pouvez pas commander dans votre propre boutique'; END IF;

  -- Fusionne les lignes dupliquées d'un même produit
  SELECT COALESCE(jsonb_agg(jsonb_build_object('product_id', product_id, 'quantity', quantity)), '[]'::jsonb)
    INTO v_items
  FROM (
    SELECT (e->>'product_id')::uuid AS product_id, sum((e->>'quantity')::int)::int AS quantity
    FROM jsonb_array_elements(p_items) e
    GROUP BY 1
  ) merged;

  IF EXISTS (SELECT 1 FROM jsonb_to_recordset(v_items) AS x(product_id UUID, quantity INT)
             WHERE x.quantity < 1 OR x.quantity > 99) THEN
    RAISE EXCEPTION 'Quantité invalide';
  END IF;

  SELECT count(*) INTO v_count FROM jsonb_to_recordset(v_items) AS x(product_id UUID, quantity INT);
  SELECT count(*), COALESCE(sum(p.price * x.quantity), 0) INTO v_found, v_subtotal
  FROM jsonb_to_recordset(v_items) AS x(product_id UUID, quantity INT)
  JOIN public.products p ON p.id = x.product_id
  WHERE p.store_id = p_store_id AND p.status = 'published' AND p.in_stock;

  IF v_found <> v_count THEN
    RAISE EXCEPTION 'Un ou plusieurs produits ne sont plus disponibles';
  END IF;

  v_dist := public.pricing_distance(st.latitude, st.longitude, p_shipping_lat, p_shipping_lng);
  v_fee := public.compute_delivery_fee(v_dist);

  INSERT INTO public.deliveries (
    tracking_code, type, sender_id, sender_name, sender_phone, recipient_id, recipient_name, recipient_phone,
    pickup_address, pickup_latitude, pickup_longitude,
    destination_address, destination_latitude, destination_longitude,
    package_description, special_instructions, distance_km, delivery_fee, status
  ) VALUES (
    public.generate_tracking_code(), 'marketplace', st.owner_id, st.name, COALESCE(st.phone, ''),
    auth.uid(), trim(p_shipping_name), trim(p_shipping_phone),
    COALESCE(st.address, st.name || ', ' || st.city), st.latitude, st.longitude,
    trim(p_shipping_address), p_shipping_lat, p_shipping_lng,
    'Commande ' || st.name || ' (' || v_count || ' article' || CASE WHEN v_count > 1 THEN 's' ELSE '' END || ')',
    NULLIF(trim(p_notes), ''), v_dist, v_fee, 'pending'
  ) RETURNING * INTO v_delivery;

  INSERT INTO public.orders (
    customer_id, store_id, delivery_id, status, subtotal, delivery_fee, total,
    shipping_name, shipping_phone, shipping_address, shipping_latitude, shipping_longitude, notes,
    payment_method, payment_status
  ) VALUES (
    auth.uid(), p_store_id, v_delivery.id, 'pending', v_subtotal, v_fee, v_subtotal + v_fee,
    trim(p_shipping_name), trim(p_shipping_phone), trim(p_shipping_address),
    p_shipping_lat, p_shipping_lng, NULLIF(trim(p_notes), ''),
    p_payment_method, 'unpaid'
  ) RETURNING * INTO v_order;

  INSERT INTO public.order_items (order_id, product_id, product_name, product_price, quantity, total_price)
  SELECT v_order.id, p.id, p.name, p.price, x.quantity, p.price * x.quantity
  FROM jsonb_to_recordset(v_items) AS x(product_id UUID, quantity INT)
  JOIN public.products p ON p.id = x.product_id;

  UPDATE public.deliveries SET order_id = v_order.id WHERE id = v_delivery.id;

  PERFORM public.notify_user(st.owner_id, 'Nouvelle commande',
    'Commande de ' || v_order.total::int || ' FCFA de ' || trim(p_shipping_name) ||
    CASE WHEN p_payment_method = 'mobile_money' THEN ' (paiement Mobile Money en attente)' ELSE ' (paiement à la livraison)' END,
    'order', '/seller/orders');

  RETURN to_jsonb(v_order) || jsonb_build_object('tracking_code', v_delivery.tracking_code);
END;
$$;

CREATE OR REPLACE FUNCTION public.set_order_status(p_order_id UUID, p_status order_status)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  o public.orders%ROWTYPE;
  st public.stores%ROWTYPE;
  v_admin BOOLEAN := public.is_admin();
  v_is_owner BOOLEAN;
  v_allowed BOOLEAN := false;
  d public.deliveries%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Connexion requise'; END IF;
  SELECT * INTO o FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Commande introuvable'; END IF;
  SELECT * INTO st FROM public.stores WHERE id = o.store_id;
  v_is_owner := st.owner_id = auth.uid();
  IF o.status = p_status THEN RETURN to_jsonb(o); END IF;

  IF v_admin THEN
    v_allowed := true;
  ELSIF v_is_owner THEN
    v_allowed := (o.status, p_status) IN (
      ('pending', 'confirmed'), ('pending', 'cancelled'),
      ('confirmed', 'preparing'), ('confirmed', 'cancelled'),
      ('preparing', 'ready'), ('preparing', 'cancelled')
    );
    IF v_allowed AND p_status = 'confirmed' AND o.payment_method = 'mobile_money' AND o.payment_status <> 'paid' THEN
      RAISE EXCEPTION 'Le paiement Mobile Money n''est pas encore confirmé';
    END IF;
  ELSIF o.customer_id = auth.uid() THEN
    v_allowed := p_status = 'cancelled' AND o.status = 'pending';
  END IF;

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'Changement de statut non autorisé (% vers %)', o.status, p_status;
  END IF;

  UPDATE public.orders SET status = p_status, updated_at = NOW(),
         payment_status = CASE WHEN p_status = 'cancelled' AND payment_status = 'paid' THEN 'refunded' ELSE payment_status END
   WHERE id = o.id RETURNING * INTO o;

  IF o.delivery_id IS NOT NULL THEN
    SELECT * INTO d FROM public.deliveries WHERE id = o.delivery_id FOR UPDATE;
    IF p_status = 'ready' AND d.status = 'pending' THEN
      UPDATE public.deliveries SET status = 'searching_driver', updated_at = NOW() WHERE id = d.id;
      PERFORM public.notify_available_drivers(d.id);
    ELSIF p_status = 'cancelled' AND d.status IN ('pending', 'searching_driver', 'driver_assigned', 'driver_arriving') THEN
      UPDATE public.deliveries SET status = 'cancelled', updated_at = NOW() WHERE id = d.id;
      IF d.driver_id IS NOT NULL THEN
        PERFORM public.refresh_driver_status(d.driver_id);
        PERFORM public.notify_user(d.driver_id, 'Course annulée',
          'La commande liée à ' || d.tracking_code || ' a été annulée.', 'delivery', '/driver/deliveries');
      END IF;
    END IF;
  END IF;

  PERFORM public.notify_user(o.customer_id, 'Commande ' || st.name,
    CASE p_status
      WHEN 'confirmed' THEN 'Votre commande est confirmée par le vendeur.'
      WHEN 'preparing' THEN 'Votre commande est en préparation.'
      WHEN 'ready' THEN 'Votre commande est prête, un livreur va la récupérer.'
      WHEN 'cancelled' THEN 'Votre commande a été annulée.'
      ELSE 'Statut mis à jour : ' || p_status::text END,
    'order', '/my-orders');
  IF NOT v_is_owner AND p_status = 'cancelled' THEN
    PERFORM public.notify_user(st.owner_id, 'Commande annulée', 'Une commande a été annulée.', 'order', '/seller/orders');
  END IF;

  RETURN to_jsonb(o);
END;
$$;

-- ---------------------------------------------------------------------------
-- 8. Administration
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_assign_driver(p_delivery_id UUID, p_driver_id UUID)
RETURNS public.deliveries LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE d public.deliveries%ROWTYPE; v_old UUID;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Réservé à l''administration'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_driver_id AND role = 'driver' AND is_driver_approved) THEN
    RAISE EXCEPTION 'Ce livreur n''est pas validé';
  END IF;
  SELECT * INTO d FROM public.deliveries WHERE id = p_delivery_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Livraison introuvable'; END IF;
  IF d.status NOT IN ('pending', 'searching_driver', 'driver_assigned', 'driver_arriving') THEN
    RAISE EXCEPTION 'Cette livraison ne peut plus être réassignée';
  END IF;
  v_old := d.driver_id;
  UPDATE public.deliveries SET driver_id = p_driver_id, status = 'driver_assigned', assigned_at = NOW(), updated_at = NOW()
   WHERE id = d.id RETURNING * INTO d;
  UPDATE public.profiles SET driver_status = 'busy', updated_at = NOW() WHERE id = p_driver_id;
  IF v_old IS NOT NULL AND v_old <> p_driver_id THEN PERFORM public.refresh_driver_status(v_old); END IF;
  PERFORM public.notify_user(p_driver_id, 'Course assignée',
    'L''administration vous a assigné la course ' || d.tracking_code || '.', 'delivery', '/driver/deliveries');
  PERFORM public.notify_user(d.sender_id, 'Livreur assigné',
    'Un livreur a été assigné à ' || d.tracking_code || '.', 'delivery', '/delivery/' || d.tracking_code);
  RETURN d;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_driver_approval(p_user_id UUID, p_approved BOOLEAN)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Réservé à l''administration'; END IF;
  UPDATE public.profiles
     SET is_driver_approved = p_approved,
         driver_status = CASE WHEN p_approved THEN driver_status ELSE 'offline' END,
         updated_at = NOW()
   WHERE id = p_user_id AND role = 'driver';
  IF NOT FOUND THEN RAISE EXCEPTION 'Livreur introuvable'; END IF;
  PERFORM public.notify_user(p_user_id,
    CASE WHEN p_approved THEN 'Compte livreur validé' ELSE 'Compte livreur suspendu' END,
    CASE WHEN p_approved THEN 'Vous pouvez maintenant vous mettre en ligne et prendre des courses.'
         ELSE 'Votre compte livreur est suspendu. Contactez le support.' END,
    'system', '/driver/dashboard');
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_store_status(p_store_id UUID, p_status TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE st public.stores%ROWTYPE;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Réservé à l''administration'; END IF;
  IF p_status NOT IN ('active', 'suspended', 'pending') THEN RAISE EXCEPTION 'Statut invalide'; END IF;
  UPDATE public.stores SET status = p_status, updated_at = NOW() WHERE id = p_store_id RETURNING * INTO st;
  IF NOT FOUND THEN RAISE EXCEPTION 'Boutique introuvable'; END IF;
  PERFORM public.notify_user(st.owner_id,
    CASE p_status WHEN 'active' THEN 'Boutique validée' WHEN 'suspended' THEN 'Boutique suspendue' ELSE 'Boutique en attente' END,
    CASE p_status WHEN 'active' THEN st.name || ' est visible sur la marketplace.'
                  WHEN 'suspended' THEN st.name || ' n''est plus visible. Contactez le support.'
                  ELSE st.name || ' est en cours de vérification.' END,
    'system', '/seller/dashboard');
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_user_role(p_user_id UUID, p_role user_role)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_target public.profiles%ROWTYPE;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Réservé à l''administration'; END IF;
  SELECT * INTO v_target FROM public.profiles WHERE id = p_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Utilisateur introuvable'; END IF;
  IF p_user_id = auth.uid() THEN RAISE EXCEPTION 'Vous ne pouvez pas modifier votre propre rôle'; END IF;
  -- Seul un superadmin peut créer ou retirer un administrateur
  IF (p_role IN ('admin', 'superadmin') OR v_target.role IN ('admin', 'superadmin'))
     AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'superadmin') THEN
    RAISE EXCEPTION 'Seul un superadmin peut gérer les administrateurs';
  END IF;
  UPDATE public.profiles
     SET role = p_role,
         is_driver_approved = CASE WHEN p_role = 'driver' THEN is_driver_approved ELSE false END,
         driver_status = CASE WHEN p_role = 'driver' THEN driver_status ELSE 'offline' END,
         updated_at = NOW()
   WHERE id = p_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_stats()
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_series JSONB;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Réservé à l''administration'; END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
           'day', to_char(g.day, 'YYYY-MM-DD'),
           'orders', (SELECT count(*) FROM public.orders o WHERE o.created_at::date = g.day),
           'deliveries', (SELECT count(*) FROM public.deliveries d WHERE d.created_at::date = g.day),
           'revenue', (SELECT COALESCE(sum(d.platform_fee), 0) FROM public.deliveries d
                       WHERE d.delivered_at::date = g.day)
         ) ORDER BY g.day), '[]'::jsonb)
    INTO v_series
  FROM generate_series((CURRENT_DATE - 13), CURRENT_DATE, interval '1 day') AS g(day);

  RETURN jsonb_build_object(
    'users', (SELECT count(*) FROM public.profiles),
    'customers', (SELECT count(*) FROM public.profiles WHERE role = 'customer'),
    'sellers', (SELECT count(*) FROM public.profiles WHERE role = 'seller'),
    'drivers', (SELECT count(*) FROM public.profiles WHERE role = 'driver'),
    'drivers_pending', (SELECT count(*) FROM public.profiles WHERE role = 'driver' AND NOT is_driver_approved),
    'drivers_online', (SELECT count(*) FROM public.profiles WHERE role = 'driver' AND driver_status = 'available'),
    'stores', (SELECT count(*) FROM public.stores),
    'stores_pending', (SELECT count(*) FROM public.stores WHERE status = 'pending'),
    'products', (SELECT count(*) FROM public.products),
    'orders', (SELECT count(*) FROM public.orders),
    'orders_open', (SELECT count(*) FROM public.orders WHERE status NOT IN ('delivered', 'cancelled')),
    'deliveries', (SELECT count(*) FROM public.deliveries),
    'deliveries_waiting', (SELECT count(*) FROM public.deliveries WHERE status IN ('pending', 'searching_driver')),
    'deliveries_active', (SELECT count(*) FROM public.deliveries WHERE status IN ('driver_assigned', 'driver_arriving', 'picked_up', 'in_transit')),
    'deliveries_done', (SELECT count(*) FROM public.deliveries WHERE status = 'delivered'),
    'sales_volume', (SELECT COALESCE(sum(subtotal), 0) FROM public.orders WHERE status = 'delivered'),
    'delivery_volume', (SELECT COALESCE(sum(delivery_fee), 0) FROM public.deliveries WHERE status = 'delivered'),
    'platform_revenue', (SELECT COALESCE(sum(platform_fee), 0) FROM public.deliveries WHERE status = 'delivered'),
    'series', v_series
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- 9. Droits d'exécution
--    Par défaut Supabase autorise anon/authenticated à appeler toute fonction.
--    On retire tout, puis on rouvre uniquement ce qui doit l'être.
-- ---------------------------------------------------------------------------
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prokind = 'f'
      AND NOT EXISTS (SELECT 1 FROM pg_depend dep WHERE dep.objid = p.oid AND dep.deptype = 'e')
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', r.sig);
  END LOOP;
END $$;

-- Utilisées par les politiques RLS (évaluées avec les droits de l'appelant)
GRANT EXECUTE ON FUNCTION
  public.is_admin(), public.is_driver(), public.is_approved_driver(), public.is_seller(),
  public.is_delivery_participant(UUID), public.driver_owns_delivery(UUID), public.is_my_driver(UUID)
TO anon, authenticated;

-- Publiques (le code de suivi fait office de secret)
GRANT EXECUTE ON FUNCTION
  public.quote_delivery(DOUBLE PRECISION, DOUBLE PRECISION, DOUBLE PRECISION, DOUBLE PRECISION),
  public.track_delivery(TEXT),
  public.claim_delivery_by_recipient(TEXT, TEXT, TEXT, TEXT, DOUBLE PRECISION, DOUBLE PRECISION, TEXT)
TO anon, authenticated;

-- Utilisateurs connectés
GRANT EXECUTE ON FUNCTION
  public.create_direct_delivery(TEXT, TEXT, TEXT, DOUBLE PRECISION, DOUBLE PRECISION, TEXT, TEXT, TEXT, TEXT, DOUBLE PRECISION, DOUBLE PRECISION, TEXT, TEXT),
  public.claim_delivery_by_driver(UUID, UUID),
  public.update_delivery_status(UUID, delivery_status),
  public.release_delivery(UUID),
  public.create_order(UUID, TEXT, TEXT, TEXT, DOUBLE PRECISION, DOUBLE PRECISION, TEXT, JSONB, TEXT),
  public.set_order_status(UUID, order_status),
  public.admin_assign_driver(UUID, UUID),
  public.admin_set_driver_approval(UUID, BOOLEAN),
  public.admin_set_store_status(UUID, TEXT),
  public.admin_set_user_role(UUID, user_role),
  public.admin_stats()
TO authenticated;

-- Les privilèges de table suivent la RLS ; on retire quand même ce qui n'a pas de sens
REVOKE INSERT, UPDATE, DELETE ON public.deliveries, public.orders, public.order_items,
                                 public.transactions FROM anon, authenticated;
REVOKE INSERT ON public.notifications FROM anon, authenticated;
REVOKE ALL ON public.profiles, public.stores, public.products, public.driver_locations,
              public.notifications, public.delivery_settings, public.deliveries,
              public.orders, public.order_items, public.transactions FROM anon;
GRANT SELECT ON public.stores, public.products, public.categories, public.delivery_settings TO anon;
