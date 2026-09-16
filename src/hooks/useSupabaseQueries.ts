import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { supabase, isSupabaseConfigured } from '../services/supabaseClient';
import { storeService } from '../services/storeService';
import { productService } from '../services/productService';
import { orderService } from '../services/orderService';
import { deliveryService } from '../services/deliveryService';
import { Store, Product, Order, Delivery } from '../types/database.types';

/**
 * ============================================================================
 * EXEMPLES DE HOOKS REACT QUERY AVEC SUPABASE POUR LIVO
 * ============================================================================
 * Ces hooks illustrent la synergie entre TanStack React Query v5 et Supabase :
 * 1. Mise en cache automatique en mémoire
 * 2. Déduplication des requêtes réseau
 * 3. Invalidation et rechargement intelligent après mutations
 * 4. Synchronisation temps réel avec Supabase Postgres Changes
 */

// ==========================================
// 1. BOUTIQUES (STORES)
// ==========================================

export const STORES_QUERY_KEY = ['stores'];

/**
 * Récupère la liste des boutiques actives
 */
export function useStoresQuery() {
  return useQuery<Store[]>({
    queryKey: STORES_QUERY_KEY,
    queryFn: () => storeService.getAllStores(),
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}

/**
 * Récupère le détail d'une boutique par son slug
 */
export function useStoreBySlugQuery(slug: string | undefined) {
  return useQuery<Store | null>({
    queryKey: ['store', slug],
    queryFn: () => (slug ? storeService.getStoreBySlug(slug) : null),
    enabled: Boolean(slug),
  });
}

// ==========================================
// 2. PRODUITS (PRODUCTS)
// ==========================================

export const PRODUCTS_QUERY_KEY = ['products'];

/**
 * Récupère la liste des produits (optionnellement filtrés par boutique)
 */
export function useProductsQuery(storeId?: string) {
  return useQuery<Product[]>({
    queryKey: storeId ? ['products', { storeId }] : PRODUCTS_QUERY_KEY,
    queryFn: () =>
      storeId
        ? productService.getProductsByStore(storeId)
        : productService.getAllProducts(),
    staleTime: 1000 * 60 * 3,
  });
}

// ==========================================
// 3. COMMANDES (ORDERS)
// ==========================================

export const ORDERS_QUERY_KEY = ['orders'];

/**
 * Récupère l'historique des commandes d'un utilisateur
 */
export function useUserOrdersQuery(userId: string | undefined) {
  return useQuery<Order[]>({
    queryKey: ['orders', { userId }],
    queryFn: () => (userId ? orderService.getCustomerOrders(userId) : []),
    enabled: Boolean(userId),
  });
}

/**
 * Mutation pour créer une nouvelle commande avec invalidation du cache
 */
export function useCreateOrderMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (orderPayload: Parameters<typeof orderService.createOrder>[0]) =>
      orderService.createOrder(orderPayload),
    onSuccess: (newOrder) => {
      // Invalider les commandes de l'utilisateur pour forcer le rafraîchissement
      queryClient.invalidateQueries({ queryKey: ORDERS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ['deliveries'] });
      return newOrder;
    },
  });
}

// ==========================================
// 4. LIVRAISONS & SUIVI TEMPS RÉEL (DELIVERIES)
// ==========================================

export const DELIVERIES_QUERY_KEY = ['deliveries'];

/**
 * Récupère les livraisons (ex. tableau de bord livreur)
 */
export function useDeliveriesQuery(driverId?: string) {
  return useQuery<Delivery[]>({
    queryKey: driverId ? ['deliveries', { driverId }] : DELIVERIES_QUERY_KEY,
    queryFn: () =>
      driverId
        ? deliveryService.getDriverDeliveries(driverId)
        : deliveryService.getAvailableDeliveries(),
  });
}

/**
 * Hook combinant Supabase Realtime et React Query pour mettre à jour
 * automatiquement le cache dès qu'une livraison change de statut dans la BDD.
 */
export function useRealtimeDeliverySync(deliveryId: string | undefined) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!deliveryId || !isSupabaseConfigured()) return;

    // Abonnement au canal temps réel Supabase
    const channel = supabase
      .channel(`delivery_${deliveryId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'deliveries',
          filter: `id=eq.${deliveryId}`,
        },
        (payload) => {
          console.log('[Supabase Realtime] Livraison mise à jour:', payload);
          // Invalider la requête correspondante pour recharger la vue
          queryClient.invalidateQueries({ queryKey: ['delivery', deliveryId] });
          queryClient.invalidateQueries({ queryKey: DELIVERIES_QUERY_KEY });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [deliveryId, queryClient]);
}
