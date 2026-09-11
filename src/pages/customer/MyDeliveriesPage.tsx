import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { deliveryService } from '../../services/deliveryService';
import { Delivery } from '../../types/database.types';
import { formatDate } from '../../lib/utils';
import { EmptyState } from '../../components/ui/EmptyState';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Package, ArrowRight, Plus } from 'lucide-react';

export const MyDeliveriesPage: React.FC = () => {
  const { user } = useAuth();
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?.id) {
      deliveryService.getUserDeliveries(user.id).then((data) => {
        setDeliveries(data);
        setLoading(false);
      });
    } else {
      setLoading(false);
    }
  }, [user?.id]);

  if (!user) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-4">
        <p className="text-sm text-slate-500">Connectez-vous pour voir vos colis.</p>
        <Link to="/login">
          <Button variant="primary" size="sm">Connexion</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-left space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Mes Colis & Livraisons</h1>
          <p className="text-xs text-slate-500 mt-0.5">Historique des colis envoyés et reçus.</p>
        </div>
        <Link to="/send-package">
          <Button variant="secondary" size="sm">
            <Plus className="w-4 h-4" />
            Nouveau colis
          </Button>
        </Link>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : deliveries.length === 0 ? (
        <EmptyState
          icon={Package}
          title="Aucun colis pour le moment"
          description="Vos envois et réceptions de colis directs (A vers B) apparaîtront ici."
          actionLabel="Envoyer mon premier colis"
          onAction={() => (window.location.href = '/send-package')}
        />
      ) : (
        <div className="space-y-4">
          {deliveries.map((del) => (
            <div
              key={del.id}
              className="p-5 rounded-2xl border border-slate-200 bg-white shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-slate-900">
                    {del.tracking_code}
                  </span>
                  <Badge variant={del.status === 'delivered' ? 'success' : 'default'}>
                    {del.status}
                  </Badge>
                </div>
                <p className="text-xs font-medium text-slate-800">{del.package_description}</p>
                <p className="text-[11px] text-slate-500">
                  De: {del.pickup_address} &bull; À: {del.destination_address || 'En attente de destination'}
                </p>
                <p className="text-[10px] text-slate-400">{formatDate(del.created_at)}</p>
              </div>

              <Link to={`/delivery/${del.tracking_code}`}>
                <Button variant="outline" size="sm" className="text-xs whitespace-nowrap">
                  Suivre le coursier
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
