import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { orderService } from '../../services/orderService';
import { Order } from '../../types/database.types';
import { formatCurrency, formatDate } from '../../lib/utils';
import { EmptyState } from '../../components/ui/EmptyState';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ShoppingBag, ArrowRight, Package } from 'lucide-react';

export const MyOrdersPage: React.FC = () => {
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?.id) {
      orderService.getCustomerOrders(user.id).then((data) => {
        setOrders(data);
        setLoading(false);
      });
    } else {
      setLoading(false);
    }
  }, [user?.id]);

  if (!user) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-4">
        <p className="text-sm text-slate-500">Connectez-vous pour consulter vos commandes.</p>
        <Link to="/login">
          <Button variant="primary" size="sm">Connexion</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-left space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Mes Commandes</h1>
        <p className="text-xs text-slate-500 mt-0.5">Historique de vos achats marketplace.</p>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="Aucune commande pour le moment"
          description="Vos commandes marketplace apparaîtront ici dès votre premier achat."
          actionLabel="Explorer la marketplace"
          onAction={() => (window.location.href = '/marketplace')}
        />
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div
              key={order.id}
              className="p-5 rounded-2xl border border-slate-200 bg-white shadow-xs space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="space-y-0.5">
                  <span className="text-xs font-mono font-bold text-slate-900">
                    Commande #{order.id.slice(0, 8)}
                  </span>
                  <p className="text-[11px] text-slate-500">{formatDate(order.created_at)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={order.status === 'delivered' ? 'success' : 'default'}>
                    {order.status}
                  </Badge>
                  <span className="text-sm font-bold text-slate-900">
                    {formatCurrency(order.total, order.currency)}
                  </span>
                </div>
              </div>

              {/* Items summary */}
              <div className="space-y-1 text-xs text-slate-600">
                {order.items?.map((item) => (
                  <div key={item.id} className="flex justify-between">
                    <span>
                      {item.quantity}x {item.product_name}
                    </span>
                    <span className="font-medium text-slate-800">
                      {formatCurrency(item.unit_price * item.quantity, order.currency)}
                    </span>
                  </div>
                ))}
              </div>

              {order.delivery_id && (
                <div className="pt-2 border-t border-slate-100 flex justify-end">
                  <Link to={`/tracking`}>
                    <Button variant="ghost" size="sm" className="text-xs">
                      <Package className="w-3.5 h-3.5 text-emerald-600" />
                      Suivre la livraison
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Button>
                  </Link>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
