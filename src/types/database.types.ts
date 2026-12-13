export type UserRole = 'customer' | 'seller' | 'driver' | 'admin' | 'superadmin';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'picked_up'
  | 'delivered'
  | 'cancelled';

export type DeliveryStatus =
  | 'pending'
  | 'searching_driver'
  | 'driver_assigned'
  | 'driver_arriving'
  | 'picked_up'
  | 'in_transit'
  | 'delivered'
  | 'cancelled'
  | 'failed';

export type PaymentMethod = 'cash' | 'mobile_money';
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded';

export type TransactionStatus = 'pending' | 'successful' | 'failed' | 'cancelled';

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  avatar_url: string | null;
  role: UserRole;
  is_driver_approved: boolean;
  driver_status: 'offline' | 'available' | 'busy';
  vehicle_type: string;
  created_at: string;
  updated_at: string;
}

export interface DriverProfile extends Profile {
  is_available?: boolean;
  is_verified?: boolean;
  user_id?: string;
  profile?: Profile;
}

export interface Store {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  description: string | null;
  phone: string | null;
  address: string | null;
  city: string;
  latitude: number | null;
  longitude: number | null;
  logo_url: string | null;
  cover_url: string | null;
  status: 'active' | 'suspended' | 'pending';
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  created_at: string;
}

export interface Product {
  id: string;
  store_id: string;
  category_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  currency: string;
  image_url: string | null;
  status: 'published' | 'draft' | 'archived';
  in_stock: boolean;
  created_at: string;
  updated_at: string;
  store?: Store;
  category?: Category;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name: string;
  product_price: number;
  quantity: number;
  total_price: number;
  created_at: string;
}

export interface Order {
  id: string;
  customer_id: string;
  store_id: string;
  delivery_id: string | null;
  status: OrderStatus;
  subtotal: number;
  delivery_fee: number;
  total: number;
  currency: string;
  shipping_name: string;
  shipping_phone: string;
  shipping_address: string;
  shipping_latitude: number | null;
  shipping_longitude: number | null;
  notes: string | null;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  created_at: string;
  updated_at: string;
  order_items?: OrderItem[];
  store?: Store;
  delivery?: Delivery | null;
}

export interface Delivery {
  id: string;
  tracking_code: string;
  type: 'direct' | 'marketplace';
  sender_id: string | null;
  sender_name: string;
  sender_phone: string;
  recipient_id: string | null;
  recipient_name: string | null;
  recipient_phone: string | null;
  pickup_address: string;
  pickup_latitude: number | null;
  pickup_longitude: number | null;
  destination_address: string | null;
  destination_latitude: number | null;
  destination_longitude: number | null;
  package_description: string | null;
  package_weight: string | null;
  special_instructions: string | null;
  driver_id: string | null;
  distance_km: number;
  delivery_fee: number;
  currency: string;
  order_id: string | null;
  status: DeliveryStatus;
  platform_fee: number;
  driver_earning: number;
  assigned_at: string | null;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
  driver?: Pick<Profile, 'full_name' | 'phone' | 'vehicle_type'> & Partial<Profile> | null;
  driver_location?: { latitude: number; longitude: number; heading: number; updated_at: string } | null;
}

export interface DriverLocation {
  driver_id: string;
  delivery_id: string | null;
  latitude: number;
  longitude: number;
  heading: number;
  speed: number;
  is_active: boolean;
  updated_at: string;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: 'info' | 'order' | 'delivery' | 'system';
  link: string | null;
  is_read: boolean;
  created_at: string;
}

export interface DeliverySettings {
  id: string;
  base_fee: number;
  price_per_km: number;
  min_fee: number;
  currency: string;
  platform_fee_percent: number;
  fallback_distance_km: number;
  updated_at: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  order_id: string | null;
  delivery_id: string | null;
  provider: string;
  provider_transaction_id: string | null;
  amount: number;
  currency: string;
  status: TransactionStatus;
  payment_method: string | null;
  metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
}
