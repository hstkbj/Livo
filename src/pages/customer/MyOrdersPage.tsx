import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShoppingBag, Truck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { orderService } from '../../services/orderService';
import { paymentService } from '../../services/paymentService';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatCurrency, formatDate } from '../../lib/utils';
import { DELIVERY_STATUS, ORDER_STATUS, PAYMENT_METHOD_LABEL, PAYMENT_STATUS } from '../../lib/workflow';

export const MyOrdersPage: React.FC = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['customer', 'orders', user?.id],
    queryFn: () => orderService.getCustomerOrders(user!.id),
    enabled: !!user?.id,
    refetchInterval: 15000,
  });

  const pay = useMutation({
    mutationFn: (orderId: string) => paymentService.payOrder({ orderId, phone: user?.phone || undefined }),
    onSuccess: (r) => {
      if (r.payment_url) { window.location.href = r.payment_url; return; }
      setMsg({ ok: true, text: r.message || 'Paiement enregistré' });
      qc.invalidateQueries({ queryKey: ['customer', 'orders'] });
    },
    onError: (e: unknown) => setMsg({ ok: false, text: e instanceof Error ? e.message : 'Paiement impossible' }),
  });

  const cancel = useMutation({
    mutationFn: (id: string) => orderService.updateOrderStatus(id, 'cancelled'),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['customer', 'orders'] }),
    onError: (e: unknown) => setMsg({ ok: false, text: e instanceof Error ? e.message : 'Annulation impossible' }),
  });

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <h1 className="font-display text-3xl font-semibold">Mes commandes</h1>
      {msg && <div role="status" className={`rounded-lg border px-4 py-2.5 text-sm ${msg.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'}`}>{msg.text}</div>}

      {isLoading ? (
        <div className="space-y-3">{[1, 2].map((i) => <div key={i} className="h-32 rounded-xl bg-slate-100 animate-pulse" />)}</div>
      ) : orders.length === 0 ? (
        <EmptyState icon={ShoppingBag} title="Pas encore de commande" description="Commandez chez un commerçant près de chez vous, un livreur s'en charge." actionLabel="Parcourir la marketplace" actionLink="/marketplace" />
      ) : (
        <ul className="space-y-4">
          {orders.map((o) => {
            const st = ORDER_STATUS[o.status];
            const pay_ = PAYMENT_STATUS[o.payment_status];
            const d = o.delivery;
            const needsPayment = o.payment_method === 'mobile_money' && o.payment_status === 'unpaid' && o.status === 'pending';
            return (
              <li key={o.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{o.store?.name || 'Boutique'}</p>
                    <p className="text-xs text-slate-500">#{o.id.slice(0, 8)} · {formatDate(o.created_at)}</p>
                  </div>
                  <Badge variant={st.tone}>{st.label}</Badge>
                </div>

                <ul className="text-sm text-slate-700 divide-y divide-slate-100">
                  {(o.order_items || []).map((it) => (
                    <li key={it.id} className="py-1 flex justify-between gap-3">
                      <span>{it.quantity} × {it.product_name}</span>
                      <span className="tabular-nums">{formatCurrency(it.total_price, o.currency)}</span>
                    </li>
                  ))}
                  <li className="py-1 flex justify-between text-slate-600"><span>Livraison</span><span className="tabular-nums">{formatCurrency(o.delivery_fee, o.currency)}</span></li>
                  <li className="py-1 flex justify-between font-semibold"><span>Total</span><span className="tabular-nums">{formatCurrency(o.total, o.currency)}</span></li>
                </ul>

                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Badge variant={pay_.tone}>{PAYMENT_METHOD_LABEL[o.payment_method]} · {pay_.label}</Badge>
                  {d && <Badge variant={DELIVERY_STATUS[d.status].tone}><Truck className="w-3 h-3" aria-hidden="true" />{DELIVERY_STATUS[d.status].label}</Badge>}
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  {needsPayment && <Button size="sm" isLoading={pay.isPending && pay.variables === o.id} onClick={() => pay.mutate(o.id)}>Payer {formatCurrency(o.total, o.currency)}</Button>}
                  {d && <Link to={`/delivery/${d.tracking_code}`}><Button size="sm" variant="outline">Suivre la livraison</Button></Link>}
                  {o.status === 'pending' && (
                    <Button size="sm" variant="ghost" onClick={() => window.confirm('Annuler cette commande ?') && cancel.mutate(o.id)}>Annuler</Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
