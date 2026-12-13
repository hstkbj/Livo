import { supabase, isSupabaseConfigured } from './supabaseClient';
import { localDb } from './localDb';
import { Store } from '../types/database.types';

export const storeService = {
  async getAllStores(): Promise<Store[]> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('stores')
        .select('*')
        .eq('status', 'active')
        .order('created_at', { ascending: false });

      if (error) throw new Error(error.message);
      return data || [];
    }
    return localDb.getStores().filter((s) => s.status === 'active');
  },

  async getStoreByOwner(ownerId: string): Promise<Store | null> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('stores')
        .select('*')
        .eq('owner_id', ownerId)
        .maybeSingle();

      if (error) throw new Error(error.message);
      return data;
    }
    return localDb.getStores().find((s) => s.owner_id === ownerId) || null;
  },

  async getStoreBySlug(slug: string): Promise<Store | null> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('stores')
        .select('*')
        .eq('slug', slug)
        .maybeSingle();

      if (error) throw new Error(error.message);
      return data;
    }
    return localDb.getStores().find((s) => s.slug === slug) || null;
  },

  async createStore(
    arg1:
      | string
      | {
          ownerId?: string;
          owner_id?: string;
          name: string;
          description?: string;
          phone?: string;
          address?: string;
          city?: string;
          logoUrl?: string;
          logo_url?: string;
          coverUrl?: string;
          cover_url?: string;
        },
    arg2?: {
      name: string;
      description?: string;
      phone?: string;
      address?: string;
      city?: string;
      logo_url?: string;
      cover_url?: string;
    }
  ): Promise<Store> {
    let ownerId = '';
    let name = '';
    let description: string | undefined;
    let phone: string | undefined;
    let address: string | undefined;
    let city = 'Cotonou';
    let logo_url: string | undefined;
    let cover_url: string | undefined;

    if (typeof arg1 === 'string') {
      ownerId = arg1;
      name = arg2?.name || '';
      description = arg2?.description;
      phone = arg2?.phone;
      address = arg2?.address;
      city = arg2?.city || 'Cotonou';
      logo_url = arg2?.logo_url;
      cover_url = arg2?.cover_url;
    } else {
      ownerId = arg1.ownerId || arg1.owner_id || '';
      name = arg1.name;
      description = arg1.description;
      phone = arg1.phone;
      address = arg1.address;
      city = arg1.city || 'Cotonou';
      logo_url = arg1.logoUrl || arg1.logo_url;
      cover_url = arg1.coverUrl || arg1.cover_url;
    }

    const slug = name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') + `-${Date.now().toString().slice(-4)}`;

    if (isSupabaseConfigured()) {
      const { data: store, error } = await supabase
        .from('stores')
        .insert({
          owner_id: ownerId,
          name,
          slug,
          description: description || null,
          phone: phone || null,
          address: address || null,
          city,
          logo_url: logo_url || null,
          cover_url: cover_url || null,
          // Une nouvelle boutique est visible après validation par l'administration
          status: 'pending',
        })
        .select()
        .single();

      if (error) throw new Error(error.message);
      return store;
    }

    const newStore: Store = {
      id: `store_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      owner_id: ownerId,
      name,
      slug,
      description: description || null,
      phone: phone || null,
      address: address || null,
      city,
      latitude: 6.3703,
      longitude: 2.3912,
      logo_url: logo_url || null,
      cover_url: cover_url || null,
      status: 'active',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    return localDb.saveStore(newStore);
  },

  async updateStore(storeId: string, updates: Partial<Store>): Promise<Store> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('stores')
        .update(updates)
        .eq('id', storeId)
        .select()
        .single();

      if (error) throw new Error(error.message);
      return data;
    }

    const store = localDb.getStores().find((s) => s.id === storeId);
    if (!store) throw new Error('Boutique introuvable.');
    return localDb.saveStore({ ...store, ...updates, updated_at: new Date().toISOString() });
  },
};
