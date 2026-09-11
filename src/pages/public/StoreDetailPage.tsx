import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { storeService } from '../../services/storeService';
import { productService } from '../../services/productService';
import { Store, Product } from '../../types/database.types';
import { useCart } from '../../contexts/CartContext';
import { formatCurrency } from '../../lib/utils';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  Store as StoreIcon,
  MapPin,
  Phone,
  ArrowLeft,
  Plus,
  ShoppingBag,
} from 'lucide-react';

export const StoreDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [store, setStore] = useState<Store | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const { addItem } = useCart();

  useEffect(() => {
    if (slug) {
      setIsLoading(true);
      storeService.getStoreBySlug(slug).then(async (s) => {
        setStore(s);
        if (s) {
          const prods = await productService.getProductsByStore(s.id);
          setProducts(prods);
        }
        setIsLoading(false);
      });
    }
  }, [slug]);

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center">
        <div className="h-64 rounded-2xl bg-slate-100 animate-pulse" />
      </div>
    );
  }

  if (!store) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-sm text-slate-500">Boutique introuvable.</p>
        <Link to="/marketplace">
          <Button variant="primary" size="sm">
            Retour à la marketplace
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-left space-y-8">
      <Link
        to="/marketplace"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="w-4 h-4" />
        Retour à la marketplace
      </Link>

      {/* Store Header Banner */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-slate-900 text-white flex items-center justify-center font-bold text-2xl shrink-0">
            <StoreIcon className="w-8 h-8 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{store.name}</h1>
            <p className="text-xs text-slate-500 mt-1 max-w-xl leading-relaxed">
              {store.description || 'Commerçant vérifié sur Livo Bénin.'}
            </p>
            <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-slate-600">
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                {store.city} &bull; {store.address}
              </span>
              {store.phone && (
                <span className="flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  {store.phone}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Products list */}
      <div>
        <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4">
          Rayons de la boutique ({products.length})
        </h2>

        {products.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="Aucun article publié pour le moment"
            description="Cette boutique n'a pas encore ajouté de produit à son inventaire."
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
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    ) : (
                      <ShoppingBag className="w-10 h-10 text-slate-300 stroke-[1.2]" />
                    )}
                  </div>
                  <div className="p-3.5 space-y-1">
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
