import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { driverService } from '../../services/driverService';
import { Delivery } from '../../types/database.types';
import { formatCurrency, formatDate } from '../../lib/utils';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Coins, ArrowLeft, CheckCircle2, TrendingUp } from 'lucide-react';

export const DriverEarningsPage: React.FC = () => {
  const { user } = useAuth();
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?.id) {
      driverService.getDriverDeliveries(user.id).then((d) => {
        setDeliveries(d.filter((item) => item.status === 'delivered'));
        setLoading(false);
      });
    }
  }, [user?.id]);

  const totalEarnings = deliveries.reduce((sum, d) => sum + Number(d.driver_earning), 0);
  const avgEarnings = deliveries.length > 0 ? Math.round(totalEarnings / deliveries.length) : 0;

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
        <h1 className="text-2xl font-bold text-slate-900">Mes Gains & Rémunérations</h1>
        <p className="text-xs text-slate-500">Vos gains après commission Livo, sur les courses terminées.</p>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Revenus totaux générés</span>
            <Coins className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-700">{formatCurrency(totalEarnings)}</p>
          <p className="text-[11px] text-slate-400">Paiement Mobile Money / Espèces</p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Courses livrées</span>
            <CheckCircle2 className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">{deliveries.length}</p>
          <p className="text-[11px] text-slate-400">Colis distribués avec succès</p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Moyenne par livraison</span>
            <TrendingUp className="w-4 h-4 text-purple-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">{formatCurrency(avgEarnings)}</p>
          <p className="text-[11px] text-slate-400">Tarif moyen de course</p>
        </div>
      </div>

      {/* Deliveries list */}
      <div className="space-y-4">
        <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
          Historique des courses payées
        </h2>

        {deliveries.length === 0 ? (
          <EmptyState
            icon={Coins}
            title="Aucune course achevée pour le moment"
            description="Vos gains s'accumuleront ici après avoir validé la livraison de vos premiers colis."
          />
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs divide-y divide-slate-100">
            {deliveries.map((del) => (
              <div key={del.id} className="p-4 flex items-center justify-between text-xs">
                <div>
                  <span className="font-mono font-bold text-slate-900">#{del.tracking_code}</span>
                  <p className="text-slate-500 mt-0.5">{del.package_description}</p>
                  <p className="text-[10px] text-slate-400">{formatDate(del.updated_at)}</p>
                </div>
                <div className="text-right">
                  <span className="text-sm font-bold text-emerald-700">
                    +{formatCurrency(del.driver_earning, del.currency)}
                  </span>
                  <p className="text-[10px] text-slate-400">Payé</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
