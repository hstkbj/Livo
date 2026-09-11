import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { driverService } from '../../services/driverService';
import { deliveryService } from '../../services/deliveryService';
import { Delivery, DeliveryStatus } from '../../types/database.types';
import { formatCurrency, formatDate } from '../../lib/utils';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { Package, ArrowLeft, Phone, MapPin, CheckCircle2, Navigation } from 'lucide-react';

export const DriverDeliveriesPage: React.FC = () => {
  const { user } = useAuth();
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);

  const loadDeliveries = async () => {
    if (!user?.id) return;
    try {
      setLoading(true);
      const data = await driverService.getDriverDeliveries(user.id);
      setDeliveries(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDeliveries();
  }, [user?.id]);

  const handleUpdateStatus = async (deliveryId: string, status: DeliveryStatus) => {
    await deliveryService.updateDeliveryStatus(deliveryId, status);
    loadDeliveries();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-left space-y-6">
      <div>
        <Link
          to="/driver/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 mb-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Retour au Dashboard Livreur
        </Link>
        <h1 className="text-2xl font-bold text-slate-900">Missions de Livraison</h1>
        <p className="text-xs text-slate-500">Gérez l'avancement de vos courses en temps réel.</p>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="h-36 rounded-2xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : deliveries.length === 0 ? (
        <EmptyState
          icon={Package}
          title="Aucune mission assignée"
          description="Consultez le dashboard pour accepter des livraisons disponibles."
          actionLabel="Voir les courses disponibles"
          onAction={() => (window.location.href = '/driver/dashboard')}
        />
      ) : (
        <div className="space-y-4">
          {deliveries.map((del) => (
            <div
              key={del.id}
              className="p-5 rounded-2xl border border-slate-200 bg-white shadow-xs space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="space-y-0.5">
                  <span className="font-mono text-xs font-bold text-slate-900">
                    Colis #{del.tracking_code}
                  </span>
                  <p className="text-[11px] text-slate-400">{formatDate(del.created_at)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant={del.status === 'delivered' ? 'success' : 'default'}>
                    {del.status}
                  </Badge>
                  <span className="text-sm font-bold text-emerald-700">
                    {formatCurrency(del.delivery_fee, del.currency)}
                  </span>
                </div>
              </div>

              {/* Coordinates and description */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 space-y-1">
                  <span className="font-semibold text-slate-900 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                    Récupération (Point A)
                  </span>
                  <p className="text-slate-600">{del.pickup_address}</p>
                  <p className="text-slate-500">Expéditeur: {del.sender_name} ({del.sender_phone})</p>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 space-y-1">
                  <span className="font-semibold text-slate-900 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-rose-600" />
                    Destination (Point B)
                  </span>
                  <p className="text-slate-600">{del.destination_address || 'Non spécifié'}</p>
                  <p className="text-slate-500">Destinataire: {del.recipient_name || 'Non spécifié'} ({del.recipient_phone})</p>
                </div>
              </div>

              {/* Driver Action Workflow Buttons */}
              {del.status !== 'delivered' && del.status !== 'cancelled' && (
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-700 mr-2">Action du coursier:</span>

                  {del.status === 'driver_assigned' && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handleUpdateStatus(del.id, 'driver_arriving')}
                    >
                      En route vers le point de départ
                    </Button>
                  )}

                  {(del.status === 'driver_assigned' || del.status === 'driver_arriving') && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleUpdateStatus(del.id, 'picked_up')}
                    >
                      Colis récupéré (Point A)
                    </Button>
                  )}

                  {del.status === 'picked_up' && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handleUpdateStatus(del.id, 'in_transit')}
                    >
                      En transit vers le destinataire
                    </Button>
                  )}

                  {(del.status === 'picked_up' || del.status === 'in_transit') && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleUpdateStatus(del.id, 'delivered')}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Marquer comme Livré
                    </Button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
