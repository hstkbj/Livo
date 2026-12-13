import { supabase, isSupabaseConfigured } from './supabaseClient';
import { localDb } from './localDb';
import { Product, Category } from '../types/database.types';

export const productService = {
  async getCategories(): Promise<Category[]> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .order('name');

      if (error) throw new Error(error.message);
      return data || [];
    }
    return localDb.getCategories();
  },

  async getAllProducts(filters?: {
    categoryId?: string;
    searchQuery?: string;
    storeId?: string;
  }): Promise<Product[]> {
    if (isSupabaseConfigured()) {
      let query = supabase
        .from('products')
        .select('*, store:stores(*), category:categories(*)')
        .eq('status', 'published');

      if (filters?.categoryId) {
        query = query.eq('category_id', filters.categoryId);
      }
      if (filters?.storeId) {
        query = query.eq('store_id', filters.storeId);
      }
      if (filters?.searchQuery) {
        query = query.ilike('name', `%${filters.searchQuery}%`);
      }

      const { data, error } = await query.order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return data || [];
    }

    let list = localDb.getProducts().filter((p) => p.status === 'published');
    const stores = localDb.getStores();
    const categories = localDb.getCategories();

    if (filters?.categoryId) {
      list = list.filter((p) => p.category_id === filters.categoryId);
    }
    if (filters?.storeId) {
      list = list.filter((p) => p.store_id === filters.storeId);
    }
    if (filters?.searchQuery) {
      const term = filters.searchQuery.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(term) ||
          p.description?.toLowerCase().includes(term)
      );
    }

    return list.map((p) => ({
      ...p,
      store: stores.find((s) => s.id === p.store_id),
      category: categories.find((c) => c.id === p.category_id),
    }));
  },

  async getStoreProducts(storeId: string): Promise<Product[]> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('products')
        .select('*, category:categories(*)')
        .eq('store_id', storeId)
        .order('created_at', { ascending: false });

      if (error) throw new Error(error.message);
      return data || [];
    }

    const categories = localDb.getCategories();
    return localDb
      .getProducts()
      .filter((p) => p.store_id === storeId)
      .map((p) => ({
        ...p,
        category: categories.find((c) => c.id === p.category_id),
      }));
  },

  // Alias
  async getProductsByStore(storeId: string): Promise<Product[]> {
    return productService.getStoreProducts(storeId);
  },

  async getProductBySlug(slug: string): Promise<Product | null> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('products')
        .select('*, store:stores(*), category:categories(*)')
        .eq('slug', slug)
        .maybeSingle();

      if (error) throw new Error(error.message);
      return data;
    }

    const prod = localDb.getProducts().find((p) => p.slug === slug);
    if (!prod) return null;
    return {
      ...prod,
      store: localDb.getStores().find((s) => s.id === prod.store_id),
      category: localDb.getCategories().find((c) => c.id === prod.category_id),
    };
  },

  async createProduct(
    arg1:
      | string
      | {
          storeId?: string;
          store_id?: string;
          categoryId?: string;
          category_id?: string;
          name: string;
          description?: string;
          price: number;
          currency?: string;
          imageUrl?: string;
          image_url?: string;
          stock?: number;
          in_stock?: boolean;
        },
    arg2?: {
      name: string;
      description?: string;
      price: number;
      currency?: string;
      category_id?: string;
      image_url?: string;
      in_stock?: boolean;
    }
  ): Promise<Product> {
    let storeId = '';
    let name = '';
    let description = '';
    let price = 0;
    let currency = 'FCFA';
    let category_id: string | null = null;
    let image_url: string | null = null;
    let in_stock = true;

    if (typeof arg1 === 'string') {
      storeId = arg1;
      name = arg2?.name || '';
      description = arg2?.description || '';
      price = arg2?.price || 0;
      currency = arg2?.currency || 'FCFA';
      category_id = arg2?.category_id || null;
      image_url = arg2?.image_url || null;
      in_stock = arg2?.in_stock ?? true;
    } else {
      storeId = arg1.storeId || arg1.store_id || '';
      name = arg1.name;
      description = arg1.description || '';
      price = arg1.price;
      currency = arg1.currency || 'FCFA';
      category_id = arg1.categoryId || arg1.category_id || null;
      image_url = arg1.imageUrl || arg1.image_url || null;
      in_stock = arg1.in_stock ?? true;
    }

    const slug = name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') + `-${Date.now().toString().slice(-4)}`;

    if (isSupabaseConfigured()) {
      const { data: product, error } = await supabase
        .from('products')
        .insert({
          store_id: storeId,
          name,
          slug,
          description: description || null,
          price,
          currency,
          category_id,
          image_url,
          in_stock,
          status: 'published',
        })
        .select()
        .single();

      if (error) throw new Error(error.message);
      return product;
    }

    const newProduct: Product = {
      id: `prod_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      store_id: storeId,
      category_id,
      name,
      slug,
      description: description || null,
      price,
      currency,
      image_url,
      status: 'published',
      in_stock,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    return localDb.saveProduct(newProduct);
  },

  async updateProduct(productId: string, updates: Partial<Product>): Promise<Product> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('products')
        .update(updates)
        .eq('id', productId)
        .select()
        .single();

      if (error) throw new Error(error.message);
      return data;
    }

    const p = localDb.getProducts().find((item) => item.id === productId);
    if (!p) throw new Error('Produit introuvable.');
    return localDb.saveProduct({ ...p, ...updates, updated_at: new Date().toISOString() });
  },

  async deleteProduct(productId: string): Promise<void> {
    if (isSupabaseConfigured()) {
      const { error } = await supabase.from('products').delete().eq('id', productId);
      if (error) throw new Error(error.message);
      return;
    }
    localDb.deleteProduct(productId);
  },
};
