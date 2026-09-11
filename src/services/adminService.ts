import { supabase, isSupabaseConfigured } from './supabaseClient';
import { localDb } from './localDb';
import { Profile, Delivery, Order, Transaction, DeliverySettings, Store, DriverProfile } from '../types/database.types';

export const adminService = {
  // Pure actual statistics computed directly from records
  async getSystemStats(): Promise<{
    usersCount: number;
    driversCount: number;
    storesCount: number;
    productsCount: number;
    ordersCount: number;
    deliveriesCount: number;
    completedDeliveriesCount: number;
    totalVolumeAmount: number;
    totalRevenue: number;
    totalUsers: number;
    totalDeliveries: number;
    totalOrders: number;
  }> {
    if (isSupabaseConfigured()) {
      const [
        { count: usersCount },
        { count: driversCount },
        { count: storesCount },
        { count: productsCount },
        { count: ordersCount },
        { count: deliveriesCount },
        { data: completedDeliveries },
        { data: allOrders },
      ] = await Promise.all([
        supabase.from('profiles').select('*', { count: 'exact', head: true }),
        supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'driver'),
        supabase.from('stores').select('*', { count: 'exact', head: true }),
        supabase.from('products').select('*', { count: 'exact', head: true }),
        supabase.from('orders').select('*', { count: 'exact', head: true }),
        supabase.from('deliveries').select('*', { count: 'exact', head: true }),
        supabase.from('deliveries').select('delivery_fee').eq('status', 'delivered'),
        supabase.from('orders').select('total'),
      ]);

      const volumeFromDeliveries = (completedDeliveries || []).reduce(
        (sum, d) => sum + Number(d.delivery_fee || 0),
        0
      );
      const volumeFromOrders = (allOrders || []).reduce(
        (sum, o) => sum + Number(o.total || 0),
        0
      );
      const totalVolume = volumeFromDeliveries + volumeFromOrders;

      return {
        usersCount: usersCount || 0,
        driversCount: driversCount || 0,
        storesCount: storesCount || 0,
        productsCount: productsCount || 0,
        ordersCount: ordersCount || 0,
        deliveriesCount: deliveriesCount || 0,
        completedDeliveriesCount: (completedDeliveries || []).length,
        totalVolumeAmount: totalVolume,
        totalRevenue: totalVolume,
        totalUsers: usersCount || 0,
        totalDeliveries: deliveriesCount || 0,
        totalOrders: ordersCount || 0,
      };
    }

    const profiles = localDb.getProfiles();
    const stores = localDb.getStores();
    const products = localDb.getProducts();
    const orders = localDb.getOrders();
    const deliveries = localDb.getDeliveries();
    const completed = deliveries.filter((d) => d.status === 'delivered');

    const totalOrders = orders.reduce((sum, o) => sum + Number(o.total || 0), 0);
    const totalDeliveries = completed.reduce((sum, d) => sum + Number(d.delivery_fee || 0), 0);
    const totalRevenue = totalOrders + totalDeliveries;

    return {
      usersCount: profiles.length,
      driversCount: profiles.filter((p) => p.role === 'driver').length,
      storesCount: stores.length,
      productsCount: products.length,
      ordersCount: orders.length,
      deliveriesCount: deliveries.length,
      completedDeliveriesCount: completed.length,
      totalVolumeAmount: totalRevenue,
      totalRevenue,
      totalUsers: profiles.length,
      totalDeliveries: deliveries.length,
      totalOrders: orders.length,
    };
  },

  async getStats() {
    return this.getSystemStats();
  },

  async getAllProfiles(): Promise<Profile[]> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw new Error(error.message);
      return data || [];
    }
    return localDb.getProfiles();
  },

  async getAllDrivers(): Promise<DriverProfile[]> {
    const profiles = await this.getAllProfiles();
    return profiles
      .filter((p) => p.role === 'driver')
      .map((p) => ({
        ...p,
        user_id: p.id,
        is_verified: p.is_driver_approved,
        is_available: p.driver_status === 'available',
        profile: p,
      }));
  },

  async getAllStores(): Promise<Store[]> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('stores')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw new Error(error.message);
      return data || [];
    }
    return localDb.getStores();
  },

  async getAllDeliveries(): Promise<Delivery[]> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('deliveries')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw new Error(error.message);
      return data || [];
    }
    return localDb.getDeliveries();
  },

  async getPricingSettings(): Promise<{
    base_fee: number;
    per_km_fee: number;
    platform_fee_percent: number;
  }> {
    if (isSupabaseConfigured()) {
      const { data } = await supabase
        .from('delivery_settings')
        .select('*')
        .limit(1)
        .maybeSingle();

      if (data) {
        return {
          base_fee: data.base_fee,
          per_km_fee: data.price_per_km,
          platform_fee_percent: 15,
        };
      }
    }

    const s = localDb.getDeliverySettings();
    return {
      base_fee: s.base_fee,
      per_km_fee: s.price_per_km,
      platform_fee_percent: 15,
    };
  },

  async updatePricingSettings(settings: {
    base_fee: number;
    per_km_fee: number;
    platform_fee_percent: number;
  }): Promise<void> {
    if (isSupabaseConfigured()) {
      await supabase
        .from('delivery_settings')
        .update({
          base_fee: settings.base_fee,
          price_per_km: settings.per_km_fee,
          min_fee: settings.base_fee,
          updated_at: new Date().toISOString(),
        })
        .neq('id', '00000000-0000-0000-0000-000000000000');
      return;
    }

    const current = localDb.getDeliverySettings();
    localDb.saveDeliverySettings({
      ...current,
      base_fee: settings.base_fee,
      price_per_km: settings.per_km_fee,
      min_fee: settings.base_fee,
      updated_at: new Date().toISOString(),
    });
  },

  async toggleDriverApproval(driverId: string, approved: boolean): Promise<void> {
    if (isSupabaseConfigured()) {
      const { error } = await supabase
        .from('profiles')
        .update({ is_driver_approved: approved, updated_at: new Date().toISOString() })
        .eq('id', driverId);

      if (error) throw new Error(error.message);
      return;
    }

    const p = localDb.getProfiles().find((item) => item.id === driverId);
    if (p) {
      localDb.saveProfile({ ...p, is_driver_approved: approved });
    }
  },

  async setDriverVerification(driverId: string, isVerified: boolean): Promise<void> {
    return this.toggleDriverApproval(driverId, isVerified);
  },

  async toggleStoreStatus(storeId: string, isActive: boolean): Promise<void> {
    const status = isActive ? 'active' : 'suspended';
    if (isSupabaseConfigured()) {
      const { error } = await supabase
        .from('stores')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', storeId);

      if (error) throw new Error(error.message);
      return;
    }

    const s = localDb.getStores().find((item) => item.id === storeId);
    if (s) {
      localDb.saveStore({ ...s, status, updated_at: new Date().toISOString() });
    }
  },

  async getAllTransactions(): Promise<Transaction[]> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('transactions')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw new Error(error.message);
      return data || [];
    }
    return localDb.getTransactions();
  },

  async getTransactions(): Promise<Transaction[]> {
    return this.getAllTransactions();
  },
};
