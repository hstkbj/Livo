import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { storeService } from '../../services/storeService';
import { productService } from '../../services/productService';
import { Store, Product, Category } from '../../types/database.types';
import { formatCurrency } from '../../lib/utils';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  Boxes,
  Plus,
  X,
  Trash2,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react';

export const SellerProductsPage: React.FC = () => {
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  // New product form
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('1500');
  const [available, setAvailable] = useState(true);
  const [categoryId, setCategoryId] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadData = async () => {
    if (!user?.id) return;
    try {
      setLoading(true);
      const sellerStore = await storeService.getStoreByOwner(user.id);
      setStore(sellerStore);
      const cats = await productService.getCategories();
      setCategories(cats);
      if (cats.length > 0 && !categoryId) setCategoryId(cats[0].id);

      if (sellerStore) {
        const prods = await productService.getProductsByStore(sellerStore.id);
        setProducts(prods);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.id]);

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store?.id || !name.trim()) return;

    try {
      setIsSubmitting(true);
      await productService.createProduct({
        storeId: store.id,
        categoryId: categoryId || (categories[0]?.id ?? ''),
        name,
        description,
        price: parseFloat(price) || 0,
        in_stock: available,
        imageUrl: imageUrl.trim() || undefined,
      });

      setIsModalOpen(false);
      setName('');
      setDescription('');
      setImageUrl('');
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Erreur création produit');
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleAvailability = async (p: Product) => {
    await productService.updateProduct(p.id, { in_stock: !p.in_stock });
    loadData();
  };

  const handleDelete = async (productId: string) => {
    if (confirm('Supprimer ce produit du catalogue ?')) {
      await productService.deleteProduct(productId);
      loadData();
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-left space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            to="/seller/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Retour au Dashboard Vendeur
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">Catalogue des Produits</h1>
          <p className="text-xs text-slate-500">
            {store?.name} &bull; {products.length} articles répertoriés
          </p>
        </div>

        <Button variant="primary" size="md" onClick={() => setIsModalOpen(true)}>
          <Plus className="w-4 h-4" />
          Ajouter un produit
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 rounded-2xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <EmptyState
          icon={Boxes}
          title="Votre boutique n'a aucun produit"
          description="Publiez vos premiers articles pour qu'ils soient visibles sur la marketplace de votre ville."
          actionLabel="Ajouter un premier produit"
          onAction={() => setIsModalOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {products.map((p) => (
            <div
              key={p.id}
              className="p-4 rounded-2xl border border-slate-200 bg-white shadow-xs flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-14 h-14 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                  {p.image_url ? (
                    <img src={p.image_url} alt={p.name} className="w-full h-full object-cover" />
                  ) : (
                    <Boxes className="w-6 h-6 text-slate-400" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs font-bold text-slate-900 truncate">{p.name}</h3>
                  <p className="text-xs font-semibold text-emerald-700">
                    {formatCurrency(p.price, p.currency)}
                  </p>
                  <p className="text-xs text-slate-500">{p.in_stock ? "En stock" : "Épuisé"}</p>
                </div>
              </div>

              <button
                onClick={() => toggleAvailability(p)}
                className="text-xs font-medium underline underline-offset-2 text-slate-600 hover:text-ink whitespace-nowrap"
              >
                {p.in_stock ? 'Marquer épuisé' : 'Remettre en vente'}
              </button>
              <button
                onClick={() => handleDelete(p.id)}
                className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                title="Supprimer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Add Product Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-3xl p-6 sm:p-8 shadow-2xl space-y-4 text-left">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Ajouter un nouveau produit</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateProduct} className="space-y-4">
              <Input
                label="Nom du produit"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Savon artisanal au Karité"
              />

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Catégorie</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-xs focus:ring-2 focus:ring-slate-900 focus:outline-none"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Prix de vente (FCFA)"
                  required
                  type="number"
                  min="50"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                />
                <label className="flex items-end gap-2 pb-3 text-sm font-medium text-slate-700">
                  <input type="checkbox" className="w-4 h-4 accent-ink" checked={available} onChange={(e) => setAvailable(e.target.checked)} />
                  Disponible à la vente
                </label>
              </div>

              <Input
                label="URL de l'image (optionnel)"
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://..."
              />

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Détails du produit..."
                  className="w-full rounded-lg border border-slate-300 p-2 text-xs focus:ring-2 focus:ring-slate-900 focus:outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
                  Annuler
                </Button>
                <Button type="submit" variant="primary" isLoading={isSubmitting}>
                  Publier l'article
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
