import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { storeService } from '../../services/storeService';
import { orderService } from '../../services/orderService';
import { Store, Order, OrderStatus } from '../../types/database.types';
import { formatCurrency, formatDate } from '../../lib/utils';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { ClipboardList, ArrowLeft, Phone, MapPin, Package } from 'lucide-react';

export const SellerOrdersPage: React.FC = () => {
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOrders = async () => {
    if (!user?.id) return;
    try {
      setLoading(true);
      const sellerStore = await storeService.getStoreByOwner(user.id);
      setStore(sellerStore);
      if (sellerStore) {
        const ords = await orderService.getStoreOrders(sellerStore.id);
        setOrders(ords);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, [user?.id]);

  const handleStatusChange = async (orderId: string, newStatus: OrderStatus) => {
    await orderService.updateOrderStatus(orderId, newStatus);
    loadOrders();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-left space-y-6">
      <div>
        <Link
          to="/seller/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 mb-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Retour au Dashboard Vendeur
        </Link>
        <h1 className="text-2xl font-bold text-slate-900">Commandes Clients</h1>
        <p className="text-xs text-slate-500">{store?.name} &bull; {orders.length} commandes enregistrées</p>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="h-36 rounded-2xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="Aucune commande reçue"
          description="Les commandes passées par vos clients apparaîtront ici pour traitement et préparation."
        />
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div
              key={order.id}
              className="p-5 rounded-2xl border border-slate-200 bg-white shadow-xs space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="space-y-0.5">
                  <span className="font-mono text-xs font-bold text-slate-900">
                    Commande #{order.id.slice(0, 8)}
                  </span>
                  <p className="text-[11px] text-slate-400">{formatDate(order.created_at)}</p>
                </div>

                <div className="flex items-center gap-3">
                  <Badge variant={order.status === 'delivered' ? 'success' : 'default'}>
                    {order.status}
                  </Badge>
                  <span className="text-sm font-bold text-slate-900">
                    {formatCurrency(order.total, order.currency)}
                  </span>
                </div>
              </div>

              {/* Customer and Delivery information */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 space-y-1">
                  <p className="font-semibold text-slate-900">Destinataire</p>
                  <p className="text-slate-600">{order.shipping_name}</p>
                  <p className="text-slate-500 flex items-center gap-1">
                    <Phone className="w-3 h-3" />
                    {order.shipping_phone}
                  </p>
                  <p className="text-slate-500 flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    {order.shipping_address}
                  </p>
                </div>

                {/* Items in order */}
                <div className="p-3 rounded-xl bg-slate-50 space-y-1">
                  <p className="font-semibold text-slate-900">Articles</p>
                  <div className="divide-y divide-slate-200/50">
                    {order.items?.map((item) => (
                      <div key={item.id} className="py-1 flex justify-between">
                        <span>{item.quantity}x {item.product_name}</span>
                        <span className="font-medium text-slate-800">
                          {formatCurrency(item.unit_price * item.quantity, order.currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Status Update Actions */}
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-700">Changer état:</span>
                  <select
                    value={order.status}
                    onChange={(e) => handleStatusChange(order.id, e.target.value as OrderStatus)}
                    className="h-9 px-3 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none"
                  >
                    <option value="pending">En attente (pending)</option>
                    <option value="confirmed">Confirmée (confirmed)</option>
                    <option value="preparing">En préparation (preparing)</option>
                    <option value="ready_for_pickup">Prête pour le livreur (ready_for_pickup)</option>
                    <option value="delivered">Livrée (delivered)</option>
                    <option value="cancelled">Annulée (cancelled)</option>
                  </select>
                </div>

                {order.delivery_id && (
                  <Link to="/tracking">
                    <Button variant="ghost" size="sm" className="text-xs">
                      <Package className="w-3.5 h-3.5 text-emerald-600" />
                      Voir la mission de livraison
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
