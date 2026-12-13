// Règles métier partagées : libellés, transitions autorisées et tarification.
// La base de données applique les mêmes règles (migration 00011) ; ce module sert
// au mode démo local et à l'interface pour n'afficher que les actions valides.

import type {
  DeliverySettings,
  DeliveryStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from '../types/database.types';
import { calculateDistanceKm } from './distance';

export type BadgeTone = 'default' | 'success' | 'warning' | 'danger' | 'info' | 'outline';

export const ORDER_STATUS: Record<OrderStatus, { label: string; tone: BadgeTone }> = {
  pending: { label: 'À confirmer', tone: 'warning' },
  confirmed: { label: 'Confirmée', tone: 'info' },
  preparing: { label: 'En préparation', tone: 'info' },
  ready: { label: 'Prête pour le livreur', tone: 'info' },
  picked_up: { label: 'Récupérée', tone: 'info' },
  delivered: { label: 'Livrée', tone: 'success' },
  cancelled: { label: 'Annulée', tone: 'danger' },
};

export const DELIVERY_STATUS: Record<DeliveryStatus, { label: string; tone: BadgeTone }> = {
  pending: { label: 'En attente', tone: 'default' },
  searching_driver: { label: 'Recherche de livreur', tone: 'warning' },
  driver_assigned: { label: 'Livreur assigné', tone: 'info' },
  driver_arriving: { label: 'Livreur en approche', tone: 'info' },
  picked_up: { label: 'Colis récupéré', tone: 'info' },
  in_transit: { label: 'En route', tone: 'info' },
  delivered: { label: 'Livré', tone: 'success' },
  cancelled: { label: 'Annulée', tone: 'danger' },
  failed: { label: 'Échec', tone: 'danger' },
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  cash: 'Paiement à la livraison',
  mobile_money: 'Mobile Money',
};

export const PAYMENT_STATUS: Record<PaymentStatus, { label: string; tone: BadgeTone }> = {
  unpaid: { label: 'Non payé', tone: 'warning' },
  paid: { label: 'Payé', tone: 'success' },
  refunded: { label: 'À rembourser', tone: 'danger' },
};

export const ACTIVE_DELIVERY_STATUSES: DeliveryStatus[] = [
  'driver_assigned',
  'driver_arriving',
  'picked_up',
  'in_transit',
];
export const WAITING_DELIVERY_STATUSES: DeliveryStatus[] = ['pending', 'searching_driver'];
export const FINAL_DELIVERY_STATUSES: DeliveryStatus[] = ['delivered', 'cancelled', 'failed'];

export type Actor = 'seller' | 'customer' | 'driver' | 'sender' | 'admin';

const ORDER_TRANSITIONS: Record<'seller' | 'customer', [OrderStatus, OrderStatus][]> = {
  seller: [
    ['pending', 'confirmed'],
    ['pending', 'cancelled'],
    ['confirmed', 'preparing'],
    ['confirmed', 'cancelled'],
    ['preparing', 'ready'],
    ['preparing', 'cancelled'],
  ],
  customer: [['pending', 'cancelled']],
};

const DRIVER_TRANSITIONS: [DeliveryStatus, DeliveryStatus][] = [
  ['driver_assigned', 'driver_arriving'],
  ['driver_assigned', 'picked_up'],
  ['driver_arriving', 'picked_up'],
  ['picked_up', 'in_transit'],
  ['picked_up', 'delivered'],
  ['picked_up', 'failed'],
  ['in_transit', 'delivered'],
  ['in_transit', 'failed'],
];

export function canTransitionOrder(actor: Actor, from: OrderStatus, to: OrderStatus): boolean {
  if (actor === 'admin') return from !== to;
  if (actor === 'seller' || actor === 'customer') {
    return ORDER_TRANSITIONS[actor].some(([a, b]) => a === from && b === to);
  }
  return false;
}

export function canTransitionDelivery(actor: Actor, from: DeliveryStatus, to: DeliveryStatus): boolean {
  if (from === to) return false;
  if (actor === 'admin') return true;
  if (FINAL_DELIVERY_STATUSES.includes(from)) return false;
  if (actor === 'driver') return DRIVER_TRANSITIONS.some(([a, b]) => a === from && b === to);
  if (actor === 'sender') return to === 'cancelled' && WAITING_DELIVERY_STATUSES.includes(from);
  return false;
}

export interface OrderAction {
  status: OrderStatus;
  label: string;
  tone: 'primary' | 'danger' | 'outline';
}

/** Actions proposées au vendeur selon l'état de la commande. */
export function sellerOrderActions(order: {
  status: OrderStatus;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
}): { actions: OrderAction[]; hint?: string } {
  switch (order.status) {
    case 'pending':
      if (order.payment_method === 'mobile_money' && order.payment_status !== 'paid') {
        return {
          actions: [{ status: 'cancelled', label: 'Refuser', tone: 'danger' }],
          hint: 'En attente du paiement Mobile Money du client.',
        };
      }
      return {
        actions: [
          { status: 'confirmed', label: 'Accepter la commande', tone: 'primary' },
          { status: 'cancelled', label: 'Refuser', tone: 'danger' },
        ],
      };
    case 'confirmed':
      return {
        actions: [
          { status: 'preparing', label: 'Lancer la préparation', tone: 'primary' },
          { status: 'cancelled', label: 'Annuler', tone: 'danger' },
        ],
      };
    case 'preparing':
      return {
        actions: [
          { status: 'ready', label: 'Prête : appeler un livreur', tone: 'primary' },
          { status: 'cancelled', label: 'Annuler', tone: 'danger' },
        ],
      };
    case 'ready':
      return { actions: [], hint: 'Un livreur va récupérer la commande.' };
    case 'picked_up':
      return { actions: [], hint: 'Le livreur est en route vers le client.' };
    default:
      return { actions: [] };
  }
}

export interface DeliveryAction {
  status: DeliveryStatus;
  label: string;
}

/** Prochaine étape pour le livreur. */
export function driverNextActions(status: DeliveryStatus): DeliveryAction[] {
  switch (status) {
    case 'driver_assigned':
      return [
        { status: 'driver_arriving', label: 'Je me dirige vers le point de départ' },
        { status: 'picked_up', label: 'J’ai récupéré le colis' },
      ];
    case 'driver_arriving':
      return [{ status: 'picked_up', label: 'J’ai récupéré le colis' }];
    case 'picked_up':
      return [
        { status: 'in_transit', label: 'Je pars vers le client' },
        { status: 'delivered', label: 'Colis remis au client' },
      ];
    case 'in_transit':
      return [
        { status: 'delivered', label: 'Colis remis au client' },
        { status: 'failed', label: 'Remise impossible' },
      ];
    default:
      return [];
  }
}

// ---------------------------------------------------------------------------
// Tarification (identique à compute_delivery_fee côté SQL)
// ---------------------------------------------------------------------------

export const DEFAULT_PRICING: Pick<
  DeliverySettings,
  'base_fee' | 'price_per_km' | 'min_fee' | 'platform_fee_percent' | 'fallback_distance_km'
> = {
  base_fee: 500,
  price_per_km: 150,
  min_fee: 500,
  platform_fee_percent: 15,
  fallback_distance_km: 3,
};

export function pricingDistance(
  pickup: { lat?: number | null; lng?: number | null },
  dest: { lat?: number | null; lng?: number | null },
  fallbackKm = DEFAULT_PRICING.fallback_distance_km
): number {
  if (pickup.lat != null && pickup.lng != null && dest.lat != null && dest.lng != null) {
    return calculateDistanceKm(
      { lat: pickup.lat, lng: pickup.lng },
      { lat: dest.lat, lng: dest.lng }
    );
  }
  return fallbackKm;
}

export function feeForDistance(
  distanceKm: number,
  s: Pick<DeliverySettings, 'base_fee' | 'price_per_km' | 'min_fee'>
): number {
  const raw = Math.max(Number(s.base_fee) + distanceKm * Number(s.price_per_km), Number(s.min_fee));
  return Math.ceil(raw / 50) * 50;
}

export function splitDeliveryFee(fee: number, platformPercent: number) {
  const platform = Math.round((fee * platformPercent) / 100);
  return { platform, driver: fee - platform };
}
