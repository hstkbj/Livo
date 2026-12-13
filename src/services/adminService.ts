import { supabase, isSupabaseConfigured } from './supabaseClient';
import { localDb } from './localDb';
import { deliveryService, pushLocalNotification, refreshLocalDriverStatus } from './deliveryService';
import { orderService } from './orderService';
import { ACTIVE_DELIVERY_STATUSES, WAITING_DELIVERY_STATUSES } from '../lib/workflow';
import type {
  Delivery,
  DeliverySettings,
  Order,
  Profile,
  Store,
  Transaction,
  UserRole,
} from '../types/database.types';

export interface AdminStats {
  users: number;
  customers: number;
  sellers: number;
  drivers: number;
  drivers_pending: number;
  drivers_online: number;
  stores: number;
  stores_pending: number;
  products: number;
  orders: number;
  orders_open: number;
  deliveries: number;
  deliveries_waiting: number;
  deliveries_active: number;
  deliveries_done: number;
  sales_volume: number;
  delivery_volume: number;
  platform_revenue: number;
  series: { day: string; orders: number; deliveries: number; revenue: number }[];
}

export type AdminStore = Store & { owner?: Pick<Profile, 'full_name' | 'email' | 'phone'> | null };

function fail(error: { message: string }): never {
  throw new Error(error.message);
}

function requireLocalAdmin() {
  const me = localDb.getCurrentUser();
  if (!me || !(me.role === 'admin' || me.role === 'superadmin')) throw new Error("Réservé à l'administration");
  return me;
}

export const adminService = {
  async getStats(): Promise<AdminStats> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase.rpc('admin_stats');
      if (error) fail(error);
      return data as AdminStats;
    }

    const profiles = localDb.getProfiles();
    const deliveries = localDb.getDeliveries();
    const orders = localDb.getOrders();
    const done = deliveries.filter((d) => d.status === 'delivered');

    const series = Array.from({ length: 14 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (13 - i));
      const day = date.toISOString().slice(0, 10);
      return {
        day,
        orders: orders.filter((o) => o.created_at.slice(0, 10) === day).length,
        deliveries: deliveries.filter((d) => d.created_at.slice(0, 10) === day).length,
        revenue: done.filter((d) => d.delivered_at?.slice(0, 10) === day).reduce((s, d) => s + Number(d.platform_fee), 0),
      };
    });

    return {
      users: profiles.length,
      customers: profiles.filter((p) => p.role === 'customer').length,
      sellers: profiles.filter((p) => p.role === 'seller').length,
      drivers: profiles.filter((p) => p.role === 'driver').length,
      drivers_pending: profiles.filter((p) => p.role === 'driver' && !p.is_driver_approved).length,
      drivers_online: profiles.filter((p) => p.role === 'driver' && p.driver_status === 'available').length,
      stores: localDb.getStores().length,
      stores_pending: localDb.getStores().filter((s) => s.status === 'pending').length,
      products: localDb.getProducts().length,
      orders: orders.length,
      orders_open: orders.filter((o) => !['delivered', 'cancelled'].includes(o.status)).length,
      deliveries: deliveries.length,
      deliveries_waiting: deliveries.filter((d) => WAITING_DELIVERY_STATUSES.includes(d.status)).length,
      deliveries_active: deliveries.filter((d) => ACTIVE_DELIVERY_STATUSES.includes(d.status)).length,
      deliveries_done: done.length,
      sales_volume: orders.filter((o) => o.status === 'delivered').reduce((s, o) => s + Number(o.subtotal), 0),
      delivery_volume: done.reduce((s, d) => s + Number(d.delivery_fee), 0),
      platform_revenue: done.reduce((s, d) => s + Number(d.platform_fee), 0),
      series,
    };
  },

  // --- Utilisateurs ---------------------------------------------------------
  async getAllProfiles(): Promise<Profile[]> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
      if (error) fail(error);
      return data || [];
    }
    return [...localDb.getProfiles()].sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  async setUserRole(userId: string, role: UserRole): Promise<void> {
    if (isSupabaseConfigured()) {
      const { error } = await supabase.rpc('admin_set_user_role', { p_user_id: userId, p_role: role });
      if (error) fail(error);
      return;
    }
    const me = requireLocalAdmin();
    const target = localDb.getProfiles().find((p) => p.id === userId);
    if (!target) throw new Error('Utilisateur introuvable');
    if (target.id === me.id) throw new Error('Vous ne pouvez pas modifier votre propre rôle');
    if ((role === 'admin' || role === 'superadmin' || target.role === 'admin' || target.role === 'superadmin') && me.role !== 'superadmin') {
      throw new Error('Seul un superadmin peut gérer les administrateurs');
    }
    localDb.saveProfile({
      ...target,
      role,
      is_driver_approved: role === 'driver' ? target.is_driver_approved : false,
      driver_status: role === 'driver' ? target.driver_status : 'offline',
    });
  },

  // --- Livreurs -------------------------------------------------------------
  async getAllDrivers(): Promise<Profile[]> {
    const profiles = await adminService.getAllProfiles();
    return profiles.filter((p) => p.role === 'driver');
  },

  async setDriverApproval(driverId: string, approved: boolean): Promise<void> {
    if (isSupabaseConfigured()) {
      const { error } = await supabase.rpc('admin_set_driver_approval', { p_user_id: driverId, p_approved: approved });
      if (error) fail(error);
      return;
    }
    requireLocalAdmin();
    const p = localDb.getProfiles().find((x) => x.id === driverId && x.role === 'driver');
    if (!p) throw new Error('Livreur introuvable');
    localDb.saveProfile({ ...p, is_driver_approved: approved, driver_status: approved ? p.driver_status : 'offline' });
    pushLocalNotification(
      driverId,
      approved ? 'Compte livreur validé' : 'Compte livreur suspendu',
      approved ? 'Vous pouvez maintenant vous mettre en ligne et prendre des courses.' : 'Votre compte livreur est suspendu. Contactez le support.',
      'system',
      '/driver/dashboard'
    );
    if (!approved) refreshLocalDriverStatus(driverId);
  },

  // --- Boutiques ------------------------------------------------------------
  async getAllStores(): Promise<AdminStore[]> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('stores')
        .select('*, owner:profiles!stores_owner_id_fkey(full_name, email, phone)')
        .order('created_at', { ascending: false });
      if (error) fail(error);
      return (data as unknown as AdminStore[]) || [];
    }
    const profiles = localDb.getProfiles();
    return [...localDb.getStores()]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((s) => ({ ...s, owner: profiles.find((p) => p.id === s.owner_id) ?? null }));
  },

  async setStoreStatus(storeId: string, status: Store['status']): Promise<void> {
    if (isSupabaseConfigured()) {
      const { error } = await supabase.rpc('admin_set_store_status', { p_store_id: storeId, p_status: status });
      if (error) fail(error);
      return;
    }
    requireLocalAdmin();
    const s = localDb.getStores().find((x) => x.id === storeId);
    if (!s) throw new Error('Boutique introuvable');
    localDb.saveStore({ ...s, status });
    pushLocalNotification(
      s.owner_id,
      status === 'active' ? 'Boutique validée' : status === 'suspended' ? 'Boutique suspendue' : 'Boutique en attente',
      status === 'active' ? `${s.name} est visible sur la marketplace.` : `${s.name} n'est plus visible. Contactez le support.`,
      'system',
      '/seller/dashboard'
    );
  },

  // --- Livraisons et commandes ----------------------------------------------
  getAllDeliveries(): Promise<Delivery[]> {
    return deliveryService.getAllDeliveries();
  },
  getAllOrders(): Promise<Order[]> {
    return orderService.getAllOrders();
  },
  assignDriver(deliveryId: string, driverId: string) {
    return deliveryService.assignDriver(deliveryId, driverId);
  },
  setDeliveryStatus(deliveryId: string, status: Delivery['status']) {
    return deliveryService.updateDeliveryStatus(deliveryId, status);
  },

  // --- Tarification ---------------------------------------------------------
  getPricingSettings(): Promise<DeliverySettings> {
    return deliveryService.getDeliverySettings();
  },
  updatePricingSettings(settings: Pick<DeliverySettings, 'base_fee' | 'price_per_km' | 'min_fee' | 'platform_fee_percent'>) {
    if (!isSupabaseConfigured()) requireLocalAdmin();
    return deliveryService.updateDeliverySettings(settings);
  },

  // --- Paiements ------------------------------------------------------------
  async getAllTransactions(): Promise<Transaction[]> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase.from('transactions').select('*').order('created_at', { ascending: false });
      if (error) fail(error);
      return data || [];
    }
    return localDb.getTransactions();
  },
};
