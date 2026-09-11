import { supabase, isSupabaseConfigured } from './supabaseClient';
import { localDb } from './localDb';
import { Order, OrderItem, OrderStatus } from '../types/database.types';
import { deliveryService } from './deliveryService';

export const orderService = {
  async createOrder(params: {
    customerId: string;
    storeId: string;
    shippingName: string;
    shippingPhone: string;
    shippingAddress: string;
    shippingLatitude?: number | null;
    shippingLongitude?: number | null;
    notes?: string;
    items: {
      productId: string;
      productName: string;
      productPrice: number;
      quantity: number;
    }[];
  }): Promise<Order> {
    const subtotal = params.items.reduce(
      (sum, item) => sum + item.productPrice * item.quantity,
      0
    );

    // Get store info to compute delivery from store coordinates
    const store = (await supabase?.from('stores')?.select('*')?.eq('id', params.storeId)?.single())
      ?.data || localDb.getStores().find((s) => s.id === params.storeId);

    const storeAddress = store?.address || `${store?.name || 'Boutique'}, Cotonou`;
    const storeLat = store?.latitude || 6.3703;
    const storeLng = store?.longitude || 2.3912;

    // Create linked delivery record automatically
    const delivery = await deliveryService.createDirectDelivery({
      senderId: store?.owner_id || null,
      senderName: store?.name || 'Boutique Vendeur',
      senderPhone: store?.phone || '+229 00 00 00 00',
      pickupAddress: storeAddress,
      pickupLatitude: storeLat,
      pickupLongitude: storeLng,
      packageDescription: `Commande #${params.items.length} article(s)`,
      destinationAddress: params.shippingAddress,
      destinationLatitude: params.shippingLatitude || null,
      destinationLongitude: params.shippingLongitude || null,
      recipientName: params.shippingName,
      recipientPhone: params.shippingPhone,
      specialInstructions: params.notes,
    });

    const deliveryFee = delivery.delivery_fee || 500;
    const total = subtotal + deliveryFee;

    const orderPayload = {
      customer_id: params.customerId,
      store_id: params.storeId,
      delivery_id: delivery.id,
      status: 'confirmed' as OrderStatus,
      subtotal,
      delivery_fee: deliveryFee,
      total,
      currency: 'FCFA',
      shipping_name: params.shippingName,
      shipping_phone: params.shippingPhone,
      shipping_address: params.shippingAddress,
      shipping_latitude: params.shippingLatitude || null,
      shipping_longitude: params.shippingLongitude || null,
      notes: params.notes || null,
    };

    if (isSupabaseConfigured()) {
      const { data: order, error } = await supabase
        .from('orders')
        .insert(orderPayload)
        .select()
        .single();

      if (error) throw new Error(error.message);

      // Insert items
      const orderItems = params.items.map((i) => ({
        order_id: order.id,
        product_id: i.productId,
        product_name: i.productName,
        product_price: i.productPrice,
        quantity: i.quantity,
        total_price: i.productPrice * i.quantity,
      }));

      await supabase.from('order_items').insert(orderItems);

      // Update delivery with order_id
      await supabase
        .from('deliveries')
        .update({ order_id: order.id, type: 'marketplace' })
        .eq('id', delivery.id);

      // Notify seller
      if (store?.owner_id) {
        await supabase.from('notifications').insert({
          user_id: store.owner_id,
          title: 'Nouvelle commande reçue !',
          message: `Une commande de ${total} FCFA vient d'être passée.`,
          type: 'order',
          link: `/seller/orders`,
        });
      }

      return {
        ...order,
        order_items: orderItems,
      };
    }

    const orderId = `ord_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const localOrder: Order = {
      id: orderId,
      ...orderPayload,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const localItems: OrderItem[] = params.items.map((i, idx) => ({
      id: `item_${Date.now()}_${idx}`,
      order_id: orderId,
      product_id: i.productId,
      product_name: i.productName,
      product_price: i.productPrice,
      quantity: i.quantity,
      total_price: i.productPrice * i.quantity,
      created_at: new Date().toISOString(),
    }));

    localDb.saveOrder(localOrder, localItems);

    // Update delivery type
    localDb.saveDelivery({
      ...delivery,
      order_id: orderId,
      type: 'marketplace',
    });

    if (store?.owner_id) {
      localDb.saveNotification({
        id: `notif_${Date.now()}`,
        user_id: store.owner_id,
        title: 'Nouvelle commande reçue !',
        message: `Une commande de ${total} FCFA vient d'être passée par ${params.shippingName}.`,
        type: 'order',
        link: `/seller/orders`,
        is_read: false,
        created_at: new Date().toISOString(),
      });
    }

    return {
      ...localOrder,
      order_items: localItems,
    };
  },

  async getCustomerOrders(customerId: string): Promise<Order[]> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('orders')
        .select('*, store:stores(*), order_items(*)')
        .eq('customer_id', customerId)
        .order('created_at', { ascending: false });

      if (error) throw new Error(error.message);
      return data || [];
    }

    const stores = localDb.getStores();
    return localDb
      .getOrders()
      .filter((o) => o.customer_id === customerId)
      .map((o) => ({
        ...o,
        store: stores.find((s) => s.id === o.store_id),
        order_items: localDb.getOrderItems(o.id),
      }));
  },

  async getStoreOrders(storeId: string): Promise<Order[]> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('orders')
        .select('*, order_items(*)')
        .eq('store_id', storeId)
        .order('created_at', { ascending: false });

      if (error) throw new Error(error.message);
      return data || [];
    }

    return localDb
      .getOrders()
      .filter((o) => o.store_id === storeId)
      .map((o) => ({
        ...o,
        order_items: localDb.getOrderItems(o.id),
      }));
  },

  async updateOrderStatus(orderId: string, status: OrderStatus): Promise<Order> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('orders')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', orderId)
        .select('*, order_items(*)')
        .single();

      if (error) throw new Error(error.message);
      return data;
    }

    const order = localDb.getOrders().find((o) => o.id === orderId);
    if (!order) throw new Error("Commande introuvable.");

    const updated = {
      ...order,
      status,
      updated_at: new Date().toISOString(),
    };
    localDb.saveOrder(updated, localDb.getOrderItems(orderId));
    return updated;
  },
};
