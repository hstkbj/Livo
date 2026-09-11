-- Migration 00001: Initial extensions and enum types
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- User roles
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('customer', 'seller', 'driver', 'admin', 'superadmin');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Order status
DO $$ BEGIN
    CREATE TYPE order_status AS ENUM (
        'pending',
        'confirmed',
        'preparing',
        'ready',
        'picked_up',
        'delivered',
        'cancelled'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Delivery status
DO $$ BEGIN
    CREATE TYPE delivery_status AS ENUM (
        'pending',
        'searching_driver',
        'driver_assigned',
        'driver_arriving',
        'picked_up',
        'in_transit',
        'delivered',
        'cancelled',
        'failed'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Transaction status
DO $$ BEGIN
    CREATE TYPE transaction_status AS ENUM (
        'pending',
        'successful',
        'failed',
        'cancelled'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
