import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { driverService } from '../../services/driverService';
import { deliveryService } from '../../services/deliveryService';
import { DriverProfile, Delivery } from '../../types/database.types';
import { formatCurrency } from '../../lib/utils';
import { COTONOU_COORDS } from '../../lib/distance';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  Bike,
  Navigation,
  MapPin,
  Power,
  Coins,
  Package,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';

export const DriverDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<DriverProfile | null>(null);
  const [availableDeliveries, setAvailableDeliveries] = useState<Delivery[]>([]);
  const [activeDeliveries, setActiveDeliveries] = useState<Delivery[]>([]);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadDriverData = async () => {
    if (!user?.id) return;
    try {
      setLoading(true);
      const [prof, avail, active] = await Promise.all([
        driverService.getDriverProfile(user.id),
        driverService.getAvailableDeliveries(),
        driverService.getDriverDeliveries(user.id),
      ]);
      setProfile(prof);
      setAvailableDeliveries(avail);
      setActiveDeliveries(active.filter((d) => d.status !== 'delivered' && d.status !== 'cancelled'));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDriverData();
    const interval = setInterval(loadDriverData, 10000); // Polling for new delivery missions
    return () => clearInterval(interval);
  }, [user?.id]);

  const toggleAvailability = async () => {
    if (!user?.id || !profile) return;
    const nextStatus = !profile.is_available;
    await driverService.setAvailability(user.id, nextStatus);
    setProfile((prev) => (prev ? { ...prev, is_available: nextStatus } : prev));
  };

  const handleClaim = async (deliveryId: string) => {
    if (!user?.id) return;
    try {
      setClaimingId(deliveryId);
      await driverService.claimDelivery(deliveryId, user.id);
      await loadDriverData();
    } catch (err: any) {
      alert(err.message || "Impossible d'assigner la course");
    } finally {
      setClaimingId(null);
    }
  };

  // Broadcast current GPS location for active prototype
  const handleUpdateGps = () => {
    if (!user?.id) return;
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          await driverService.updateDriverLocation({
            driverId: user.id,
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            speed: pos.coords.speed || 25,
            heading: pos.coords.heading || 90,
          });
          alert('Coordonnées GPS mises à jour avec succès !');
        },
        async () => {
          // Fallback coords
          await driverService.updateDriverLocation({
            driverId: user.id,
            latitude: COTONOU_COORDS.lat,
            longitude: COTONOU_COORDS.lng,
          });
          alert('Position par défaut Cotonou mise à jour.');
        }
      );
    }
  };

  if (!user) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-4">
        <p className="text-sm text-slate-500">Connectez-vous pour accéder à votre espace livreur.</p>
        <Link to="/login">
          <Button variant="primary" size="sm">Connexion</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-left space-y-8">
      {/* Driver Status Card */}
      <div className="p-6 sm:p-8 rounded-3xl bg-slate-900 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 shadow-xl">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-bold text-2xl shrink-0">
            <Bike className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold">{user.full_name || 'Coursier'}</h1>
              <Badge variant={profile?.is_available ? 'success' : 'outline'} className="text-[10px]">
                {profile?.is_available ? 'En service' : 'Hors service'}
              </Badge>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Véhicule: {profile?.vehicle_type || 'Moto'} &bull; Bénin
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={toggleAvailability}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
              profile?.is_available
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30'
                : 'bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700'
            }`}
          >
            <Power className="w-4 h-4" />
            {profile?.is_available ? 'Passer Hors Ligne' : 'Passer En Ligne'}
          </button>

          <Button variant="outline" size="sm" onClick={handleUpdateGps} className="bg-slate-800 text-white border-slate-700">
            <Navigation className="w-3.5 h-3.5 text-blue-400" />
            Diffuser mon GPS
          </Button>
        </div>
      </div>

      {/* Active Missions */}
      {activeDeliveries.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
            Missions en cours ({activeDeliveries.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeDeliveries.map((del) => (
              <div
                key={del.id}
                className="p-5 rounded-2xl border-2 border-blue-500 bg-white shadow-xs space-y-4"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-slate-900">
                    #{del.tracking_code}
                  </span>
                  <Badge variant="info">{del.status}</Badge>
                </div>

                <div className="text-xs space-y-1">
                  <p className="text-slate-600 font-medium">Colis: {del.package_description}</p>
                  <p className="text-slate-500">De: {del.pickup_address}</p>
                  <p className="text-slate-500">À: {del.destination_address || 'En attente'}</p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <span className="text-xs font-bold text-emerald-700">
                    Gain: {formatCurrency(del.delivery_fee, del.currency)}
                  </span>
                  <Link to="/driver/deliveries">
                    <Button variant="primary" size="sm" className="text-xs">
                      Mettre à jour la course
                    </Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Available Missions for Grabbing */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
            Courses disponibles à proximité
          </h2>
          <button
            onClick={loadDriverData}
            className="text-xs font-semibold text-slate-600 hover:text-slate-900 flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Actualiser
          </button>
        </div>

        {availableDeliveries.length === 0 ? (
          <EmptyState
            icon={Package}
            title="Aucune course disponible immédiatement"
            description="Les nouvelles livraisons de colis créées par les utilisateurs ou les boutiques apparaîtront ici dès leur enregistrement."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {availableDeliveries.map((del) => (
              <div
                key={del.id}
                className="p-5 rounded-2xl border border-slate-200 bg-white shadow-xs space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-slate-900">
                      #{del.tracking_code}
                    </span>
                    <span className="text-sm font-bold text-emerald-700">
                      {formatCurrency(del.delivery_fee, del.currency)}
                    </span>
                  </div>

                  <p className="text-xs font-medium text-slate-800">{del.package_description}</p>

                  <div className="space-y-1 text-xs text-slate-500">
                    <p className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>{del.pickup_address}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <span>{del.destination_address || 'Adresse fournie par destinataire'}</span>
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    className="w-full text-xs"
                    onClick={() => handleClaim(del.id)}
                    isLoading={claimingId === del.id}
                  >
                    Accepter la mission
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
