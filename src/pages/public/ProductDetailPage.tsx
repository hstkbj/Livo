import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { productService } from '../../services/productService';
import { Product } from '../../types/database.types';
import { useCart } from '../../contexts/CartContext';
import { formatCurrency } from '../../lib/utils';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import {
  ShoppingBag,
  Store,
  MapPin,
  ArrowLeft,
  Plus,
  Minus,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [added, setAdded] = useState(false);

  const { addItem } = useCart();

  useEffect(() => {
    if (slug) {
      setIsLoading(true);
      productService.getProductBySlug(slug).then((p) => {
        setProduct(p);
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

  if (!product) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-sm text-slate-500">Ce produit est introuvable ou n'est plus disponible.</p>
        <Link to="/marketplace">
          <Button variant="primary" size="sm">
            Retour à la marketplace
          </Button>
        </Link>
      </div>
    );
  }

  const handleAddToCart = () => {
    addItem(product, quantity);
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-left space-y-6">
      <Link
        to="/marketplace"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="w-4 h-4" />
        Retour aux articles
      </Link>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-xs">
        {/* Product Image */}
        <div className="aspect-square rounded-2xl bg-slate-100 overflow-hidden flex items-center justify-center border border-slate-200">
          {product.image_url ? (
            <img
              src={product.image_url}
              alt={product.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <ShoppingBag className="w-16 h-16 text-slate-300 stroke-[1.2]" />
          )}
        </div>

        {/* Info & Purchase */}
        <div className="flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            {product.category && (
              <Badge variant="default" className="text-[11px]">
                {product.category.name}
              </Badge>
            )}

            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 leading-tight">
              {product.name}
            </h1>

            <p className="text-2xl font-black text-emerald-700">
              {formatCurrency(product.price, product.currency)}
            </p>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed pt-2">
              {product.description || 'Aucune description spécifique fournie pour cet article.'}
            </p>
          </div>

          {/* Store Info Card */}
          {product.store && (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center font-bold text-slate-700">
                  <Store className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900">{product.store.name}</p>
                  <p className="text-[11px] text-slate-500 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-slate-400" />
                    {product.store.city} &bull; {product.store.address || 'Boutique locale'}
                  </p>
                </div>
              </div>
              <Link to={`/store/${product.store.slug}`}>
                <Button variant="ghost" size="sm" className="text-xs">
                  Voir boutique
                </Button>
              </Link>
            </div>
          )}

          {/* Quantity and Add to Cart */}
          <div className="space-y-3 pt-4 border-t border-slate-100">
            <div className="flex items-center gap-4">
              <span className="text-xs font-semibold text-slate-700">Quantité:</span>
              <div className="flex items-center border border-slate-300 rounded-lg overflow-hidden bg-white">
                <button
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-2 hover:bg-slate-100 text-slate-700"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-4 text-xs font-bold text-slate-900">{quantity}</span>
                <button
                  onClick={() => setQuantity((q) => q + 1)}
                  className="p-2 hover:bg-slate-100 text-slate-700"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <Button
              variant={added ? 'secondary' : 'primary'}
              size="lg"
              className="w-full"
              onClick={handleAddToCart}
            >
              {added ? (
                <>
                  <CheckCircle2 className="w-5 h-5" />
                  Ajouté au panier !
                </>
              ) : (
                <>
                  <ShoppingBag className="w-5 h-5" />
                  Ajouter au panier ({formatCurrency(product.price * quantity, product.currency)})
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
