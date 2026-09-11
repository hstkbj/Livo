import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { productService } from '../../services/productService';
import { storeService } from '../../services/storeService';
import { Product, Category, Store } from '../../types/database.types';
import { useCart } from '../../contexts/CartContext';
import { formatCurrency } from '../../lib/utils';
import { EmptyState } from '../../components/ui/EmptyState';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import {
  ShoppingBag,
  Search,
  Store as StoreIcon,
  Plus,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

export const MarketplacePage: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const { addItem } = useCart();

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [cats, prods, strs] = await Promise.all([
        productService.getCategories(),
        productService.getAllProducts({
          categoryId: selectedCategory || undefined,
          searchQuery: searchQuery || undefined,
        }),
        storeService.getAllStores(),
      ]);
      setCategories(cats);
      setProducts(prods);
      setStores(strs);
    } catch (err) {
      console.error('Marketplace fetch error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedCategory]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadData();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-left space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold mb-2 border border-emerald-200">
            <ShoppingBag className="w-3.5 h-3.5 text-emerald-600" />
            Commerces & Boutiques locales
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Marketplace Bénin
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Achetez directement chez vos commerçants locaux et faites-vous livrer en quelques minutes.
          </p>
        </div>

        <Link to="/seller/dashboard">
          <Button variant="outline" size="sm">
            <StoreIcon className="w-4 h-4 text-emerald-600" />
            Espace Vendeur
          </Button>
        </Link>
      </div>

      {/* Search & Categories Filter */}
      <div className="space-y-4">
        <form onSubmit={handleSearchSubmit} className="flex gap-2 max-w-lg">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un produit, une marque..."
              className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
          <Button type="submit" variant="primary" size="md">
            Rechercher
          </Button>
        </form>

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          <button
            onClick={() => setSelectedCategory(null)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors border ${
              selectedCategory === null
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            Tous les articles
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors border ${
                selectedCategory === cat.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Stores Horizontal Carousel if any exist */}
      {stores.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
            Boutiques partenaires
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {stores.map((store) => (
              <Link
                key={store.id}
                to={`/store/${store.slug}`}
                className="p-4 rounded-2xl border border-slate-200 bg-white hover:border-slate-300 transition-shadow shadow-xs flex items-center gap-3"
              >
                <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center font-bold text-slate-700 shrink-0">
                  <StoreIcon className="w-5 h-5 text-emerald-600" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">{store.name}</p>
                  <p className="text-[11px] text-slate-500 truncate">{store.city}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Products Grid */}
      <div>
        <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-4">
          Articles disponibles
        </h2>

        {isLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-64 rounded-2xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="Aucun produit pour le moment"
            description="Les produits publiés par les commerçants locaux apparaîtront ici dès leur enregistrement."
            actionLabel="Ouvrir une boutique et publier un produit"
            onAction={() => (window.location.href = '/seller/dashboard')}
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {products.map((product) => (
              <div
                key={product.id}
                className="group rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
              >
                <Link to={`/product/${product.slug}`} className="block">
                  <div className="aspect-square bg-slate-100 relative overflow-hidden flex items-center justify-center">
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-slate-400">
                        <ShoppingBag className="w-10 h-10 stroke-[1.2]" />
                        <span className="text-[10px] mt-1 font-medium">Livo Marketplace</span>
                      </div>
                    )}
                  </div>
                  <div className="p-3.5 space-y-1">
                    <p className="text-[11px] font-medium text-slate-500 truncate">
                      {product.store?.name || 'Boutique locale'}
                    </p>
                    <h3 className="text-xs font-semibold text-slate-900 truncate">
                      {product.name}
                    </h3>
                    <p className="text-sm font-bold text-emerald-700">
                      {formatCurrency(product.price, product.currency)}
                    </p>
                  </div>
                </Link>

                <div className="p-3.5 pt-0">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full text-xs"
                    onClick={() => addItem(product)}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Ajouter au panier
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
