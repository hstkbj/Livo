import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Navigate } from 'react-router-dom';
import {
  Bike, Check, LayoutDashboard, Package, Settings2, Store as StoreIcon, Truck, Users, Wallet, X,
} from 'lucide-react';
import { adminService } from '../../services/adminService';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { EmptyState } from '../../components/ui/EmptyState';
import { cn, formatCurrency, formatDate } from '../../lib/utils';
import {
  DELIVERY_STATUS, ORDER_STATUS, PAYMENT_STATUS, WAITING_DELIVERY_STATUSES, ACTIVE_DELIVERY_STATUSES,
} from '../../lib/workflow';
import { VEHICLE_LABEL } from '../../services/authService';
import type { Delivery, Profile, UserRole } from '../../types/database.types';

type Tab = 'overview' | 'deliveries' | 'orders' | 'drivers' | 'stores' | 'users' | 'pricing' | 'payments';

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: 'overview', label: "Vue d'ensemble", icon: LayoutDashboard },
  { id: 'deliveries', label: 'Livraisons', icon: Truck },
  { id: 'orders', label: 'Commandes', icon: Package },
  { id: 'drivers', label: 'Livreurs', icon: Bike },
  { id: 'stores', label: 'Boutiques', icon: StoreIcon },
  { id: 'users', label: 'Utilisateurs', icon: Users },
  { id: 'pricing', label: 'Tarifs', icon: Settings2 },
  { id: 'payments', label: 'Paiements', icon: Wallet },
];

const ROLE_LABEL: Record<UserRole, string> = {
  customer: 'Client', seller: 'Vendeur', driver: 'Livreur', admin: 'Admin', superadmin: 'Super admin',
};

const errMsg = (e: unknown) => (e instanceof Error ? e.message : 'Une erreur est survenue');

function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto bg-white border border-slate-200 rounded-xl">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-slate-500 border-b border-slate-200">
            {head.map((h) => (
              <th key={h} className="font-medium px-4 py-3 whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  );
}
const Td = ({ children, className }: { children?: React.ReactNode; className?: string }) => (
  <td className={cn('px-4 py-3 align-top', className)}>{children}</td>
);

function Kpi({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="font-display text-2xl font-semibold mt-1 tabular-nums">{value}</p>
      {hint && <p className="text-xs text-slate-500 mt-1">{hint}</p>}
    </div>
  );
}

export const AdminDashboardPage: React.FC = () => {
  const { user: profile } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('overview');
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const isSuper = profile?.role === 'superadmin';

  const stats = useQuery({ queryKey: ['admin', 'stats'], queryFn: adminService.getStats });
  const deliveries = useQuery({ queryKey: ['admin', 'deliveries'], queryFn: adminService.getAllDeliveries, enabled: tab === 'deliveries' || tab === 'overview' });
  const orders = useQuery({ queryKey: ['admin', 'orders'], queryFn: adminService.getAllOrders, enabled: tab === 'orders' });
  const drivers = useQuery({ queryKey: ['admin', 'drivers'], queryFn: adminService.getAllDrivers, enabled: tab !== 'users' && tab !== 'pricing' && tab !== 'payments' });
  const stores = useQuery({ queryKey: ['admin', 'stores'], queryFn: adminService.getAllStores, enabled: tab === 'stores' });
  const users = useQuery({ queryKey: ['admin', 'users'], queryFn: adminService.getAllProfiles, enabled: tab === 'users' });
  const pricing = useQuery({ queryKey: ['admin', 'pricing'], queryFn: adminService.getPricingSettings, enabled: tab === 'pricing' });
  const payments = useQuery({ queryKey: ['admin', 'payments'], queryFn: adminService.getAllTransactions, enabled: tab === 'payments' });

  const refresh = () => qc.invalidateQueries({ queryKey: ['admin'] });
  const onDone = (text: string) => () => { setNotice({ kind: 'ok', text }); refresh(); };
  const onFail = (e: unknown) => setNotice({ kind: 'err', text: errMsg(e) });

  const approve = useMutation({
    mutationFn: ({ id, ok }: { id: string; ok: boolean }) => adminService.setDriverApproval(id, ok),
    onSuccess: onDone('Livreur mis à jour'), onError: onFail,
  });
  const storeStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'active' | 'suspended' | 'pending' }) => adminService.setStoreStatus(id, status),
    onSuccess: onDone('Boutique mise à jour'), onError: onFail,
  });
  const setRole = useMutation({
    mutationFn: ({ id, role }: { id: string; role: UserRole }) => adminService.setUserRole(id, role),
    onSuccess: onDone('Rôle modifié'), onError: onFail,
  });
  const assign = useMutation({
    mutationFn: ({ id, driverId }: { id: string; driverId: string }) => adminService.assignDriver(id, driverId),
    onSuccess: onDone('Livreur assigné'), onError: onFail,
  });
  const setDelivery = useMutation({
    mutationFn: ({ id, status }: { id: string; status: Delivery['status'] }) => adminService.setDeliveryStatus(id, status),
    onSuccess: onDone('Statut mis à jour'), onError: onFail,
  });

  const [form, setForm] = useState<Record<string, string> | null>(null);
  const savePricing = useMutation({
    mutationFn: () => adminService.updatePricingSettings({
      base_fee: Number(form!.base_fee), price_per_km: Number(form!.price_per_km),
      min_fee: Number(form!.min_fee), platform_fee_percent: Number(form!.platform_fee_percent),
    }),
    onSuccess: () => { setNotice({ kind: 'ok', text: 'Tarifs enregistrés' }); qc.invalidateQueries({ queryKey: ['admin', 'pricing'] }); },
    onError: onFail,
  });

  const approvedDrivers = useMemo(() => (drivers.data || []).filter((d) => d.is_driver_approved), [drivers.data]);

  if (profile && profile.role !== 'admin' && profile.role !== 'superadmin') return <Navigate to="/" replace />;

  const s = stats.data;
  const maxSeries = Math.max(1, ...(s?.series || []).map((d) => d.deliveries + d.orders));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="font-display text-3xl font-semibold">Administration</h1>
      <p className="text-slate-600 mt-1">Pilotez les boutiques, les livreurs et les livraisons de Livo.</p>

      <div role="tablist" className="mt-6 flex gap-1 overflow-x-auto border-b border-slate-200">
        {TABS.map((t) => {
          const badge =
            (t.id === 'drivers' && s?.drivers_pending) || (t.id === 'stores' && s?.stores_pending) ||
            (t.id === 'deliveries' && s?.deliveries_waiting) || 0;
          return (
            <button
              key={t.id} role="tab" aria-selected={tab === t.id}
              onClick={() => { setTab(t.id); setNotice(null); }}
              className={cn(
                'flex items-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 -mb-px',
                tab === t.id ? 'border-ink text-ink' : 'border-transparent text-slate-500 hover:text-ink'
              )}
            >
              <t.icon className="w-4 h-4" aria-hidden="true" />
              {t.label}
              {badge ? <span className="bg-zem text-ink text-xs rounded-full px-1.5 min-w-5 text-center">{badge}</span> : null}
            </button>
          );
        })}
      </div>

      {notice && (
        <div role="status" className={cn('mt-4 rounded-lg border px-4 py-2.5 text-sm', notice.kind === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900')}>
          {notice.text}
        </div>
      )}

      <div className="mt-6">
        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Kpi label="Commission Livo" value={formatCurrency(s?.platform_revenue || 0)} hint="Sur les livraisons terminées" />
              <Kpi label="Ventes boutiques" value={formatCurrency(s?.sales_volume || 0)} />
              <Kpi label="Livraisons" value={s?.deliveries ?? '–'} hint={`${s?.deliveries_done ?? 0} terminées, ${s?.deliveries_active ?? 0} en cours`} />
              <Kpi label="Commandes ouvertes" value={s?.orders_open ?? '–'} hint={`${s?.orders ?? 0} au total`} />
              <Kpi label="Livreurs" value={s?.drivers ?? '–'} hint={`${s?.drivers_online ?? 0} en ligne, ${s?.drivers_pending ?? 0} à valider`} />
              <Kpi label="Boutiques" value={s?.stores ?? '–'} hint={`${s?.stores_pending ?? 0} à valider`} />
              <Kpi label="Produits" value={s?.products ?? '–'} />
              <Kpi label="Utilisateurs" value={s?.users ?? '–'} hint={`${s?.customers ?? 0} clients, ${s?.sellers ?? 0} vendeurs`} />
            </div>

            {s && s.series.length > 0 && (
              <section className="bg-white border border-slate-200 rounded-xl p-5">
                <h2 className="font-display text-lg font-semibold">Activité des 14 derniers jours</h2>
                <div className="mt-4 flex items-end gap-1.5 h-36" role="img" aria-label="Commandes et livraisons par jour">
                  {s.series.map((d) => (
                    <div key={d.day} className="flex-1 flex flex-col justify-end gap-px min-w-0" title={`${d.day} : ${d.orders} commandes, ${d.deliveries} livraisons`}>
                      <div className="bg-savane rounded-t-sm" style={{ height: `${(d.orders / maxSeries) * 100}%` }} />
                      <div className="bg-zem rounded-t-sm" style={{ height: `${(d.deliveries / maxSeries) * 100}%` }} />
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex gap-4 text-xs text-slate-600">
                  <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 bg-savane rounded-sm" />Commandes</span>
                  <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 bg-zem rounded-sm" />Livraisons</span>
                </div>
              </section>
            )}

            <section>
              <h2 className="font-display text-lg font-semibold mb-3">À traiter</h2>
              <ul className="grid sm:grid-cols-3 gap-3">
                {[
                  { n: s?.deliveries_waiting || 0, text: 'livraisons sans livreur', go: 'deliveries' as Tab },
                  { n: s?.drivers_pending || 0, text: 'livreurs à valider', go: 'drivers' as Tab },
                  { n: s?.stores_pending || 0, text: 'boutiques à valider', go: 'stores' as Tab },
                ].map((a) => (
                  <li key={a.text}>
                    <button onClick={() => setTab(a.go)} className="w-full text-left bg-white border border-slate-200 hover:border-ink rounded-xl p-4">
                      <span className="font-display text-2xl font-semibold tabular-nums">{a.n}</span>
                      <span className="block text-sm text-slate-600">{a.text}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}

        {tab === 'deliveries' && (
          deliveries.data && deliveries.data.length === 0 ? (
            <EmptyState icon={Truck} title="Aucune livraison" description="Les livraisons apparaîtront ici dès la première demande." />
          ) : (
            <Table head={['Code', 'Trajet', 'Frais', 'Statut', 'Livreur']}>
              {(deliveries.data || []).map((d) => {
                const st = DELIVERY_STATUS[d.status];
                const canAssign = WAITING_DELIVERY_STATUSES.includes(d.status) || ACTIVE_DELIVERY_STATUSES.includes(d.status);
                return (
                  <tr key={d.id}>
                    <Td><span className="font-mono text-xs">{d.tracking_code}</span><div className="text-xs text-slate-500">{formatDate(d.created_at)}</div></Td>
                    <Td className="max-w-xs"><div className="truncate">{d.pickup_address}</div><div className="truncate text-slate-500">vers {d.destination_address || 'adresse à renseigner'}</div></Td>
                    <Td className="whitespace-nowrap">{formatCurrency(d.delivery_fee)}<div className="text-xs text-slate-500">{d.distance_km} km</div></Td>
                    <Td><Badge variant={st.tone}>{st.label}</Badge></Td>
                    <Td>
                      {canAssign ? (
                        <select
                          aria-label={`Assigner un livreur à ${d.tracking_code}`}
                          className="h-9 rounded-lg border border-slate-300 bg-white text-sm px-2"
                          value={d.driver_id || ''}
                          onChange={(e) => e.target.value && assign.mutate({ id: d.id, driverId: e.target.value })}
                        >
                          <option value="">{d.driver_id ? '' : 'Assigner…'}</option>
                          {approvedDrivers.map((p) => <option key={p.id} value={p.id}>{p.full_name || p.email}</option>)}
                        </select>
                      ) : (d.driver?.full_name || '–')}
                      {!['delivered', 'cancelled', 'failed'].includes(d.status) && (
                        <button className="block mt-1 text-xs text-laterite underline" onClick={() => setDelivery.mutate({ id: d.id, status: 'cancelled' })}>Annuler la livraison</button>
                      )}
                    </Td>
                  </tr>
                );
              })}
            </Table>
          )
        )}

        {tab === 'orders' && (
          orders.data && orders.data.length === 0 ? (
            <EmptyState icon={Package} title="Aucune commande" description="Les commandes de la marketplace apparaîtront ici." />
          ) : (
            <Table head={['Commande', 'Boutique', 'Client', 'Total', 'Paiement', 'Statut']}>
              {(orders.data || []).map((o) => (
                <tr key={o.id}>
                  <Td><span className="font-mono text-xs">#{o.id.slice(0, 8)}</span><div className="text-xs text-slate-500">{formatDate(o.created_at)}</div></Td>
                  <Td>{o.store?.name || '–'}</Td>
                  <Td>{o.shipping_name}<div className="text-xs text-slate-500">{o.shipping_phone}</div></Td>
                  <Td className="whitespace-nowrap">{formatCurrency(o.total)}</Td>
                  <Td><Badge variant={PAYMENT_STATUS[o.payment_status].tone}>{PAYMENT_STATUS[o.payment_status].label}</Badge></Td>
                  <Td><Badge variant={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Badge></Td>
                </tr>
              ))}
            </Table>
          )
        )}

        {tab === 'drivers' && (
          drivers.data && drivers.data.length === 0 ? (
            <EmptyState icon={Bike} title="Aucun livreur" description="Les livreurs inscrits doivent être validés ici avant de recevoir des courses." />
          ) : (
            <Table head={['Livreur', 'Véhicule', 'Disponibilité', 'Validation']}>
              {(drivers.data || []).map((d) => (
                <tr key={d.id}>
                  <Td>{d.full_name || '–'}<div className="text-xs text-slate-500">{d.phone || d.email}</div></Td>
                  <Td>{VEHICLE_LABEL[d.vehicle_type as keyof typeof VEHICLE_LABEL] || d.vehicle_type}</Td>
                  <Td><Badge variant={d.driver_status === 'available' ? 'success' : d.driver_status === 'busy' ? 'warning' : 'default'}>{d.driver_status === 'available' ? 'Disponible' : d.driver_status === 'busy' ? 'En course' : 'Hors ligne'}</Badge></Td>
                  <Td>
                    {d.is_driver_approved ? (
                      <Button size="sm" variant="outline" onClick={() => approve.mutate({ id: d.id, ok: false })}><X className="w-4 h-4" />Suspendre</Button>
                    ) : (
                      <Button size="sm" variant="primary" onClick={() => approve.mutate({ id: d.id, ok: true })}><Check className="w-4 h-4" />Valider</Button>
                    )}
                  </Td>
                </tr>
              ))}
            </Table>
          )
        )}

        {tab === 'stores' && (
          stores.data && stores.data.length === 0 ? (
            <EmptyState icon={StoreIcon} title="Aucune boutique" description="Les boutiques créées par les vendeurs attendent votre validation ici." />
          ) : (
            <Table head={['Boutique', 'Vendeur', 'Ville', 'Statut', 'Action']}>
              {(stores.data || []).map((st) => (
                <tr key={st.id}>
                  <Td className="font-medium">{st.name}</Td>
                  <Td>{st.owner?.full_name || '–'}<div className="text-xs text-slate-500">{st.owner?.phone || st.owner?.email}</div></Td>
                  <Td>{st.city}</Td>
                  <Td><Badge variant={st.status === 'active' ? 'success' : st.status === 'pending' ? 'warning' : 'danger'}>{st.status === 'active' ? 'Active' : st.status === 'pending' ? 'À valider' : 'Suspendue'}</Badge></Td>
                  <Td>
                    {st.status === 'active' ? (
                      <Button size="sm" variant="outline" onClick={() => storeStatus.mutate({ id: st.id, status: 'suspended' })}>Suspendre</Button>
                    ) : (
                      <Button size="sm" variant="primary" onClick={() => storeStatus.mutate({ id: st.id, status: 'active' })}>{st.status === 'pending' ? 'Valider' : 'Réactiver'}</Button>
                    )}
                  </Td>
                </tr>
              ))}
            </Table>
          )
        )}

        {tab === 'users' && (
          <Table head={['Nom', 'Contact', 'Inscrit le', 'Rôle']}>
            {(users.data || []).map((u: Profile) => {
              const locked = u.id === profile?.id || ((u.role === 'admin' || u.role === 'superadmin') && !isSuper);
              const roles: UserRole[] = ['customer', 'seller', 'driver', ...(isSuper ? (['admin', 'superadmin'] as UserRole[]) : [])];
              return (
                <tr key={u.id}>
                  <Td>{u.full_name || '–'}</Td>
                  <Td>{u.email}<div className="text-xs text-slate-500">{u.phone}</div></Td>
                  <Td className="whitespace-nowrap">{formatDate(u.created_at)}</Td>
                  <Td>
                    {locked ? <Badge variant="outline">{ROLE_LABEL[u.role]}</Badge> : (
                      <select aria-label={`Rôle de ${u.email}`} className="h-9 rounded-lg border border-slate-300 bg-white text-sm px-2" value={u.role}
                        onChange={(e) => setRole.mutate({ id: u.id, role: e.target.value as UserRole })}>
                        {roles.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                        {!roles.includes(u.role) && <option value={u.role}>{ROLE_LABEL[u.role]}</option>}
                      </select>
                    )}
                  </Td>
                </tr>
              );
            })}
          </Table>
        )}

        {tab === 'pricing' && pricing.data && (() => {
          const f = form ?? {
            base_fee: String(pricing.data.base_fee), price_per_km: String(pricing.data.price_per_km),
            min_fee: String(pricing.data.min_fee), platform_fee_percent: String(pricing.data.platform_fee_percent),
          };
          const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...f, [k]: e.target.value });
          const example = Math.max(Number(f.min_fee), Number(f.base_fee) + Number(f.price_per_km) * 3);
          return (
            <form className="max-w-xl bg-white border border-slate-200 rounded-xl p-6 space-y-4" onSubmit={(e) => { e.preventDefault(); setForm(f); savePricing.mutate(); }}>
              <div className="grid sm:grid-cols-2 gap-4">
                <Input label="Prix de base (FCFA)" type="number" min={0} value={f.base_fee} onChange={set('base_fee')} />
                <Input label="Prix par km (FCFA)" type="number" min={0} value={f.price_per_km} onChange={set('price_per_km')} />
                <Input label="Prix minimum (FCFA)" type="number" min={0} value={f.min_fee} onChange={set('min_fee')} />
                <Input label="Commission Livo (%)" type="number" min={0} max={100} value={f.platform_fee_percent} onChange={set('platform_fee_percent')} />
              </div>
              <p className="text-sm text-slate-600">Exemple : une course de 3 km coûte {formatCurrency(example)} ; le livreur reçoit {formatCurrency(example * (1 - Number(f.platform_fee_percent) / 100))}.</p>
              <Button type="submit" isLoading={savePricing.isPending}>Enregistrer les tarifs</Button>
            </form>
          );
        })()}

        {tab === 'payments' && (
          payments.data && payments.data.length === 0 ? (
            <EmptyState icon={Wallet} title="Aucun paiement" description="Les paiements Mobile Money apparaîtront ici." />
          ) : (
            <Table head={['Date', 'Fournisseur', 'Montant', 'Statut']}>
              {(payments.data || []).map((t) => (
                <tr key={t.id}>
                  <Td className="whitespace-nowrap">{formatDate(t.created_at)}</Td>
                  <Td>{t.provider}</Td>
                  <Td className="whitespace-nowrap">{formatCurrency(t.amount)}</Td>
                  <Td><Badge variant={t.status === 'successful' ? 'success' : t.status === 'failed' ? 'danger' : 'warning'}>{t.status}</Badge></Td>
                </tr>
              ))}
            </Table>
          )
        )}
      </div>
    </div>
  );
};

export default AdminDashboardPage;
