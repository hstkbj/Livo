// Local database engine that mirrors Supabase schema exactly for zero-crash offline/local prototype execution
import {
  Profile,
  Store,
  Category,
  Product,
  Order,
  OrderItem,
  Delivery,
  DriverLocation,
  NotificationItem,
  DeliverySettings,
  Transaction,
} from '../types/database.types';

const STORAGE_KEYS = {
  PROFILES: 'livo_profiles',
  CURRENT_USER: 'livo_current_user',
  STORES: 'livo_stores',
  CATEGORIES: 'livo_categories',
  PRODUCTS: 'livo_products',
  ORDERS: 'livo_orders',
  ORDER_ITEMS: 'livo_order_items',
  DELIVERIES: 'livo_deliveries',
  DRIVER_LOCATIONS: 'livo_driver_locations',
  NOTIFICATIONS: 'livo_notifications',
  SETTINGS: 'livo_delivery_settings',
  TRANSACTIONS: 'livo_transactions',
};

// Initial technical reference categories (matches seed.sql)
const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-1', name: 'Alimentation & Épicerie', slug: 'alimentation', icon: 'Utensils', created_at: new Date().toISOString() },
  { id: 'cat-2', name: 'Mode & Habillement', slug: 'mode', icon: 'Shirt', created_at: new Date().toISOString() },
  { id: 'cat-3', name: 'Téléphonie & High-Tech', slug: 'high-tech', icon: 'Smartphone', created_at: new Date().toISOString() },
  { id: 'cat-4', name: 'Santé & Beauté', slug: 'sante-beaute', icon: 'HeartPulse', created_at: new Date().toISOString() },
  { id: 'cat-5', name: 'Maison & Déco', slug: 'maison', icon: 'Home', created_at: new Date().toISOString() },
  { id: 'cat-6', name: 'Fournitures & Bureautique', slug: 'fournitures', icon: 'BookOpen', created_at: new Date().toISOString() },
];

const DEFAULT_SETTINGS: DeliverySettings = {
  id: 'settings-1',
  base_fee: 500,
  price_per_km: 150,
  min_fee: 500,
  currency: 'FCFA',
  platform_fee_percent: 15,
  fallback_distance_km: 3,
  updated_at: new Date().toISOString(),
};

function getTable<T>(key: string, defaultValue: T[] = []): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      if (defaultValue.length > 0) {
        localStorage.setItem(key, JSON.stringify(defaultValue));
      }
      return defaultValue;
    }
    return JSON.parse(raw) as T[];
  } catch {
    return defaultValue;
  }
}

function setTable<T>(key: string, data: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (err) {
    console.error(`Failed to write to local storage [${key}]:`, err);
  }
}

export const localDb = {
  // Profiles & Auth
  getProfiles: () => getTable<Profile>(STORAGE_KEYS.PROFILES),
  saveProfile: (profile: Profile) => {
    const list = getTable<Profile>(STORAGE_KEYS.PROFILES);
    const index = list.findIndex((p) => p.id === profile.id);
    if (index >= 0) {
      list[index] = { ...list[index], ...profile, updated_at: new Date().toISOString() };
    } else {
      list.push(profile);
    }
    setTable(STORAGE_KEYS.PROFILES, list);
    return profile;
  },
  getCurrentUser: (): Profile | null => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
      if (!raw) return null;
      const stored = JSON.parse(raw) as Profile;
      // Toujours relire la fiche à jour (rôle, validation, disponibilité…).
      return getTable<Profile>(STORAGE_KEYS.PROFILES).find((p) => p.id === stored.id) || stored;
    } catch {
      return null;
    }
  },
  setCurrentUser: (profile: Profile | null) => {
    if (profile) {
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(profile));
    } else {
      localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    }
  },

  // Stores
  getStores: () => getTable<Store>(STORAGE_KEYS.STORES),
  saveStore: (store: Store) => {
    const list = getTable<Store>(STORAGE_KEYS.STORES);
    const idx = list.findIndex((s) => s.id === store.id);
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...store, updated_at: new Date().toISOString() };
    } else {
      list.push(store);
    }
    setTable(STORAGE_KEYS.STORES, list);
    return store;
  },

  // Categories
  getCategories: () => getTable<Category>(STORAGE_KEYS.CATEGORIES, DEFAULT_CATEGORIES),

  // Products
  getProducts: () => getTable<Product>(STORAGE_KEYS.PRODUCTS),
  saveProduct: (product: Product) => {
    const list = getTable<Product>(STORAGE_KEYS.PRODUCTS);
    const idx = list.findIndex((p) => p.id === product.id);
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...product, updated_at: new Date().toISOString() };
    } else {
      list.push(product);
    }
    setTable(STORAGE_KEYS.PRODUCTS, list);
    return product;
  },
  deleteProduct: (productId: string) => {
    const list = getTable<Product>(STORAGE_KEYS.PRODUCTS);
    setTable(STORAGE_KEYS.PRODUCTS, list.filter((p) => p.id !== productId));
  },

  // Orders & Items
  getOrders: () => getTable<Order>(STORAGE_KEYS.ORDERS),
  getOrderItems: (orderId?: string) => {
    const all = getTable<OrderItem>(STORAGE_KEYS.ORDER_ITEMS);
    return orderId ? all.filter((item) => item.order_id === orderId) : all;
  },
  saveOrder: (order: Order, items: OrderItem[]) => {
    const orders = getTable<Order>(STORAGE_KEYS.ORDERS);
    const orderItems = getTable<OrderItem>(STORAGE_KEYS.ORDER_ITEMS);

    const existingIdx = orders.findIndex((o) => o.id === order.id);
    if (existingIdx >= 0) {
      orders[existingIdx] = { ...orders[existingIdx], ...order, updated_at: new Date().toISOString() };
    } else {
      orders.unshift(order);
    }
    setTable(STORAGE_KEYS.ORDERS, orders);

    // Filter out old items if updating, then append new items
    const filteredItems = orderItems.filter((i) => i.order_id !== order.id);
    filteredItems.push(...items);
    setTable(STORAGE_KEYS.ORDER_ITEMS, filteredItems);

    return order;
  },

  // Deliveries
  getDeliveries: () => getTable<Delivery>(STORAGE_KEYS.DELIVERIES),
  saveDelivery: (delivery: Delivery) => {
    const list = getTable<Delivery>(STORAGE_KEYS.DELIVERIES);
    const idx = list.findIndex((d) => d.id === delivery.id);
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...delivery, updated_at: new Date().toISOString() };
    } else {
      list.unshift(delivery);
    }
    setTable(STORAGE_KEYS.DELIVERIES, list);
    return delivery;
  },

  // Driver Locations
  getDriverLocations: () => getTable<DriverLocation>(STORAGE_KEYS.DRIVER_LOCATIONS),
  saveDriverLocation: (loc: DriverLocation) => {
    const list = getTable<DriverLocation>(STORAGE_KEYS.DRIVER_LOCATIONS);
    const idx = list.findIndex((l) => l.driver_id === loc.driver_id);
    if (idx >= 0) {
      list[idx] = { ...loc, updated_at: new Date().toISOString() };
    } else {
      list.push(loc);
    }
    setTable(STORAGE_KEYS.DRIVER_LOCATIONS, list);
  },

  // Notifications
  getNotifications: (userId?: string) => {
    const all = getTable<NotificationItem>(STORAGE_KEYS.NOTIFICATIONS);
    return userId ? all.filter((n) => n.user_id === userId) : all;
  },
  saveNotification: (n: NotificationItem) => {
    const list = getTable<NotificationItem>(STORAGE_KEYS.NOTIFICATIONS);
    list.unshift(n);
    setTable(STORAGE_KEYS.NOTIFICATIONS, list);
    return n;
  },
  markNotificationRead: (id: string) => {
    const list = getTable<NotificationItem>(STORAGE_KEYS.NOTIFICATIONS);
    const item = list.find((n) => n.id === id);
    if (item) {
      item.is_read = true;
      setTable(STORAGE_KEYS.NOTIFICATIONS, list);
    }
  },

  // Settings
  getSettings: (): DeliverySettings => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      return raw ? JSON.parse(raw) : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  },
  saveSettings: (settings: DeliverySettings) => {
    localStorage.setItem(
      STORAGE_KEYS.SETTINGS,
      JSON.stringify({ ...settings, updated_at: new Date().toISOString() })
    );
  },
  getDeliverySettings: (): DeliverySettings => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      return raw ? JSON.parse(raw) : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  },
  saveDeliverySettings: (settings: DeliverySettings) => {
    localStorage.setItem(
      STORAGE_KEYS.SETTINGS,
      JSON.stringify({ ...settings, updated_at: new Date().toISOString() })
    );
  },

  // Transactions
  getTransactions: () => getTable<Transaction>(STORAGE_KEYS.TRANSACTIONS),
  saveTransaction: (tx: Transaction) => {
    const list = getTable<Transaction>(STORAGE_KEYS.TRANSACTIONS);
    const idx = list.findIndex((t) => t.id === tx.id);
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...tx, updated_at: new Date().toISOString() };
    } else {
      list.unshift(tx);
    }
    setTable(STORAGE_KEYS.TRANSACTIONS, list);
    return tx;
  },
};
