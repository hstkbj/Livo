-- Migration 00009: Delivery settings & Transactions (FedaPay ready)
CREATE TABLE IF NOT EXISTS public.delivery_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    base_fee NUMERIC(10, 2) DEFAULT 500 NOT NULL,
    price_per_km NUMERIC(10, 2) DEFAULT 150 NOT NULL,
    min_fee NUMERIC(10, 2) DEFAULT 500 NOT NULL,
    currency TEXT DEFAULT 'FCFA' NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Insert default single settings record
INSERT INTO public.delivery_settings (base_fee, price_per_km, min_fee, currency)
VALUES (500, 150, 500, 'FCFA')
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS public.transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
    delivery_id UUID REFERENCES public.deliveries(id) ON DELETE SET NULL,
    provider TEXT DEFAULT 'fedapay' NOT NULL,
    provider_transaction_id TEXT,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
    currency TEXT DEFAULT 'FCFA' NOT NULL,
    status transaction_status DEFAULT 'pending' NOT NULL,
    payment_method TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_transactions_user ON public.transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_order ON public.transactions(order_id);
CREATE INDEX IF NOT EXISTS idx_transactions_delivery ON public.transactions(delivery_id);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON public.transactions(status);
