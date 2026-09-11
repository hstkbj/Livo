import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { storeService } from '../../services/storeService';
import { productService } from '../../services/productService';
import { orderService } from '../../services/orderService';
import { Store, Product, Order } from '../../types/database.types';
import { formatCurrency, formatDate } from '../../lib/utils';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  Store as StoreIcon,
  Boxes,
  ClipboardList,
  TrendingUp,
  Plus,
  ArrowRight,
  Settings,
} from 'lucide-react';

export const SellerDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  // New store form state if seller doesn't have a store yet
  const [newStoreName, setNewStoreName] = useState('');
  const [newStoreCity, setNewStoreCity] = useState('Cotonou');
  const [newStoreAddress, setNewStoreAddress] = useState('');
  const [newStorePhone, setNewStorePhone] = useState(user?.phone || '+229 ');
  const [creatingStore, setCreatingStore] = useState(false);

  const loadSellerData = async () => {
    if (!user?.id) return;
    try {
      setLoading(true);
      const sellerStore = await storeService.getStoreByOwner(user.id);
      setStore(sellerStore);

      if (sellerStore) {
        const [prods, ords] = await Promise.all([
          productService.getProductsByStore(sellerStore.id),
          orderService.getStoreOrders(sellerStore.id),
        ]);
        setProducts(prods);
        setOrders(ords);
      }
    } catch (err) {
      console.error('Seller data load error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSellerData();
  }, [user?.id]);

  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id || !newStoreName.trim()) return;

    try {
      setCreatingStore(true);
      const created = await storeService.createStore({
        ownerId: user.id,
        name: newStoreName,
        city: newStoreCity,
        address: newStoreAddress,
        phone: newStorePhone,
      });
      setStore(created);
    } catch (err: any) {
      alert(err.message || 'Erreur lors de la création de la boutique');
    } finally {
      setCreatingStore(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-4">
        <p className="text-sm text-slate-500">Connectez-vous pour accéder à votre espace vendeur.</p>
        <Link to="/login">
          <Button variant="primary" size="sm">Connexion</Button>
        </Link>
      </div>
    );
  }

  // If user does not have a store yet, display Store Creation Onboarding
  if (!store && !loading) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12 text-left space-y-6">
        <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
              <StoreIcon className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Ouvrez votre boutique sur Livo</h1>
            <p className="text-xs text-slate-500">
              Commencez à vendre vos produits aux clients locaux avec un service de livraison intégré.
            </p>
          </div>

          <form onSubmit={handleCreateStore} className="space-y-4">
            <div className="space-y-1.5 text-left">
              <label className="text-xs font-semibold text-slate-700">Nom de votre commerce</label>
              <input
                required
                type="text"
                value={newStoreName}
                onChange={(e) => setNewStoreName(e.target.value)}
                placeholder="Ex: Épicerie Moderne du Littoral"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-slate-900 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5 text-left">
                <label className="text-xs font-semibold text-slate-700">Ville</label>
                <select
                  value={newStoreCity}
                  onChange={(e) => setNewStoreCity(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-slate-900 focus:outline-none"
                >
                  <option value="Cotonou">Cotonou</option>
                  <option value="Abomey-Calavi">Abomey-Calavi</option>
                  <option value="Porto-Novo">Porto-Novo</option>
                  <option value="Ouidah">Ouidah</option>
                  <option value="Parakou">Parakou</option>
                </select>
              </div>

              <div className="space-y-1.5 text-left">
                <label className="text-xs font-semibold text-slate-700">Téléphone professionnel</label>
                <input
                  required
                  type="tel"
                  value={newStorePhone}
                  onChange={(e) => setNewStorePhone(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-slate-900 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5 text-left">
              <label className="text-xs font-semibold text-slate-700">Adresse / Quartier de la boutique</label>
              <input
                required
                type="text"
                value={newStoreAddress}
                onChange={(e) => setNewStoreAddress(e.target.value)}
                placeholder="Ex: Haie Vive, rue du Bénin Marina"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-slate-900 focus:outline-none"
              />
            </div>

            <Button
              type="submit"
              variant="secondary"
              size="lg"
              className="w-full"
              isLoading={creatingStore}
            >
              Créer ma boutique maintenant
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>
        </div>
      </div>
    );
  }

  // Calculate real revenue from delivered/completed orders
  const totalRevenue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + Number(o.subtotal || o.total), 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-left space-y-8">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold mb-2 border border-emerald-200">
            <StoreIcon className="w-3.5 h-3.5 text-emerald-600" />
            Espace Vendeur
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            {store?.name || 'Ma Boutique'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {store?.city} &bull; {store?.address}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link to="/seller/products">
            <Button variant="primary" size="sm">
              <Plus className="w-4 h-4" />
              Nouveau produit
            </Button>
          </Link>
          <Link to="/seller/store">
            <Button variant="outline" size="sm">
              <Settings className="w-4 h-4" />
              Paramètres
            </Button>
          </Link>
        </div>
      </div>

      {/* Real Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Chiffre d'affaires</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">
            {formatCurrency(totalRevenue)}
          </p>
          <p className="text-[11px] text-slate-400">Total des commandes non-annulées</p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Commandes reçues</span>
            <ClipboardList className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">{orders.length}</p>
          <p className="text-[11px] text-slate-400">Commandes clients au total</p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Articles au catalogue</span>
            <Boxes className="w-4 h-4 text-purple-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">{products.length}</p>
          <p className="text-[11px] text-slate-400">Produits répertoriés</p>
        </div>
      </div>

      {/* Recent Orders Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
            Dernières commandes clients
          </h2>
          <Link to="/seller/orders" className="text-xs font-semibold text-emerald-700 hover:underline">
            Gérer toutes les commandes
          </Link>
        </div>

        {orders.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="Aucune commande pour le moment"
            description="Vos commandes clients apparaîtront ici dès qu'un utilisateur achètera dans votre boutique."
          />
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="divide-y divide-slate-100">
              {orders.slice(0, 5).map((order) => (
                <div key={order.id} className="p-4 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <span className="font-mono font-bold text-slate-900">
                      #{order.id.slice(0, 8)}
                    </span>
                    <p className="text-slate-500 mt-0.5">
                      Client: {order.shipping_name} &bull; {order.shipping_address}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={order.status === 'delivered' ? 'success' : 'default'}>
                      {order.status}
                    </Badge>
                    <span className="font-bold text-slate-900">
                      {formatCurrency(order.total, order.currency)}
                    </span>
                    <Link to="/seller/orders">
                      <Button variant="ghost" size="sm" className="text-xs">
                        Gérer
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
