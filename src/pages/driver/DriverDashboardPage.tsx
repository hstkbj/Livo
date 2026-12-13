import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Navigation, Phone, Power, Wallet } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { driverService } from '../../services/driverService';
import { deliveryService } from '../../services/deliveryService';
import { VEHICLE_LABEL } from '../../services/authService';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { formatCurrency } from '../../lib/utils';
import { ACTIVE_DELIVERY_STATUSES, DELIVERY_STATUS, driverNextActions, splitDeliveryFee } from '../../lib/workflow';
import type { Delivery, DeliveryStatus } from '../../types/database.types';

export const DriverDashboardPage: React.FC = () => {
  const { user, refreshProfile } = useAuth();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const watchId = useRef<number | null>(null);

  const approved = !!user?.is_driver_approved;
  const online = user?.driver_status === 'available' || user?.driver_status === 'busy';

  const { data: mine = [] } = useQuery({
    queryKey: ['driver', 'mine', user?.id],
    queryFn: () => driverService.getDriverDeliveries(user!.id),
    enabled: !!user?.id && approved,
    refetchInterval: 8000,
  });
  const { data: available = [] } = useQuery({
    queryKey: ['driver', 'available'],
    queryFn: () => deliveryService.getAvailableDeliveries(),
    enabled: approved && online,
    refetchInterval: 8000,
  });

  const active = mine.filter((d) => ACTIVE_DELIVERY_STATUSES.includes(d.status));
  const refetch = () => { qc.invalidateQueries({ queryKey: ['driver'] }); refreshProfile(); };
  const fail = (e: unknown) => setError(e instanceof Error ? e.message : 'Action impossible');

  const toggle = useMutation({
    mutationFn: () => driverService.setAvailability(user!.id, !online),
    onSuccess: () => { setError(null); refetch(); },
    onError: fail,
  });
  const accept = useMutation({
    mutationFn: (id: string) => deliveryService.acceptDelivery(id, user!.id),
    onSuccess: () => { setError(null); refetch(); },
    onError: (e) => { fail(e); refetch(); },
  });
  const advance = useMutation({
    mutationFn: ({ id, status }: { id: string; status: DeliveryStatus }) => deliveryService.updateDeliveryStatus(id, status),
    onSuccess: () => { setError(null); refetch(); },
    onError: fail,
  });
  const release = useMutation({
    mutationFn: (id: string) => deliveryService.releaseDelivery(id),
    onSuccess: refetch,
    onError: fail,
  });

  // Partage de position : seulement pendant une course et à la demande du livreur.
  useEffect(() => {
    if (!sharing || !user?.id || !navigator.geolocation) return;
    watchId.current = navigator.geolocation.watchPosition(
      (p) => {
        const current = active[0];
        driverService.updateDriverLocation({
          driverId: user.id, deliveryId: current?.id ?? null,
          latitude: p.coords.latitude, longitude: p.coords.longitude, heading: p.coords.heading ?? 0,
        }).catch(() => undefined);
      },
      () => { setSharing(false); setError('Position indisponible. Autorisez la localisation dans votre navigateur.'); },
      { enableHighAccuracy: true, maximumAge: 5000 }
    );
    return () => { if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current); };
  }, [sharing, user?.id, active[0]?.id]);

  if (!user) return null;

  if (!approved) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-3xl font-semibold">Compte en cours de validation</h1>
        <p className="text-slate-600 mt-3">L'équipe Livo vérifie votre inscription. Vous recevrez une notification dès que vous pourrez prendre des courses.</p>
      </div>
    );
  }

  const earningPreview = (d: Delivery) => splitDeliveryFee(d.delivery_fee, 15).driver;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">{user.full_name}</h1>
          <p className="text-slate-600">{VEHICLE_LABEL[user.vehicle_type as keyof typeof VEHICLE_LABEL] || user.vehicle_type}</p>
        </div>
        <Button variant={online ? 'outline' : 'primary'} size="lg" isLoading={toggle.isPending} onClick={() => toggle.mutate()}>
          <Power className="w-5 h-5" />{online ? 'Me mettre hors ligne' : 'Me mettre en ligne'}
        </Button>
      </div>

      {error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 text-rose-900 text-sm px-4 py-2.5">{error}</div>}

      <section aria-labelledby="active">
        <h2 id="active" className="font-display text-xl font-semibold mb-3">Ma course en cours</h2>
        {active.length === 0 ? (
          <p className="bg-white border border-dashed border-slate-300 rounded-xl p-6 text-slate-600">
            {online ? 'Aucune course pour le moment. Choisissez-en une ci-dessous.' : 'Passez en ligne pour voir les courses disponibles.'}
          </p>
        ) : (
          <ul className="space-y-4">
            {active.map((d) => (
              <li key={d.id} className="bg-white border-2 border-ink rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={DELIVERY_STATUS[d.status].tone}>{DELIVERY_STATUS[d.status].label}</Badge>
                  <span className="font-mono text-xs">{d.tracking_code}</span>
                </div>
                <ol className="space-y-2 text-sm">
                  <li className="flex gap-2"><MapPin className="w-4 h-4 mt-0.5 shrink-0 text-slate-500" aria-hidden="true" /><span><b>Récupérer</b> chez {d.sender_name} : {d.pickup_address}
                    {d.sender_phone && <a className="ml-2 underline" href={`tel:${d.sender_phone}`}><Phone className="inline w-3.5 h-3.5" /> {d.sender_phone}</a>}</span></li>
                  <li className="flex gap-2"><Navigation className="w-4 h-4 mt-0.5 shrink-0 text-slate-500" aria-hidden="true" /><span><b>Livrer</b> à {d.recipient_name || 'destinataire'} : {d.destination_address || 'adresse à confirmer avec le destinataire'}
                    {d.recipient_phone && <a className="ml-2 underline" href={`tel:${d.recipient_phone}`}><Phone className="inline w-3.5 h-3.5" /> {d.recipient_phone}</a>}</span></li>
                </ol>
                {d.package_description && <p className="text-sm text-slate-600">Colis : {d.package_description}</p>}
                <div className="flex flex-wrap gap-2">
                  {driverNextActions(d.status).map((a, i) => (
                    <Button key={a.status} size="sm" variant={i === 0 ? 'primary' : 'outline'} isLoading={advance.isPending && advance.variables?.id === d.id && advance.variables?.status === a.status}
                      onClick={() => { if (a.status === 'failed' && !window.confirm('Signaler un échec de livraison ?')) return; advance.mutate({ id: d.id, status: a.status }); }}>
                      {a.label}
                    </Button>
                  ))}
                  {d.status === 'driver_assigned' && (
                    <Button size="sm" variant="ghost" onClick={() => window.confirm('Rendre cette course ?') && release.mutate(d.id)}>Rendre la course</Button>
                  )}
                </div>
                <p className="text-sm text-slate-600">Vous gagnez <b className="text-ink">{formatCurrency(d.driver_earning || earningPreview(d))}</b> sur cette course.</p>
              </li>
            ))}
          </ul>
        )}
        {active.length > 0 && (
          <label className="mt-3 flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" className="w-4 h-4 accent-ink" checked={sharing} onChange={(e) => setSharing(e.target.checked)} />
            Partager ma position avec le client pendant la course
          </label>
        )}
      </section>

      {online && (
        <section aria-labelledby="avail">
          <h2 id="avail" className="font-display text-xl font-semibold mb-3">Courses disponibles ({available.length})</h2>
          {available.length === 0 ? (
            <p className="bg-white border border-dashed border-slate-300 rounded-xl p-6 text-slate-600">Rien à prendre pour l'instant. La liste se met à jour toute seule.</p>
          ) : (
            <ul className="space-y-3">
              {available.map((d) => (
                <li key={d.id} className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-4">
                  <div className="flex-1 min-w-48 text-sm">
                    <p className="font-medium">{d.pickup_address}</p>
                    <p className="text-slate-600">vers {d.destination_address || 'adresse à confirmer'} · {d.distance_km} km</p>
                    {d.package_description && <p className="text-slate-500">{d.package_description}</p>}
                  </div>
                  <div className="text-right">
                    <p className="font-display text-lg font-semibold tabular-nums">{formatCurrency(earningPreview(d))}</p>
                    <p className="text-xs text-slate-500">pour vous</p>
                  </div>
                  <Button size="sm" isLoading={accept.isPending && accept.variables === d.id} onClick={() => accept.mutate(d.id)}>Prendre la course</Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <Link to="/driver/earnings" className="inline-flex items-center gap-2 text-sm underline underline-offset-2"><Wallet className="w-4 h-4" />Voir mes gains</Link>
    </div>
  );
};
