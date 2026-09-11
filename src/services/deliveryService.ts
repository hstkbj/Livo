import { supabase, isSupabaseConfigured } from './supabaseClient';
import { localDb } from './localDb';
import { Delivery, DeliverySettings, DeliveryStatus } from '../types/database.types';
import { calculateDistanceKm, computeDeliveryFee } from '../lib/distance';

function generateTrackingCode(): string {
  // Generate random 6-digit number formatted securely e.g. DEL-839241
  const num = Math.floor(100000 + Math.random() * 900000);
  return `DEL-${num}`;
}

export const deliveryService = {
  async getDeliverySettings(): Promise<DeliverySettings> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('delivery_settings')
        .select('*')
        .limit(1)
        .maybeSingle();

      if (!error && data) return data;
    }
    return localDb.getSettings();
  },

  async updateDeliverySettings(settings: Partial<DeliverySettings>): Promise<DeliverySettings> {
    const current = await this.getDeliverySettings();
    const updated = { ...current, ...settings, updated_at: new Date().toISOString() };

    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('delivery_settings')
        .upsert(updated)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data;
    }

    localDb.saveSettings(updated);
    return updated;
  },

  // 1. User A creates parcel delivery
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
    // If sender already knows destination
    destinationAddress?: string;
    destinationLatitude?: number | null;
    destinationLongitude?: number | null;
    recipientName?: string;
    recipientPhone?: string;
  }): Promise<Delivery> {
    const settings = await this.getDeliverySettings();
    const trackingCode = generateTrackingCode();

    let distanceKm = 0;
    let deliveryFee = settings.base_fee;

    if (
      params.pickupLatitude &&
      params.pickupLongitude &&
      params.destinationLatitude &&
      params.destinationLongitude
    ) {
      distanceKm = calculateDistanceKm(
        { lat: params.pickupLatitude, lng: params.pickupLongitude },
        { lat: params.destinationLatitude, lng: params.destinationLongitude }
      );
      deliveryFee = computeDeliveryFee(
        distanceKm,
        settings.base_fee,
        settings.price_per_km,
        settings.min_fee
      );
    }

    const deliveryPayload = {
      tracking_code: trackingCode,
      type: 'direct' as const,
      sender_id: params.senderId || null,
      sender_name: params.senderName,
      sender_phone: params.senderPhone,
      recipient_id: null,
      recipient_name: params.recipientName || null,
      recipient_phone: params.recipientPhone || null,
      pickup_address: params.pickupAddress,
      pickup_latitude: params.pickupLatitude || null,
      pickup_longitude: params.pickupLongitude || null,
      destination_address: params.destinationAddress || null,
      destination_latitude: params.destinationLatitude || null,
      destination_longitude: params.destinationLongitude || null,
      package_description: params.packageDescription,
      package_weight: params.packageWeight || null,
      special_instructions: params.specialInstructions || null,
      driver_id: null,
      distance_km: distanceKm,
      delivery_fee: deliveryFee,
      currency: settings.currency || 'FCFA',
      order_id: null,
      // If destination is already provided, immediately search driver, otherwise wait for recipient
      status: (params.destinationAddress ? 'searching_driver' : 'pending') as DeliveryStatus,
    };

    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('deliveries')
        .insert(deliveryPayload)
        .select()
        .single();

      if (error) throw new Error(error.message);
      return data;
    }

    const localDelivery: Delivery = {
      id: `del_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      ...deliveryPayload,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    return localDb.saveDelivery(localDelivery);
  },

  // 2. Lookup delivery by tracking code
  async getDeliveryByTrackingCode(trackingCode: string): Promise<Delivery | null> {
    const formattedCode = trackingCode.trim().toUpperCase();

    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('deliveries')
        .select('*, driver:profiles(*)')
        .eq('tracking_code', formattedCode)
        .maybeSingle();

      if (error) throw new Error(error.message);
      return data;
    }

    const delivery = localDb
      .getDeliveries()
      .find((d) => d.tracking_code.toUpperCase() === formattedCode);

    if (!delivery) return null;

    const drivers = localDb.getProfiles();
    return {
      ...delivery,
      driver: delivery.driver_id ? drivers.find((d) => d.id === delivery.driver_id) : null,
    };
  },

  // 3. Recipient B claims delivery and provides destination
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
    const delivery = await this.getDeliveryByTrackingCode(params.trackingCode);
    if (!delivery) {
      throw new Error("Code de livraison invalide ou colis introuvable.");
    }

    if (delivery.destination_address && delivery.status !== 'pending') {
      throw new Error("Cette livraison a déjà été complétée avec une destination.");
    }

    const settings = await this.getDeliverySettings();

    // Calculate distance and fee
    let distanceKm = 3.5; // fallback urban distance
    if (
      delivery.pickup_latitude &&
      delivery.pickup_longitude &&
      params.destinationLatitude &&
      params.destinationLongitude
    ) {
      distanceKm = calculateDistanceKm(
        { lat: delivery.pickup_latitude, lng: delivery.pickup_longitude },
        { lat: params.destinationLatitude, lng: params.destinationLongitude }
      );
    }

    const deliveryFee = computeDeliveryFee(
      distanceKm,
      settings.base_fee,
      settings.price_per_km,
      settings.min_fee
    );

    const updates = {
      recipient_id: params.recipientId || delivery.recipient_id,
      recipient_name: params.recipientName,
      recipient_phone: params.recipientPhone,
      destination_address: params.destinationAddress,
      destination_latitude: params.destinationLatitude || null,
      destination_longitude: params.destinationLongitude || null,
      special_instructions: params.specialInstructions || delivery.special_instructions,
      distance_km: distanceKm,
      delivery_fee: deliveryFee,
      status: 'searching_driver' as DeliveryStatus,
      updated_at: new Date().toISOString(),
    };

    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('deliveries')
        .update(updates)
        .eq('id', delivery.id)
        .select('*, driver:profiles(*)')
        .single();

      if (error) throw new Error(error.message);

      // Create notification for sender if exists
      if (delivery.sender_id) {
        await supabase.from('notifications').insert({
          user_id: delivery.sender_id,
          title: "Destinataire localisé !",
          message: `Le destinataire ${params.recipientName} a renseigné son adresse. Recherche d'un livreur...`,
          type: 'delivery',
          link: `/delivery/${delivery.tracking_code}`,
        });
      }

      return data;
    }

    const updated = localDb.saveDelivery({
      ...delivery,
      ...updates,
    });

    if (delivery.sender_id) {
      localDb.saveNotification({
        id: `notif_${Date.now()}`,
        user_id: delivery.sender_id,
        title: "Destinataire localisé !",
        message: `Le destinataire ${params.recipientName} a renseigné son adresse. Recherche d'un livreur en cours...`,
        type: 'delivery',
        link: `/delivery/${delivery.tracking_code}`,
        is_read: false,
        created_at: new Date().toISOString(),
      });
    }

    return updated;
  },

  // 4. Get available deliveries waiting for drivers (searching_driver)
  async getAvailableDeliveries(): Promise<Delivery[]> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('deliveries')
        .select('*')
        .eq('status', 'searching_driver')
        .order('created_at', { ascending: false });

      if (error) throw new Error(error.message);
      return data || [];
    }

    return localDb
      .getDeliveries()
      .filter((d) => d.status === 'searching_driver');
  },

  // 5. Driver claims delivery with concurrency protection
  async acceptDelivery(deliveryId: string, driverId: string): Promise<Delivery> {
    if (isSupabaseConfigured()) {
      // Call atomic RPC function defined in migration 00010
      const { data, error } = await supabase.rpc('claim_delivery_by_driver', {
        p_delivery_id: deliveryId,
        p_driver_id: driverId,
      });

      if (error) throw new Error(error.message);
      if (data && !data.success) throw new Error(data.error);

      const { data: updated, error: fetchErr } = await supabase
        .from('deliveries')
        .select('*, driver:profiles(*)')
        .eq('id', deliveryId)
        .single();

      if (fetchErr) throw new Error(fetchErr.message);
      return updated;
    }

    // Local atomic check
    const delivery = localDb.getDeliveries().find((d) => d.id === deliveryId);
    if (!delivery) throw new Error("Livraison introuvable.");
    if (delivery.driver_id) throw new Error("Un livreur a déjà accepté cette livraison.");
    if (delivery.status !== 'searching_driver' && delivery.status !== 'pending') {
      throw new Error("Cette livraison n'est plus disponible.");
    }

    const updated = localDb.saveDelivery({
      ...delivery,
      driver_id: driverId,
      status: 'driver_assigned',
      updated_at: new Date().toISOString(),
    });

    // Notify sender
    if (delivery.sender_id) {
      localDb.saveNotification({
        id: `notif_${Date.now()}`,
        user_id: delivery.sender_id,
        title: "Livreur en route",
        message: `Un livreur a accepté votre colis #${delivery.tracking_code} et se dirige vers le point de récupération.`,
        type: 'delivery',
        link: `/delivery/${delivery.tracking_code}`,
        is_read: false,
        created_at: new Date().toISOString(),
      });
    }

    return updated;
  },

  // 6. Update delivery status (driver progressing)
  async updateDeliveryStatus(deliveryId: string, status: DeliveryStatus): Promise<Delivery> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('deliveries')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', deliveryId)
        .select('*, driver:profiles(*)')
        .single();

      if (error) throw new Error(error.message);

      // Notify sender & recipient
      const statusLabels: Record<string, string> = {
        driver_arriving: 'Le livreur arrive au point de récupération',
        picked_up: 'Colis récupéré par le livreur',
        in_transit: 'Colis en cours d’acheminement vers le destinataire',
        delivered: 'Colis livré avec succès !',
        cancelled: 'Livraison annulée',
      };

      if (statusLabels[status]) {
        if (data.sender_id) {
          await supabase.from('notifications').insert({
            user_id: data.sender_id,
            title: `Mise à jour: ${data.tracking_code}`,
            message: statusLabels[status],
            type: 'delivery',
            link: `/delivery/${data.tracking_code}`,
          });
        }
        if (data.recipient_id) {
          await supabase.from('notifications').insert({
            user_id: data.recipient_id,
            title: `Mise à jour: ${data.tracking_code}`,
            message: statusLabels[status],
            type: 'delivery',
            link: `/delivery/${data.tracking_code}`,
          });
        }
      }

      return data;
    }

    const delivery = localDb.getDeliveries().find((d) => d.id === deliveryId);
    if (!delivery) throw new Error("Livraison introuvable.");

    const updated = localDb.saveDelivery({
      ...delivery,
      status,
      updated_at: new Date().toISOString(),
    });

    const statusLabels: Record<string, string> = {
      driver_arriving: 'Le livreur arrive au point de récupération',
      picked_up: 'Colis récupéré par le livreur',
      in_transit: 'Colis en cours d’acheminement vers le destinataire',
      delivered: 'Colis livré avec succès !',
      cancelled: 'Livraison annulée',
    };

    if (statusLabels[status]) {
      if (updated.sender_id) {
        localDb.saveNotification({
          id: `notif_${Date.now()}_s`,
          user_id: updated.sender_id,
          title: `Mise à jour: ${updated.tracking_code}`,
          message: statusLabels[status],
          type: 'delivery',
          link: `/delivery/${updated.tracking_code}`,
          is_read: false,
          created_at: new Date().toISOString(),
        });
      }
      if (updated.recipient_id) {
        localDb.saveNotification({
          id: `notif_${Date.now()}_r`,
          user_id: updated.recipient_id,
          title: `Mise à jour: ${updated.tracking_code}`,
          message: statusLabels[status],
          type: 'delivery',
          link: `/delivery/${updated.tracking_code}`,
          is_read: false,
          created_at: new Date().toISOString(),
        });
      }
    }

    return updated;
  },

  // 7. Get user deliveries (as sender or recipient)
  async getUserDeliveries(userId: string): Promise<Delivery[]> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('deliveries')
        .select('*, driver:profiles(*)')
        .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`)
        .order('created_at', { ascending: false });

      if (error) throw new Error(error.message);
      return data || [];
    }

    const drivers = localDb.getProfiles();
    return localDb
      .getDeliveries()
      .filter((d) => d.sender_id === userId || d.recipient_id === userId)
      .map((d) => ({
        ...d,
        driver: d.driver_id ? drivers.find((drv) => drv.id === d.driver_id) : null,
      }));
  },

  // 8. Get driver's deliveries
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
      .filter((d) => d.driver_id === driverId);
  },

  // 9. Get all deliveries for admin
  async getAllDeliveries(): Promise<Delivery[]> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('deliveries')
        .select('*, driver:profiles(*)')
        .order('created_at', { ascending: false });

      if (error) throw new Error(error.message);
      return data || [];
    }

    const drivers = localDb.getProfiles();
    return localDb.getDeliveries().map((d) => ({
      ...d,
      driver: d.driver_id ? drivers.find((drv) => drv.id === d.driver_id) : null,
    }));
  },
};
