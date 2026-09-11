import { supabase, isSupabaseConfigured } from './supabaseClient';
import { localDb } from './localDb';
import { DriverLocation, Delivery, DriverProfile } from '../types/database.types';

export const driverService = {
  // Get driver profile details
  async getDriverProfile(driverId: string): Promise<DriverProfile | null> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', driverId)
        .maybeSingle();

      if (error) throw new Error(error.message);
      if (!data) return null;
      return {
        ...data,
        is_available: data.driver_status === 'available',
        is_verified: data.is_driver_approved,
      };
    }

    const p = localDb.getProfiles().find((item) => item.id === driverId);
    if (!p) return null;
    return {
      ...p,
      is_available: p.driver_status === 'available',
      is_verified: p.is_driver_approved,
    };
  },

  // Toggle availability boolean
  async setAvailability(driverId: string, isAvailable: boolean): Promise<void> {
    return this.updateAvailability(driverId, isAvailable ? 'available' : 'offline');
  },

  // Update driver status: 'available' | 'busy' | 'offline'
  async updateAvailability(driverId: string, status: 'available' | 'busy' | 'offline'): Promise<void> {
    if (isSupabaseConfigured()) {
      const { error } = await supabase
        .from('profiles')
        .update({ driver_status: status, updated_at: new Date().toISOString() })
        .eq('id', driverId);

      if (error) throw new Error(error.message);
      return;
    }

    const p = localDb.getProfiles().find((item) => item.id === driverId);
    if (p) {
      localDb.saveProfile({ ...p, driver_status: status });
    }
  },

  // Get available unassigned deliveries for drivers to claim
  async getAvailableDeliveries(): Promise<Delivery[]> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('deliveries')
        .select('*')
        .in('status', ['pending', 'searching_driver'])
        .is('driver_id', null)
        .order('created_at', { ascending: false });

      if (error) throw new Error(error.message);
      return data || [];
    }

    return localDb
      .getDeliveries()
      .filter((d) => (d.status === 'pending' || d.status === 'searching_driver') && !d.driver_id);
  },

  // Get deliveries assigned to this driver
  async getDriverDeliveries(driverId: string): Promise<Delivery[]> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('deliveries')
        .select('*')
        .eq('driver_id', driverId)
        .order('created_at', { ascending: false });

      if (error) throw new Error(error.message);
      return data || [];
    }

    return localDb
      .getDeliveries()
      .filter((d) => d.driver_id === driverId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },

  // Claim a delivery atomically
  async claimDelivery(deliveryId: string, driverId: string): Promise<Delivery> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase.rpc('claim_delivery_by_driver', {
        p_delivery_id: deliveryId,
        p_driver_id: driverId,
      });

      if (error) throw new Error(error.message);
      return data;
    }

    const d = localDb.getDeliveries().find((item) => item.id === deliveryId);
    if (!d) throw new Error('Livraison introuvable');
    if (d.driver_id) throw new Error('Cette livraison a déjà été attribuée à un autre coursier');

    const updated: Delivery = {
      ...d,
      driver_id: driverId,
      status: 'driver_assigned',
      updated_at: new Date().toISOString(),
    };

    return localDb.saveDelivery(updated);
  },

  // Broadcast driver GPS coordinates
  async updateLocation(driverId: string, deliveryId: string | null, lat: number, lng: number, heading = 0): Promise<void> {
    const loc: DriverLocation = {
      driver_id: driverId,
      delivery_id: deliveryId,
      latitude: lat,
      longitude: lng,
      heading,
      speed: 25,
      is_active: true,
      updated_at: new Date().toISOString(),
    };

    if (isSupabaseConfigured()) {
      await supabase
        .from('driver_locations')
        .upsert(loc);
      return;
    }

    localDb.saveDriverLocation(loc);
  },

  // Alias for updating driver location
  async updateDriverLocation(params: {
    driverId: string;
    deliveryId?: string | null;
    latitude: number;
    longitude: number;
    speed?: number;
    heading?: number;
  }): Promise<void> {
    return this.updateLocation(
      params.driverId,
      params.deliveryId || null,
      params.latitude,
      params.longitude,
      params.heading || 0
    );
  },

  // Get current location for a delivery's driver
  async getDriverLocationForDelivery(deliveryId: string): Promise<DriverLocation | null> {
    if (isSupabaseConfigured()) {
      const { data } = await supabase
        .from('driver_locations')
        .select('*')
        .eq('delivery_id', deliveryId)
        .maybeSingle();

      return data || null;
    }

    return (
      localDb
        .getDriverLocations()
        .find((l) => l.delivery_id === deliveryId && l.is_active) || null
    );
  },

  // Calculate real driver earnings from delivered orders only
  async getDriverEarnings(driverId: string): Promise<{
    totalEarnings: number;
    deliveredCount: number;
    deliveries: Delivery[];
  }> {
    const deliveries = (await this.getDriverDeliveries(driverId)).filter((d) => d.status === 'delivered');

    // Driver receives 80% of delivery fee (20% platform commission)
    const totalEarnings = deliveries.reduce(
      (sum, d) => sum + Math.round(Number(d.delivery_fee) * 0.8),
      0
    );

    return {
      totalEarnings,
      deliveredCount: deliveries.length,
      deliveries,
    };
  },
};
