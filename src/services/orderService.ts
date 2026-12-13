import { supabase, isSupabaseConfigured } from './supabaseClient';
import { localDb } from './localDb';
import { Order, OrderItem, OrderStatus, PaymentMethod } from '../types/database.types';
import { canTransitionOrder, feeForDistance, pricingDistance, type Actor } from '../lib/workflow';
import { notifyLocalDrivers, pushLocalNotification, refreshLocalDriverStatus } from './deliveryService';

function fail(error: { message: string }): never {
  throw new Error(error.message);
}

const localId = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

const ORDER_SELECT = '*, store:stores(id, name, slug, phone, address), order_items(*), delivery:deliveries!orders_delivery_id_fkey(id, tracking_code, status, driver_id, delivery_fee, driver:profiles!deliveries_driver_id_fkey(full_name, phone, vehicle_type))';

export const orderService = {
  /**
   * Crée la commande. Les prix, le sous-total et les frais de livraison sont
   * recalculés côté serveur à partir du catalogue : le client n'envoie que des
   * identifiants de produits et des quantités.
   */
  async createOrder(params: {
    customerId: string;
    storeId: string;
    shippingName: string;
    shippingPhone: string;
    shippingAddress: string;
    shippingLatitude?: number | null;
    shippingLongitude?: number | null;
    notes?: string;
    paymentMethod?: PaymentMethod;
    items: { productId: string; quantity: number }[];
  }): Promise<Order & { tracking_code?: string }> {
    const paymentMethod = params.paymentMethod ?? 'cash';

    if (isSupabaseConfigured()) {
      const { data, error } = await supabase.rpc('create_order', {
        p_store_id: params.storeId,
        p_shipping_name: params.shippingName,
        p_shipping_phone: params.shippingPhone,
        p_shipping_address: params.shippingAddress,
        p_shipping_lat: params.shippingLatitude ?? null,
        p_shipping_lng: params.shippingLongitude ?? null,
        p_notes: params.notes ?? null,
        p_items: params.items.map((i) => ({ product_id: i.productId, quantity: i.quantity })),
        p_payment_method: paymentMethod,
      });
      if (error) fail(error);
      return data;
    }

    // --- Mode démo local : mêmes règles que create_order côté SQL ---
    const me = localDb.getCurrentUser();
    if (!me) throw new Error('Connexion requise');
    if (!params.shippingName.trim() || !params.shippingPhone.trim() || !params.shippingAddress.trim()) {
      throw new Error("Renseignez le nom, le téléphone et l'adresse de livraison");
    }
    const store = localDb.getStores().find((s) => s.id === params.storeId);
    if (!store || store.status !== 'active') throw new Error("Cette boutique n'est pas disponible");
    if (store.owner_id === me.id) throw new Error('Vous ne pouvez pas commander dans votre propre boutique');
    if (params.items.length === 0) throw new Error('Panier vide ou invalide');

    const merged = new Map<string, number>();
    params.items.forEach((i) => merged.set(i.productId, (merged.get(i.productId) || 0) + i.quantity));
    const products = localDb.getProducts();
    const lines = [...merged.entries()].map(([productId, quantity]) => {
      if (quantity < 1 || quantity > 99) throw new Error('Quantité invalide');
      const p = products.find((x) => x.id === productId);
      if (!p || p.store_id !== store.id || p.status !== 'published' || !p.in_stock) {
        throw new Error('Un ou plusieurs produits ne sont plus disponibles');
      }
      return { product: p, quantity };
    });

    const settings = localDb.getSettings();
    const subtotal = lines.reduce((sum, l) => sum + Number(l.product.price) * l.quantity, 0);
    const distance = pricingDistance(
      { lat: store.latitude, lng: store.longitude },
      { lat: params.shippingLatitude, lng: params.shippingLongitude },
      Number(settings.fallback_distance_km)
    );
    const fee = feeForDistance(distance, settings);
    const now = new Date().toISOString();

    const trackingCode = 'LIV-' + Array.from(crypto.getRandomValues(new Uint8Array(7)), (b) => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('');
    const deliveryId = localId('del');
    const orderId = localId('ord');

    localDb.saveDelivery({
      id: deliveryId,
      tracking_code: trackingCode,
      type: 'marketplace',
      sender_id: store.owner_id,
      sender_name: store.name,
      sender_phone: store.phone || '',
      recipient_id: me.id,
      recipient_name: params.shippingName.trim(),
      recipient_phone: params.shippingPhone.trim(),
      pickup_address: store.address || `${store.name}, ${store.city}`,
      pickup_latitude: store.latitude,
      pickup_longitude: store.longitude,
      destination_address: params.shippingAddress.trim(),
      destination_latitude: params.shippingLatitude ?? null,
      destination_longitude: params.shippingLongitude ?? null,
      package_description: `Commande ${store.name} (${lines.length} article${lines.length > 1 ? 's' : ''})`,
      package_weight: null,
      special_instructions: params.notes?.trim() || null,
      driver_id: null,
      distance_km: distance,
      delivery_fee: fee,
      currency: 'FCFA',
      order_id: orderId,
      status: 'pending',
      platform_fee: 0,
      driver_earning: 0,
      assigned_at: null,
      delivered_at: null,
      created_at: now,
      updated_at: now,
    });

    const order: Order = {
      id: orderId,
      customer_id: me.id,
      store_id: store.id,
      delivery_id: deliveryId,
      status: 'pending',
      subtotal,
      delivery_fee: fee,
      total: subtotal + fee,
      currency: 'FCFA',
      shipping_name: params.shippingName.trim(),
      shipping_phone: params.shippingPhone.trim(),
      shipping_address: params.shippingAddress.trim(),
      shipping_latitude: params.shippingLatitude ?? null,
      shipping_longitude: params.shippingLongitude ?? null,
      notes: params.notes?.trim() || null,
      payment_method: paymentMethod,
      payment_status: 'unpaid',
      created_at: now,
      updated_at: now,
    };
    const items: OrderItem[] = lines.map((l, idx) => ({
      id: localId(`item${idx}`),
      order_id: orderId,
      product_id: l.product.id,
      product_name: l.product.name,
      product_price: Number(l.product.price),
      quantity: l.quantity,
      total_price: Number(l.product.price) * l.quantity,
      created_at: now,
    }));
    localDb.saveOrder(order, items);

    pushLocalNotification(
      store.owner_id,
      'Nouvelle commande',
      `Commande de ${Math.round(order.total)} FCFA de ${order.shipping_name}${paymentMethod === 'mobile_money' ? ' (paiement Mobile Money en attente)' : ' (paiement à la livraison)'}`,
      'order',
      '/seller/orders'
    );
    return { ...order, order_items: items, tracking_code: trackingCode };
  },

  async getCustomerOrders(customerId: string): Promise<Order[]> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('orders')
        .select(ORDER_SELECT)
        .eq('customer_id', customerId)
        .order('created_at', { ascending: false });
      if (error) fail(error);
      return (data as unknown as Order[]) || [];
    }
    return withLocalRelations(localDb.getOrders().filter((o) => o.customer_id === customerId));
  },

  async getStoreOrders(storeId: string): Promise<Order[]> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('orders')
        .select(ORDER_SELECT)
        .eq('store_id', storeId)
        .order('created_at', { ascending: false });
      if (error) fail(error);
      return (data as unknown as Order[]) || [];
    }
    return withLocalRelations(localDb.getOrders().filter((o) => o.store_id === storeId));
  },

  /** Toutes les commandes (administration). */
  async getAllOrders(): Promise<Order[]> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('orders')
        .select(ORDER_SELECT)
        .order('created_at', { ascending: false });
      if (error) fail(error);
      return (data as unknown as Order[]) || [];
    }
    return withLocalRelations(localDb.getOrders());
  },

  async updateOrderStatus(orderId: string, status: OrderStatus): Promise<Order> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase.rpc('set_order_status', { p_order_id: orderId, p_status: status });
      if (error) fail(error);
      return data;
    }

    const me = localDb.getCurrentUser();
    if (!me) throw new Error('Connexion requise');
    const order = localDb.getOrders().find((o) => o.id === orderId);
    if (!order) throw new Error('Commande introuvable');
    if (order.status === status) return order;
    const store = localDb.getStores().find((s) => s.id === order.store_id);

    const isAdmin = me.role === 'admin' || me.role === 'superadmin';
    let actor: Actor | null = null;
    if (isAdmin) actor = 'admin';
    else if (store?.owner_id === me.id) actor = 'seller';
    else if (order.customer_id === me.id) actor = 'customer';
    if (!actor || !canTransitionOrder(actor, order.status, status)) {
      throw new Error(`Changement de statut non autorisé (${order.status} vers ${status})`);
    }
    if (actor === 'seller' && status === 'confirmed' && order.payment_method === 'mobile_money' && order.payment_status !== 'paid') {
      throw new Error("Le paiement Mobile Money n'est pas encore confirmé");
    }

    const now = new Date().toISOString();
    const updated: Order = {
      ...order,
      status,
      updated_at: now,
      payment_status: status === 'cancelled' && order.payment_status === 'paid' ? 'refunded' : order.payment_status,
    };
    localDb.saveOrder(updated, localDb.getOrderItems(orderId));

    const delivery = order.delivery_id ? localDb.getDeliveries().find((d) => d.id === order.delivery_id) : null;
    if (delivery) {
      if (status === 'ready' && delivery.status === 'pending') {
        const next = localDb.saveDelivery({ ...delivery, status: 'searching_driver', updated_at: now });
        notifyLocalDrivers(next);
      } else if (status === 'cancelled' && ['pending', 'searching_driver', 'driver_assigned', 'driver_arriving'].includes(delivery.status)) {
        localDb.saveDelivery({ ...delivery, status: 'cancelled', updated_at: now });
        if (delivery.driver_id) {
          refreshLocalDriverStatus(delivery.driver_id);
          pushLocalNotification(delivery.driver_id, 'Course annulée', `La commande liée à ${delivery.tracking_code} a été annulée.`, 'delivery', '/driver/deliveries');
        }
      }
    }

    const customerMessage: Partial<Record<OrderStatus, string>> = {
      confirmed: 'Votre commande est confirmée par le vendeur.',
      preparing: 'Votre commande est en préparation.',
      ready: 'Votre commande est prête, un livreur va la récupérer.',
      cancelled: 'Votre commande a été annulée.',
    };
    if (customerMessage[status]) {
      pushLocalNotification(order.customer_id, `Commande ${store?.name ?? ''}`.trim(), customerMessage[status]!, 'order', '/my-orders');
    }
    if (actor !== 'seller' && status === 'cancelled') {
      pushLocalNotification(store?.owner_id, 'Commande annulée', 'Une commande a été annulée.', 'order', '/seller/orders');
    }
    return updated;
  },
};

function withLocalRelations(orders: Order[]): Order[] {
  const stores = localDb.getStores();
  const deliveries = localDb.getDeliveries();
  const profiles = localDb.getProfiles();
  return orders.map((o) => {
    const d = deliveries.find((x) => x.id === o.delivery_id) ?? null;
    const driver = d?.driver_id ? profiles.find((p) => p.id === d.driver_id) : null;
    return {
      ...o,
      store: stores.find((s) => s.id === o.store_id),
      order_items: localDb.getOrderItems(o.id),
      delivery: d
        ? {
            ...d,
            driver: driver ? { full_name: driver.full_name, phone: driver.phone, vehicle_type: driver.vehicle_type } : null,
          }
        : null,
    };
  });
}
