-- Seed data: Technical reference data only (Categories & Default Settings)
-- STRICTLY NO FAKE USERS, NO FAKE STORES, NO FAKE PRODUCTS, NO FAKE ORDERS

-- Technical standard categories for local marketplace
INSERT INTO public.categories (name, slug, icon)
VALUES 
  ('Alimentation & Épicerie', 'alimentation', 'Utensils'),
  ('Mode & Habillement', 'mode', 'Shirt'),
  ('Téléphonie & High-Tech', 'high-tech', 'Smartphone'),
  ('Santé & Beauté', 'sante-beaute', 'HeartPulse'),
  ('Maison & Déco', 'maison', 'Home'),
  ('Fournitures & Bureautique', 'fournitures', 'BookOpen')
ON CONFLICT (slug) DO NOTHING;

-- Default delivery pricing settings
INSERT INTO public.delivery_settings (base_fee, price_per_km, min_fee, currency)
VALUES (500, 150, 500, 'FCFA')
ON CONFLICT DO NOTHING;
