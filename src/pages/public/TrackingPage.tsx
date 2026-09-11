import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { deliveryService } from '../../services/deliveryService';
import { Delivery } from '../../types/database.types';
import { useDriverLocation } from '../../hooks/useDriverLocation';
import { formatCurrency, formatDate } from '../../lib/utils';
import { MapView } from '../../components/map/MapView';
import { DeliveryTimeline } from '../../components/delivery/DeliveryTimeline';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import {
  Search,
  Package,
  MapPin,
  Bike,
  Phone,
  RefreshCw,
  Clock,
  Navigation,
} from 'lucide-react';

export const TrackingPage: React.FC = () => {
  const { code: paramCode } = useParams<{ code?: string }>();
  const navigate = useNavigate();

  const [searchCode, setSearchCode] = useState(paramCode || '');
  const [delivery, setDelivery] = useState<Delivery | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Hook for live driver location
  const { location: driverLoc } = useDriverLocation(delivery?.id || null);

  const loadDelivery = async (codeToFetch: string) => {
    if (!codeToFetch.trim()) return;
    try {
      setIsLoading(true);
      setError(null);
      const data = await deliveryService.getDeliveryByTrackingCode(codeToFetch);
      if (!data) {
        setError(`Colis #${codeToFetch} introuvable.`);
        setDelivery(null);
      } else {
        setDelivery(data);
      }
    } catch (err: any) {
      setError(err.message || 'Erreur de recherche');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (paramCode) {
      setSearchCode(paramCode);
      loadDelivery(paramCode);
    }
  }, [paramCode]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchCode.trim()) {
      navigate(`/delivery/${searchCode.trim().toUpperCase()}`);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-left space-y-6">
      {/* Top Search Bar */}
      <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-xs">
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={searchCode}
              onChange={(e) => setSearchCode(e.target.value.toUpperCase())}
              placeholder="Saisir le code de suivi (ex: DEL-839241)"
              className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-300 text-sm font-mono uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
          <Button type="submit" variant="primary" size="md" isLoading={isLoading}>
            Suivre le colis
          </Button>
        </form>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
          {error}
        </div>
      )}

      {delivery && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Map & Journey Info (2 Cols) */}
          <div className="lg:col-span-2 space-y-6">
            {/* Live Map */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Navigation className="w-4 h-4 text-emerald-600" />
                  <span className="text-xs font-bold text-slate-900">Itinéraire & Position en direct</span>
                </div>
                {driverLoc && (
                  <Badge variant="info" className="text-[10px]">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-ping mr-1" />
                    Livreur géolocalisé
                  </Badge>
                )}
              </div>

              <MapView
                pickup={
                  delivery.pickup_latitude && delivery.pickup_longitude
                    ? {
                        lat: delivery.pickup_latitude,
                        lng: delivery.pickup_longitude,
                        label: 'Départ: ' + delivery.sender_name,
                      }
                    : null
                }
                destination={
                  delivery.destination_latitude && delivery.destination_longitude
                    ? {
                        lat: delivery.destination_latitude,
                        lng: delivery.destination_longitude,
                        label: 'Destination: ' + (delivery.recipient_name || 'Destinataire'),
                      }
                    : null
                }
                driver={
                  driverLoc
                    ? {
                        lat: driverLoc.latitude,
                        lng: driverLoc.longitude,
                        label: 'Livreur en route',
                      }
                    : null
                }
                height="380px"
              />
            </div>

            {/* Addresses & Distance Card */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Détails du trajet
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                    <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Point de départ</span>
                  </div>
                  <p className="text-slate-600">{delivery.pickup_address}</p>
                  <p className="text-[11px] text-slate-500">Expéditeur: {delivery.sender_name}</p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                    <MapPin className="w-3.5 h-3.5 text-rose-600" />
                    <span>Point de livraison</span>
                  </div>
                  <p className="text-slate-600">
                    {delivery.destination_address || 'En attente des coordonnées du destinataire'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Destinataire: {delivery.recipient_name || 'Non renseigné'}
                  </p>
                </div>
              </div>

              {delivery.package_description && (
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                  <span>Contenu du colis: <strong>{delivery.package_description}</strong></span>
                  <span>Tarif: <strong className="text-emerald-700">{formatCurrency(delivery.delivery_fee, delivery.currency)}</strong></span>
                </div>
              )}
            </div>
          </div>

          {/* Sidebar Status & Timeline (1 Col) */}
          <div className="space-y-6">
            {/* Status Card */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <span className="font-mono text-sm font-bold text-slate-900">
                  #{delivery.tracking_code}
                </span>
                <Badge variant={delivery.status === 'delivered' ? 'success' : 'default'}>
                  {delivery.status}
                </Badge>
              </div>

              {/* Driver profile if assigned */}
              {delivery.driver ? (
                <div className="p-3 rounded-xl bg-blue-50 border border-blue-100 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs">
                    <Bike className="w-5 h-5" />
                  </div>
                  <div className="text-xs flex-1">
                    <p className="font-semibold text-slate-900">{delivery.driver.full_name || 'Coursier Livo'}</p>
                    <p className="text-[11px] text-slate-500">Véhicule: {delivery.driver.vehicle_type || 'Moto'}</p>
                  </div>
                  {delivery.driver.phone && (
                    <a
                      href={`tel:${delivery.driver.phone}`}
                      className="p-2 rounded-lg bg-white border border-blue-200 text-blue-700 hover:bg-blue-100"
                    >
                      <Phone className="w-4 h-4" />
                    </a>
                  )}
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
                  Recherche d'un coursier disponible à proximité...
                </div>
              )}

              {/* Step Timeline */}
              <div className="pt-2">
                <DeliveryTimeline
                  status={delivery.status}
                  createdAt={delivery.created_at}
                  updatedAt={delivery.updated_at}
                />
              </div>

              <div className="pt-4 border-t border-slate-100 text-center">
                <button
                  onClick={() => loadDelivery(delivery.tracking_code)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Actualiser le statut
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
