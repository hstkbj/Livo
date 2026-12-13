import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardList, MapPin, Phone, Truck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { storeService } from '../../services/storeService';
import { orderService } from '../../services/orderService';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatCurrency, formatDate } from '../../lib/utils';
import {
  DELIVERY_STATUS, ORDER_STATUS, PAYMENT_METHOD_LABEL, PAYMENT_STATUS, sellerOrderActions,
} from '../../lib/workflow';
import type { OrderStatus } from '../../types/database.types';

type Filter = 'todo' | 'progress' | 'done';

export const SellerOrdersPage: React.FC = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<Filter>('todo');
  const [error, setError] = useState<string | null>(null);

  const { data: store } = useQuery({
    queryKey: ['seller', 'store', user?.id],
    queryFn: () => storeService.getStoreByOwner(user!.id),
    enabled: !!user?.id,
  });
  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['seller', 'orders', store?.id],
    queryFn: () => orderService.getStoreOrders(store!.id),
    enabled: !!store?.id,
    refetchInterval: 15000,
  });

  const change = useMutation({
    mutationFn: ({ id, status }: { id: string; status: OrderStatus }) => orderService.updateOrderStatus(id, status),
    onSuccess: () => { setError(null); qc.invalidateQueries({ queryKey: ['seller'] }); },
    onError: (e: unknown) => setError(e instanceof Error ? e.message : 'Action impossible'),
  });

  const groups: Record<Filter, OrderStatus[]> = {
    todo: ['pending', 'confirmed', 'preparing'],
    progress: ['ready', 'picked_up'],
    done: ['delivered', 'cancelled'],
  };
  const labels: Record<Filter, string> = { todo: 'À traiter', progress: 'En livraison', done: 'Terminées' };
  const shown = orders.filter((o) => groups[filter].includes(o.status));

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <Link to="/seller/dashboard" className="text-sm text-slate-500 hover:text-ink">← Tableau de bord</Link>
        <h1 className="font-display text-3xl font-semibold mt-1">Commandes</h1>
        {store && <p className="text-slate-600">{store.name}</p>}
      </div>

      <div className="flex gap-2 overflow-x-auto" role="tablist">
        {(Object.keys(groups) as Filter[]).map((f) => {
          const n = orders.filter((o) => groups[f].includes(o.status)).length;
          return (
            <button
              key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}
              className={`h-10 px-4 rounded-lg text-sm font-medium border whitespace-nowrap ${filter === f ? 'bg-ink text-paper border-ink' : 'bg-white text-slate-700 border-slate-300 hover:border-ink'}`}
            >
              {labels[f]} <span className="opacity-70">({n})</span>
            </button>
          );
        })}
      </div>

      {error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 text-rose-900 text-sm px-4 py-2.5">{error}</div>}

      {isLoading ? (
        <div className="space-y-3">{[1, 2].map((i) => <div key={i} className="h-40 rounded-xl bg-slate-100 animate-pulse" />)}</div>
      ) : shown.length === 0 ? (
        <EmptyState icon={ClipboardList} title="Aucune commande ici" description={filter === 'todo' ? 'Les nouvelles commandes de vos clients arrivent dans cet onglet.' : 'Rien à afficher pour le moment.'} />
      ) : (
        <ul className="space-y-4">
          {shown.map((o) => {
            const { actions, hint } = sellerOrderActions(o);
            const st = ORDER_STATUS[o.status];
            const pay = PAYMENT_STATUS[o.payment_status];
            const d = o.delivery;
            return (
              <li key={o.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-sm font-medium">#{o.id.slice(0, 8)}</p>
                    <p className="text-xs text-slate-500">{formatDate(o.created_at)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={st.tone}>{st.label}</Badge>
                    <Badge variant={pay.tone}>{PAYMENT_METHOD_LABEL[o.payment_method]} · {pay.label}</Badge>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4 text-sm">
                  <div className="space-y-1">
                    <p className="font-medium">{o.shipping_name}</p>
                    <p className="text-slate-600 flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" aria-hidden="true" />{o.shipping_phone}</p>
                    <p className="text-slate-600 flex items-start gap-1.5"><MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />{o.shipping_address}</p>
                    {o.notes && <p className="text-slate-500 italic">« {o.notes} »</p>}
                  </div>
                  <div>
                    <ul className="divide-y divide-slate-100">
                      {(o.order_items || []).map((it) => (
                        <li key={it.id} className="py-1 flex justify-between gap-3">
                          <span>{it.quantity} × {it.product_name}</span>
                          <span className="tabular-nums">{formatCurrency(it.total_price, o.currency)}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-2 pt-2 border-t border-slate-200 text-sm space-y-0.5">
                      <p className="flex justify-between text-slate-600"><span>Livraison</span><span>{formatCurrency(o.delivery_fee, o.currency)}</span></p>
                      <p className="flex justify-between font-semibold"><span>Total client</span><span>{formatCurrency(o.total, o.currency)}</span></p>
                    </div>
                  </div>
                </div>

                {d && (
                  <div className="rounded-lg bg-paper border border-slate-200 px-4 py-3 text-sm flex flex-wrap items-center gap-x-4 gap-y-1">
                    <Truck className="w-4 h-4 text-slate-500" aria-hidden="true" />
                    <Badge variant={DELIVERY_STATUS[d.status].tone}>{DELIVERY_STATUS[d.status].label}</Badge>
                    <span>{d.driver?.full_name ? `Livreur : ${d.driver.full_name}${d.driver.phone ? ` (${d.driver.phone})` : ''}` : 'Pas encore de livreur'}</span>
                    <Link to={`/delivery/${d.tracking_code}`} className="ml-auto underline font-mono text-xs">{d.tracking_code}</Link>
                  </div>
                )}

                {(actions.length > 0 || hint) && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {actions.map((a) => (
                      <Button
                        key={a.status} size="sm"
                        variant={a.tone === 'danger' ? 'outline' : 'primary'}
                        isLoading={change.isPending && change.variables?.id === o.id && change.variables?.status === a.status}
                        onClick={() => {
                          if (a.status === 'cancelled' && !window.confirm('Annuler cette commande ?')) return;
                          change.mutate({ id: o.id, status: a.status });
                        }}
                      >
                        {a.label}
                      </Button>
                    ))}
                    {hint && <p className="text-sm text-slate-600">{hint}</p>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
