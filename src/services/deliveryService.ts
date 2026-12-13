import { supabase, isSupabaseConfigured } from './supabaseClient';
import { localDb } from './localDb';
import { Delivery, DeliverySettings, DeliveryStatus, NotificationItem } from '../types/database.types';
import {
  ACTIVE_DELIVERY_STATUSES,
  DEFAULT_PRICING,
  FINAL_DELIVERY_STATUSES,
  WAITING_DELIVERY_STATUSES,
  canTransitionDelivery,
  feeForDistance,
  pricingDistance,
  splitDeliveryFee,
  type Actor,
} from '../lib/workflow';

const TRACKING_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function generateTrackingCode(): string {
  const bytes = new Uint8Array(7);
  crypto.getRandomValues(bytes);
  return 'LIV-' + Array.from(bytes, (b) => TRACKING_ALPHABET[b % TRACKING_ALPHABET.length]).join('');
}

// Les fonctions SQL lèvent des messages métier déjà en français : on les remonte tels quels.
function fail(error: { message: string }): never {
  throw new Error(error.message);
}

const localId = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

export function pushLocalNotification(
  userId: string | null | undefined,
  title: string,
  message: string,
  type: NotificationItem['type'],
  link: string | null
) {
  if (!userId) return;
  localDb.saveNotification({
    id: localId('notif'),
    user_id: userId,
    title,
    message,
    type,
    link,
    is_read: false,
    created_at: new Date().toISOString(),
  });
}

export function notifyLocalDrivers(delivery: Delivery) {
  localDb
    .getProfiles()
    .filter((p) => p.role === 'driver' && p.is_driver_approved && p.driver_status === 'available')
    .forEach((p) =>
      pushLocalNotification(
        p.id,
        'Nouvelle course disponible',
        `Une course de ${Math.round(delivery.delivery_fee)} FCFA attend un livreur (${delivery.tracking_code}).`,
        'delivery',
        '/driver/dashboard'
      )
    );
}

export function refreshLocalDriverStatus(driverId: string | null | undefined) {
  if (!driverId) return;
  const p = localDb.getProfiles().find((x) => x.id === driverId);
  if (!p || p.driver_status === 'offline') return;
  const busy = localDb
    .getDeliveries()
    .some((d) => d.driver_id === driverId && ACTIVE_DELIVERY_STATUSES.includes(d.status));
  localDb.saveProfile({ ...p, driver_status: busy ? 'busy' : 'available' });
}

const STATUS_MESSAGES: Partial<Record<DeliveryStatus, string>> = {
  driver_arriving: 'Le livreur arrive au point de récupération',
  picked_up: 'Colis récupéré par le livreur',
  in_transit: 'Colis en route vers la destination',
  delivered: 'Colis livré avec succès',
  cancelled: 'Livraison annulée',
  failed: 'La livraison a échoué, le support va vous contacter',
};

export const deliveryService = {
  async getDeliverySettings(): Promise<DeliverySettings> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase.from('delivery_settings').select('*').limit(1).maybeSingle();
      if (!error && data) return data;
    }
    return { ...localDb.getSettings() };
  },

  async updateDeliverySettings(settings: Partial<DeliverySettings>): Promise<DeliverySettings> {
    const current = await deliveryService.getDeliverySettings();
    const updated: DeliverySettings = { ...current, ...settings, updated_at: new Date().toISOString() };

    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('delivery_settings')
        .update({
          base_fee: updated.base_fee,
          price_per_km: updated.price_per_km,
          min_fee: updated.min_fee,
          platform_fee_percent: updated.platform_fee_percent,
          fallback_distance_km: updated.fallback_distance_km,
          updated_at: updated.updated_at,
        })
        .eq('id', current.id)
        .select()
        .single();
      if (error) fail(error);
      return data;
    }

    localDb.saveSettings(updated);
    return updated;
  },

  /** Devis de livraison. Le serveur recalcule toujours le tarif à la création. */
  async quote(params: {
    pickupLat?: number | null;
    pickupLng?: number | null;
    destLat?: number | null;
    destLng?: number | null;
  }): Promise<{ distance_km: number; fee: number }> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase.rpc('quote_delivery', {
        p_pickup_lat: params.pickupLat ?? null,
        p_pickup_lng: params.pickupLng ?? null,
        p_dest_lat: params.destLat ?? null,
        p_dest_lng: params.destLng ?? null,
      });
      if (error) fail(error);
      return data;
    }
    const s = localDb.getSettings();
    const distance = pricingDistance(
      { lat: params.pickupLat, lng: params.pickupLng },
      { lat: params.destLat, lng: params.destLng },
      Number(s.fallback_distance_km ?? DEFAULT_PRICING.fallback_distance_km)
    );
    return { distance_km: distance, fee: feeForDistance(distance, s) };
  },

  // 1. L'expéditeur A crée un colis
  async createDirectDelivery(params: {
    senderId?: string | null;
    senderName: string;
    senderPhone: string;
    pickupAddress: string;
    pickupLatitude?: number | null;
    pickupLongitude?: number | null;
    packageDescription: string;
    packageWeight?: string;
    specialInstructions?: string;
    destinationAddress?: string;
    destinationLatitude?: number | null;
    destinationLongitude?: number | null;
    recipientName?: string;
    recipientPhone?: string;
  }): Promise<Delivery> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase.rpc('create_direct_delivery', {
        p_sender_name: params.senderName,
        p_sender_phone: params.senderPhone,
        p_pickup_address: params.pickupAddress,
        p_pickup_lat: params.pickupLatitude ?? null,
        p_pickup_lng: params.pickupLongitude ?? null,
        p_package_description: params.packageDescription,
        p_package_weight: params.packageWeight ?? null,
        p_special_instructions: params.specialInstructions ?? null,
        p_destination_address: params.destinationAddress ?? null,
        p_destination_lat: params.destinationLatitude ?? null,
        p_destination_lng: params.destinationLongitude ?? null,
        p_recipient_name: params.recipientName ?? null,
        p_recipient_phone: params.recipientPhone ?? null,
      });
      if (error) fail(error);
      return data;
    }

    const me = localDb.getCurrentUser();
    if (!me) throw new Error('Connexion requise');
    if (!params.senderName.trim() || !params.senderPhone.trim() || !params.pickupAddress.trim() || !params.packageDescription.trim()) {
      throw new Error("Renseignez l'expéditeur, l'adresse de départ et le contenu du colis");
    }

    const settings = localDb.getSettings();
    const hasDest = Boolean(params.destinationAddress?.trim());
    let distanceKm = 0;
    let fee = feeForDistance(0, settings);
    if (hasDest) {
      distanceKm = pricingDistance(
        { lat: params.pickupLatitude, lng: params.pickupLongitude },
        { lat: params.destinationLatitude, lng: params.destinationLongitude },
        Number(settings.fallback_distance_km)
      );
      fee = feeForDistance(distanceKm, settings);
    }

    const now = new Date().toISOString();
    const delivery: Delivery = {
      id: localId('del'),
      tracking_code: generateTrackingCode(),
      type: 'direct',
      sender_id: me.id,
      sender_name: params.senderName.trim(),
      sender_phone: params.senderPhone.trim(),
      recipient_id: null,
      recipient_name: params.recipientName?.trim() || null,
      recipient_phone: params.recipientPhone?.trim() || null,
      pickup_address: params.pickupAddress.trim(),
      pickup_latitude: params.pickupLatitude ?? null,
      pickup_longitude: params.pickupLongitude ?? null,
      destination_address: hasDest ? params.destinationAddress!.trim() : null,
      destination_latitude: hasDest ? params.destinationLatitude ?? null : null,
      destination_longitude: hasDest ? params.destinationLongitude ?? null : null,
      package_description: params.packageDescription.trim(),
      package_weight: params.packageWeight || null,
      special_instructions: params.specialInstructions || null,
      driver_id: null,
      distance_km: distanceKm,
      delivery_fee: fee,
      currency: settings.currency || 'FCFA',
      order_id: null,
      status: hasDest ? 'searching_driver' : 'pending',
      platform_fee: 0,
      driver_earning: 0,
      assigned_at: null,
      delivered_at: null,
      created_at: now,
      updated_at: now,
    };
    localDb.saveDelivery(delivery);
    if (hasDest) notifyLocalDrivers(delivery);
    return delivery;
  },

  // 2. Suivi public par code (le code fait office de secret)
  async getDeliveryByTrackingCode(trackingCode: string): Promise<Delivery | null> {
    const code = trackingCode.trim().toUpperCase();
    if (!code) return null;

    if (isSupabaseConfigured()) {
      const { data, error } = await supabase.rpc('track_delivery', { p_code: code });
      if (error) fail(error);
      return (data as Delivery | null) ?? null;
    }

    const delivery = localDb.getDeliveries().find((d) => d.tracking_code.toUpperCase() === code);
    if (!delivery) return null;
    const driver = delivery.driver_id ? localDb.getProfiles().find((p) => p.id === delivery.driver_id) : null;
    const loc = localDb.getDriverLocations().find((l) => l.delivery_id === delivery.id && l.is_active);
    return {
      ...delivery,
      driver: driver
        ? { full_name: driver.full_name, phone: driver.phone, vehicle_type: driver.vehicle_type }
        : null,
      driver_location: loc
        ? { latitude: loc.latitude, longitude: loc.longitude, heading: loc.heading, updated_at: loc.updated_at }
        : null,
    };
  },

  // 3. Le destinataire B renseigne son adresse avec le code
  async claimByRecipient(params: {
    trackingCode: string;
    recipientId?: string | null;
    recipientName: string;
    recipientPhone: string;
    destinationAddress: string;
    destinationLatitude?: number | null;
    destinationLongitude?: number | null;
    specialInstructions?: string;
  }): Promise<Delivery> {
    const code = params.trackingCode.trim().toUpperCase();

    if (isSupabaseConfigured()) {
      const { error } = await supabase.rpc('claim_delivery_by_recipient', {
        p_code: code,
        p_recipient_name: params.recipientName,
        p_recipient_phone: params.recipientPhone,
        p_destination_address: params.destinationAddress,
        p_destination_lat: params.destinationLatitude ?? null,
        p_destination_lng: params.destinationLongitude ?? null,
        p_special_instructions: params.specialInstructions ?? null,
      });
      if (error) fail(error);
      const tracked = await deliveryService.getDeliveryByTrackingCode(code);
      if (!tracked) throw new Error('Code de livraison invalide ou colis introuvable');
      return tracked;
    }

    const delivery = localDb.getDeliveries().find((d) => d.tracking_code.toUpperCase() === code);
    if (!delivery) throw new Error('Code de livraison invalide ou colis introuvable');
    if (delivery.type !== 'direct' || delivery.status !== 'pending' || delivery.destination_address) {
      throw new Error('Cette livraison a déjà une adresse de destination');
    }
    if (!params.recipientName.trim() || !params.recipientPhone.trim() || !params.destinationAddress.trim()) {
      throw new Error("Renseignez votre nom, votre téléphone et l'adresse de livraison");
    }

    const settings = localDb.getSettings();
    const distanceKm = pricingDistance(
      { lat: delivery.pickup_latitude, lng: delivery.pickup_longitude },
      { lat: params.destinationLatitude, lng: params.destinationLongitude },
      Number(settings.fallback_distance_km)
    );

    const updated = localDb.saveDelivery({
      ...delivery,
      recipient_id: localDb.getCurrentUser()?.id ?? delivery.recipient_id,
      recipient_name: params.recipientName.trim(),
      recipient_phone: params.recipientPhone.trim(),
      destination_address: params.destinationAddress.trim(),
      destination_latitude: params.destinationLatitude ?? null,
      destination_longitude: params.destinationLongitude ?? null,
      special_instructions: params.specialInstructions || delivery.special_instructions,
      distance_km: distanceKm,
      delivery_fee: feeForDistance(distanceKm, settings),
      status: 'searching_driver',
      updated_at: new Date().toISOString(),
    });
    pushLocalNotification(
      delivery.sender_id,
      'Destinataire localisé',
      `${updated.recipient_name} a renseigné son adresse. Nous cherchons un livreur.`,
      'delivery',
      `/delivery/${delivery.tracking_code}`
    );
    notifyLocalDrivers(updated);
    return updated;
  },

  // 4. Courses en attente de livreur
  async getAvailableDeliveries(): Promise<Delivery[]> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('deliveries')
        .select('*')
        .eq('status', 'searching_driver')
        .is('driver_id', null)
        .order('created_at', { ascending: false });
      if (error) fail(error);
      return data || [];
    }
    return localDb.getDeliveries().filter((d) => d.status === 'searching_driver' && !d.driver_id);
  },

  // 5. Prise en charge atomique par un livreur
  async acceptDelivery(deliveryId: string, driverId: string): Promise<Delivery> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase.rpc('claim_delivery_by_driver', {
        p_delivery_id: deliveryId,
        p_driver_id: driverId,
      });
      if (error) fail(error);
      if (data && !data.success) throw new Error(data.error);

      const { data: updated, error: fetchErr } = await supabase
        .from('deliveries')
        .select('*')
        .eq('id', deliveryId)
        .single();
      if (fetchErr) fail(fetchErr);
      return updated;
    }

    const driver = localDb.getProfiles().find((p) => p.id === driverId);
    if (!driver || driver.role !== 'driver' || !driver.is_driver_approved) {
      throw new Error('Compte livreur validé requis');
    }
    const active = localDb
      .getDeliveries()
      .filter((d) => d.driver_id === driverId && ACTIVE_DELIVERY_STATUSES.includes(d.status)).length;
    if (active >= 3) throw new Error('Vous avez déjà 3 courses en cours');

    const delivery = localDb.getDeliveries().find((d) => d.id === deliveryId);
    if (!delivery) throw new Error('Livraison introuvable');
    if (delivery.status !== 'searching_driver' || delivery.driver_id) {
      throw new Error('Cette course a déjà été prise par un autre livreur');
    }

    const now = new Date().toISOString();
    const updated = localDb.saveDelivery({
      ...delivery,
      driver_id: driverId,
      status: 'driver_assigned',
      assigned_at: now,
      updated_at: now,
    });
    localDb.saveProfile({ ...driver, driver_status: 'busy' });
    pushLocalNotification(delivery.sender_id, 'Livreur assigné', `Un livreur a accepté la livraison ${delivery.tracking_code}.`, 'delivery', `/delivery/${delivery.tracking_code}`);
    if (delivery.recipient_id && delivery.recipient_id !== delivery.sender_id) {
      pushLocalNotification(delivery.recipient_id, 'Livreur assigné', `Un livreur prend en charge votre colis ${delivery.tracking_code}.`, 'delivery', `/delivery/${delivery.tracking_code}`);
    }
    return updated;
  },

  // 6. Progression d'une livraison (livreur, expéditeur pour annuler, admin)
  async updateDeliveryStatus(deliveryId: string, status: DeliveryStatus): Promise<Delivery> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase.rpc('update_delivery_status', {
        p_delivery_id: deliveryId,
        p_status: status,
      });
      if (error) fail(error);
      return data;
    }

    const me = localDb.getCurrentUser();
    if (!me) throw new Error('Connexion requise');
    const delivery = localDb.getDeliveries().find((d) => d.id === deliveryId);
    if (!delivery) throw new Error('Livraison introuvable');
    if (delivery.status === status) return delivery;

    const isAdmin = me.role === 'admin' || me.role === 'superadmin';
    let actor: Actor | null = null;
    if (isAdmin) actor = 'admin';
    else if (delivery.driver_id === me.id) actor = 'driver';
    else if (delivery.sender_id === me.id && delivery.type === 'direct') actor = 'sender';
    if (!actor || !canTransitionDelivery(actor, delivery.status, status)) {
      throw new Error(`Changement de statut non autorisé (${delivery.status} vers ${status})`);
    }

    const now = new Date().toISOString();
    let updated: Delivery = { ...delivery, status, updated_at: now };
    if (status === 'delivered') {
      const split = splitDeliveryFee(Number(delivery.delivery_fee), Number(localDb.getSettings().platform_fee_percent ?? 15));
      updated = { ...updated, delivered_at: now, platform_fee: split.platform, driver_earning: split.driver };
    }
    localDb.saveDelivery(updated);

    if (delivery.order_id) {
      const order = localDb.getOrders().find((o) => o.id === delivery.order_id);
      if (order) {
        let next = order;
        if (status === 'picked_up') next = { ...order, status: 'picked_up' };
        else if (status === 'delivered')
          next = { ...order, status: 'delivered', payment_status: order.payment_method === 'cash' ? 'paid' : order.payment_status };
        else if (status === 'cancelled' && order.status !== 'delivered') next = { ...order, status: 'cancelled' };
        if (next !== order) localDb.saveOrder({ ...next, updated_at: now }, localDb.getOrderItems(order.id));
      }
    }

    if (updated.driver_id && FINAL_DELIVERY_STATUSES.includes(status)) refreshLocalDriverStatus(updated.driver_id);

    const label = STATUS_MESSAGES[status];
    if (label) {
      const link = `/delivery/${updated.tracking_code}`;
      pushLocalNotification(updated.sender_id, `Livraison ${updated.tracking_code}`, label, 'delivery', link);
      if (updated.recipient_id && updated.recipient_id !== updated.sender_id) {
        pushLocalNotification(updated.recipient_id, `Livraison ${updated.tracking_code}`, label, 'delivery', link);
      }
    }
    return updated;
  },

  // Le livreur se désiste avant d'avoir récupéré le colis
  async releaseDelivery(deliveryId: string): Promise<Delivery> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase.rpc('release_delivery', { p_delivery_id: deliveryId });
      if (error) fail(error);
      return data;
    }
    const me = localDb.getCurrentUser();
    const delivery = localDb.getDeliveries().find((d) => d.id === deliveryId);
    if (!delivery) throw new Error('Livraison introuvable');
    const isAdmin = me?.role === 'admin' || me?.role === 'superadmin';
    if (!me || !(delivery.driver_id === me.id || isAdmin)) throw new Error('Action non autorisée');
    if (!['driver_assigned', 'driver_arriving'].includes(delivery.status)) {
      throw new Error('Le colis est déjà récupéré, la course ne peut plus être libérée');
    }
    const previous = delivery.driver_id;
    const updated = localDb.saveDelivery({
      ...delivery,
      driver_id: null,
      assigned_at: null,
      status: 'searching_driver',
      updated_at: new Date().toISOString(),
    });
    refreshLocalDriverStatus(previous);
    notifyLocalDrivers(updated);
    return updated;
  },

  // Administration : assigner ou réassigner un livreur
  async assignDriver(deliveryId: string, driverId: string): Promise<Delivery> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase.rpc('admin_assign_driver', {
        p_delivery_id: deliveryId,
        p_driver_id: driverId,
      });
      if (error) fail(error);
      return data;
    }
    const me = localDb.getCurrentUser();
    if (!me || !(me.role === 'admin' || me.role === 'superadmin')) throw new Error("Réservé à l'administration");
    const driver = localDb.getProfiles().find((p) => p.id === driverId);
    if (!driver || driver.role !== 'driver' || !driver.is_driver_approved) throw new Error("Ce livreur n'est pas validé");
    const delivery = localDb.getDeliveries().find((d) => d.id === deliveryId);
    if (!delivery) throw new Error('Livraison introuvable');
    if (![...WAITING_DELIVERY_STATUSES, 'driver_assigned', 'driver_arriving'].includes(delivery.status)) {
      throw new Error('Cette livraison ne peut plus être réassignée');
    }
    const previous = delivery.driver_id;
    const now = new Date().toISOString();
    const updated = localDb.saveDelivery({ ...delivery, driver_id: driverId, status: 'driver_assigned', assigned_at: now, updated_at: now });
    localDb.saveProfile({ ...driver, driver_status: 'busy' });
    if (previous && previous !== driverId) refreshLocalDriverStatus(previous);
    pushLocalNotification(driverId, 'Course assignée', `L'administration vous a assigné la course ${delivery.tracking_code}.`, 'delivery', '/driver/deliveries');
    pushLocalNotification(delivery.sender_id, 'Livreur assigné', `Un livreur a été assigné à ${delivery.tracking_code}.`, 'delivery', `/delivery/${delivery.tracking_code}`);
    return updated;
  },

  // 7. Livraisons d'un utilisateur (expéditeur ou destinataire)
  async getUserDeliveries(userId: string): Promise<Delivery[]> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('deliveries')
        .select('*, driver:profiles!deliveries_driver_id_fkey(full_name, phone, vehicle_type)')
        .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`)
        .order('created_at', { ascending: false });
      if (error) fail(error);
      return data || [];
    }

    const profiles = localDb.getProfiles();
    return localDb
      .getDeliveries()
      .filter((d) => d.sender_id === userId || d.recipient_id === userId)
      .map((d) => ({ ...d, driver: d.driver_id ? profiles.find((p) => p.id === d.driver_id) : null }));
  },

  // 8. Courses d'un livreur
  async getDriverDeliveries(driverId: string): Promise<Delivery[]> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('deliveries')
        .select('*')
        .eq('driver_id', driverId)
        .order('created_at', { ascending: false });
      if (error) fail(error);
      return data || [];
    }
    return localDb.getDeliveries().filter((d) => d.driver_id === driverId);
  },

  // 9. Toutes les livraisons (administration)
  async getAllDeliveries(): Promise<Delivery[]> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('deliveries')
        .select('*, driver:profiles!deliveries_driver_id_fkey(full_name, phone, vehicle_type)')
        .order('created_at', { ascending: false });
      if (error) fail(error);
      return data || [];
    }
    const profiles = localDb.getProfiles();
    return localDb
      .getDeliveries()
      .map((d) => ({ ...d, driver: d.driver_id ? profiles.find((p) => p.id === d.driver_id) : null }));
  },
};
