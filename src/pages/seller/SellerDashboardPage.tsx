import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Boxes, ClipboardList, Settings, Store as StoreIcon } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { storeService } from '../../services/storeService';
import { productService } from '../../services/productService';
import { orderService } from '../../services/orderService';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { formatCurrency, formatDate } from '../../lib/utils';
import { DELIVERY_STATUS, ORDER_STATUS } from '../../lib/workflow';

export const SellerDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [form, setForm] = useState({ name: '', city: 'Cotonou', address: '', phone: user?.phone || '' });
  const [error, setError] = useState<string | null>(null);

  const { data: store, isLoading } = useQuery({
    queryKey: ['seller', 'store', user?.id],
    queryFn: () => storeService.getStoreByOwner(user!.id),
    enabled: !!user?.id,
  });
  const { data: products = [] } = useQuery({
    queryKey: ['seller', 'products', store?.id],
    queryFn: () => productService.getProductsByStore(store!.id),
    enabled: !!store?.id,
  });
  const { data: orders = [] } = useQuery({
    queryKey: ['seller', 'orders', store?.id],
    queryFn: () => orderService.getStoreOrders(store!.id),
    enabled: !!store?.id,
    refetchInterval: 15000,
  });

  const create = useMutation({
    mutationFn: () => storeService.createStore({ ownerId: user!.id, name: form.name.trim(), city: form.city, address: form.address, phone: form.phone }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['seller'] }),
    onError: (e: unknown) => setError(e instanceof Error ? e.message : 'Création impossible'),
  });

  if (isLoading) return <div className="max-w-5xl mx-auto px-4 py-12"><div className="h-40 rounded-xl bg-slate-100 animate-pulse" /></div>;

  if (!store) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <h1 className="font-display text-3xl font-semibold">Ouvrez votre boutique</h1>
        <p className="text-slate-600 mt-2">Renseignez votre commerce. Après validation par l'équipe Livo, vos produits sont visibles et les livreurs récupèrent vos commandes.</p>
        <form className="mt-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4" onSubmit={(e) => { e.preventDefault(); setError(null); create.mutate(); }}>
          <Input label="Nom de la boutique" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Épicerie du Littoral" />
          <div className="grid sm:grid-cols-2 gap-4">
            <Input label="Ville" required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            <Input label="Téléphone" required type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <Input label="Adresse" required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Quartier, rue, repère" helperText="Les livreurs viennent chercher les commandes à cette adresse." />
          {error && <p role="alert" className="text-sm text-laterite">{error}</p>}
          <Button type="submit" isLoading={create.isPending} className="w-full">Créer ma boutique</Button>
        </form>
      </div>
    );
  }

  const open = orders.filter((o) => ['pending', 'confirmed', 'preparing'].includes(o.status));
  const inDelivery = orders.filter((o) => ['ready', 'picked_up'].includes(o.status));
  const delivered = orders.filter((o) => o.status === 'delivered');
  const revenue = delivered.reduce((sum, o) => sum + o.subtotal, 0);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">{store.name}</h1>
          <p className="text-slate-600">{store.address ? `${store.address}, ` : ''}{store.city}</p>
        </div>
        <div className="flex gap-2">
          <Link to="/seller/products"><Button variant="outline" size="sm"><Boxes className="w-4 h-4" />Produits</Button></Link>
          <Link to="/seller/store"><Button variant="outline" size="sm"><Settings className="w-4 h-4" />Boutique</Button></Link>
        </div>
      </div>

      {store.status === 'pending' && (
        <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 px-5 py-4 text-amber-950">
          <p className="font-medium">Votre boutique est en cours de validation.</p>
          <p className="text-sm mt-1">Vous pouvez déjà ajouter vos produits. Ils seront visibles des clients dès la validation par l'équipe Livo.</p>
        </div>
      )}
      {store.status === 'suspended' && (
        <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 px-5 py-4 text-rose-950">
          <p className="font-medium">Votre boutique est suspendue.</p>
          <p className="text-sm mt-1">Contactez l'équipe Livo pour la réactiver.</p>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          ['À traiter', open.length],
          ['En livraison', inDelivery.length],
          ['Livrées', delivered.length],
          ['Ventes livrées', formatCurrency(revenue)],
        ].map(([l, v]) => (
          <div key={l as string} className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-sm text-slate-500">{l}</p>
            <p className="font-display text-2xl font-semibold mt-1 tabular-nums">{v}</p>
          </div>
        ))}
      </div>

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-xl font-semibold">Dernières commandes</h2>
          <Link to="/seller/orders" className="text-sm underline underline-offset-2">Tout voir</Link>
        </div>
        {orders.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-300 rounded-xl p-8 text-center text-slate-600">
            <ClipboardList className="w-8 h-8 mx-auto text-slate-300 mb-2" aria-hidden="true" />
            <p>Aucune commande pour le moment.</p>
            {products.length === 0 && <Link to="/seller/products"><Button className="mt-4" variant="dark" size="sm">Ajouter un premier produit</Button></Link>}
          </div>
        ) : (
          <ul className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {orders.slice(0, 6).map((o) => (
              <li key={o.id}>
                <Link to="/seller/orders" className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-paper">
                  <span className="font-mono text-sm">#{o.id.slice(0, 8)}</span>
                  <span className="text-sm text-slate-600">{formatDate(o.created_at)}</span>
                  <span className="ml-auto flex items-center gap-2">
                    {o.delivery && <Badge variant={DELIVERY_STATUS[o.delivery.status].tone}>{DELIVERY_STATUS[o.delivery.status].label}</Badge>}
                    <Badge variant={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Badge>
                    <span className="text-sm font-medium tabular-nums">{formatCurrency(o.total, o.currency)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-sm text-slate-500 flex items-center gap-2"><StoreIcon className="w-4 h-4" aria-hidden="true" />{products.length} produit{products.length > 1 ? 's' : ''} au catalogue.</p>
    </div>
  );
};
