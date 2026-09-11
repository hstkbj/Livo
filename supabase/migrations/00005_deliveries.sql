-- Migration 00005: Deliveries (for both direct A -> B deliveries and marketplace orders)
CREATE TABLE IF NOT EXISTS public.deliveries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tracking_code TEXT UNIQUE NOT NULL,
    type TEXT DEFAULT 'direct' CHECK (type IN ('direct', 'marketplace')),
    
    -- Sender info
    sender_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    sender_name TEXT NOT NULL,
    sender_phone TEXT NOT NULL,
    
    -- Recipient info (can be claimed/completed by recipient B with tracking code)
    recipient_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    recipient_name TEXT,
    recipient_phone TEXT,
    
    -- Pickup location
    pickup_address TEXT NOT NULL,
    pickup_latitude DOUBLE PRECISION,
    pickup_longitude DOUBLE PRECISION,
    
    -- Destination location (can be filled by recipient B)
    destination_address TEXT,
    destination_latitude DOUBLE PRECISION,
    destination_longitude DOUBLE PRECISION,
    
    -- Package details
    package_description TEXT,
    package_weight TEXT,
    special_instructions TEXT,
    
    -- Driver and pricing
    driver_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    distance_km NUMERIC(6, 2) DEFAULT 0,
    delivery_fee NUMERIC(10, 2) DEFAULT 0 NOT NULL,
    currency TEXT DEFAULT 'FCFA' NOT NULL,
    
    -- Order link (if marketplace)
    order_id UUID,
    
    status delivery_status DEFAULT 'pending' NOT NULL,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_deliveries_tracking ON public.deliveries(tracking_code);
CREATE INDEX IF NOT EXISTS idx_deliveries_sender ON public.deliveries(sender_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_recipient ON public.deliveries(recipient_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_driver ON public.deliveries(driver_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_status ON public.deliveries(status);
