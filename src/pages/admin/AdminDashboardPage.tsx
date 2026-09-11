import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { adminService } from '../../services/adminService';
import { formatCurrency, formatDate } from '../../lib/utils';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import {
  ShieldCheck,
  Users,
  Store,
  Bike,
  Package,
  DollarSign,
  CheckCircle2,
  XCircle,
  Settings,
  Receipt,
} from 'lucide-react';

export const AdminDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [tab, setTab] = useState<'overview' | 'drivers' | 'stores' | 'pricing' | 'transactions'>('overview');
  const [stats, setStats] = useState<any>(null);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [stores, setStores] = useState<any[]>([]);
  const [deliveries, setDeliveries] = useState<any[]>([]);
  const [pricing, setPricing] = useState<any>({
    base_fee: 500,
    per_km_fee: 150,
    platform_fee_percent: 15,
  });
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [pricingSaved, setPricingSaved] = useState(false);

  const loadAdminData = async () => {
    try {
      setLoading(true);
      const [st, drv, str, del, prc, txs] = await Promise.all([
        adminService.getStats(),
        adminService.getAllDrivers(),
        adminService.getAllStores(),
        adminService.getAllDeliveries(),
        adminService.getPricingSettings(),
        adminService.getTransactions(),
      ]);

      setStats(st);
      setDrivers(drv);
      setStores(str);
      setDeliveries(del);
      setPricing(prc);
      setTransactions(txs);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleVerifyDriver = async (driverId: string, isVerified: boolean) => {
    await adminService.setDriverVerification(driverId, isVerified);
    loadAdminData();
  };

  const handleToggleStore = async (storeId: string, isActive: boolean) => {
    await adminService.toggleStoreStatus(storeId, isActive);
    loadAdminData();
  };

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminService.updatePricingSettings({
        base_fee: parseFloat(pricing.base_fee) || 500,
        per_km_fee: parseFloat(pricing.per_km_fee) || 150,
        platform_fee_percent: parseFloat(pricing.platform_fee_percent) || 15,
      });
      setPricingSaved(true);
      setTimeout(() => setPricingSaved(false), 2500);
    } catch (err: any) {
      alert(err.message || 'Erreur mise à jour tarifs');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-left space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 text-purple-800 text-xs font-semibold mb-2 border border-purple-200">
            <ShieldCheck className="w-3.5 h-3.5 text-purple-600" />
            Console SuperAdmin
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Administration Centrale</h1>
          <p className="text-xs text-slate-500">
            Supervision globale de la plateforme, gestion des coursiers, commerces et tarification.
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex gap-2 border-b border-slate-200 pb-2 overflow-x-auto scrollbar-none">
        <button
          onClick={() => setTab('overview')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
            tab === 'overview'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Vue d'ensemble & Colis
        </button>

        <button
          onClick={() => setTab('drivers')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
            tab === 'drivers'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Livreurs ({drivers.length})
        </button>

        <button
          onClick={() => setTab('stores')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
            tab === 'stores'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Boutiques ({stores.length})
        </button>

        <button
          onClick={() => setTab('pricing')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
            tab === 'pricing'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Paramètres Tarifaires
        </button>

        <button
          onClick={() => setTab('transactions')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
            tab === 'transactions'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Transactions & FedaPay
        </button>
      </div>

      {/* Tab 1: Overview & Metrics */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-1">
              <span className="text-xs text-slate-500 font-medium">Utilisateurs</span>
              <p className="text-2xl font-bold text-slate-900">{stats?.totalUsers || 0}</p>
            </div>
            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-1">
              <span className="text-xs text-slate-500 font-medium">Livraisons</span>
              <p className="text-2xl font-bold text-slate-900">{stats?.totalDeliveries || 0}</p>
            </div>
            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-1">
              <span className="text-xs text-slate-500 font-medium">Commandes Marché</span>
              <p className="text-2xl font-bold text-slate-900">{stats?.totalOrders || 0}</p>
            </div>
            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-1">
              <span className="text-xs text-slate-500 font-medium">Volume d'affaires</span>
              <p className="text-2xl font-bold text-emerald-700">{formatCurrency(stats?.totalRevenue || 0)}</p>
            </div>
          </div>

          {/* All Deliveries Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs space-y-3 p-5">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Toutes les livraisons en direct
            </h3>
            <div className="divide-y divide-slate-100">
              {deliveries.map((del) => (
                <div key={del.id} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-mono font-bold text-slate-900">#{del.tracking_code}</span>
                    <p className="text-slate-500 mt-0.5">{del.package_description}</p>
                    <p className="text-[11px] text-slate-400">
                      De: {del.sender_name} &bull; À: {del.recipient_name || 'En attente'}
                    </p>
                  </div>
                  <div className="text-right space-y-1">
                    <Badge variant={del.status === 'delivered' ? 'success' : 'default'}>
                      {del.status}
                    </Badge>
                    <p className="font-bold text-slate-900">{formatCurrency(del.delivery_fee)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Drivers verification */}
      {tab === 'drivers' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs divide-y divide-slate-100">
          {drivers.map((d) => (
            <div key={d.id} className="p-4 flex items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                  <Bike className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-bold text-slate-900">{d.profile?.full_name || 'Livreur'}</p>
                  <p className="text-slate-500">{d.profile?.phone} &bull; {d.vehicle_type}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <Badge variant={d.is_verified ? 'success' : 'warning'} className="text-[10px]">
                      {d.is_verified ? 'Validé' : 'En attente de validation'}
                    </Badge>
                    <Badge variant={d.is_available ? 'info' : 'outline'} className="text-[10px]">
                      {d.is_available ? 'En service' : 'Hors ligne'}
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                {d.is_verified ? (
                  <Button
                    variant="danger"
                    size="sm"
                    className="text-xs"
                    onClick={() => handleVerifyDriver(d.user_id, false)}
                  >
                    Suspendre
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="text-xs"
                    onClick={() => handleVerifyDriver(d.user_id, true)}
                  >
                    Valider le livreur
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 3: Stores */}
      {tab === 'stores' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs divide-y divide-slate-100">
          {stores.map((s) => (
            <div key={s.id} className="p-4 flex items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
                  <Store className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-bold text-slate-900">{s.name}</p>
                  <p className="text-slate-500">{s.city} &bull; {s.address} &bull; {s.phone}</p>
                  <div className="mt-1">
                    <Badge variant={s.is_active ? 'success' : 'danger'} className="text-[10px]">
                      {s.is_active ? 'Active' : 'Désactivée'}
                    </Badge>
                  </div>
                </div>
              </div>

              <Button
                variant={s.is_active ? 'outline' : 'secondary'}
                size="sm"
                className="text-xs"
                onClick={() => handleToggleStore(s.id, !s.is_active)}
              >
                {s.is_active ? 'Désactiver' : 'Activer'}
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* Tab 4: Pricing Settings */}
      {tab === 'pricing' && (
        <div className="max-w-2xl bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-xs space-y-6">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-slate-700" />
            <h3 className="text-base font-bold text-slate-900">Tarifs de livraison & Commissions</h3>
          </div>

          <form onSubmit={handleSavePricing} className="space-y-4">
            <Input
              label="Prix de base (FCFA)"
              type="number"
              value={pricing.base_fee}
              onChange={(e) => setPricing({ ...pricing, base_fee: e.target.value })}
              helperText="Montant forfaitaire appliqué à chaque livraison."
            />

            <Input
              label="Prix par kilomètre (FCFA/km)"
              type="number"
              value={pricing.per_km_fee}
              onChange={(e) => setPricing({ ...pricing, per_km_fee: e.target.value })}
              helperText="Supplément appliqué pour chaque kilomètre parcouru au-delà de la base."
            />

            <Input
              label="Commission de la plateforme (%)"
              type="number"
              min="0"
              max="50"
              value={pricing.platform_fee_percent}
              onChange={(e) => setPricing({ ...pricing, platform_fee_percent: e.target.value })}
              helperText="Pourcentage prélevé par Livo sur chaque course ou commande."
            />

            <div className="pt-2 flex items-center justify-between">
              {pricingSaved && (
                <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> Tarifs enregistrés !
                </span>
              )}
              <Button type="submit" variant="primary" className="ml-auto">
                Sauvegarder les tarifs
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Tab 5: Transactions & FedaPay logs */}
      {tab === 'transactions' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs divide-y divide-slate-100">
          <div className="p-4 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
            Journal des transactions de paiement (FedaPay Mobile Money / Espèces)
          </div>
          {transactions.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Aucune transaction enregistrée pour le moment.
            </div>
          ) : (
            transactions.map((tx) => (
              <div key={tx.id} className="p-4 flex items-center justify-between text-xs">
                <div>
                  <span className="font-mono font-bold text-slate-900">#{tx.id.slice(0, 8)}</span>
                  <p className="text-slate-500">{tx.payment_method} &bull; {formatDate(tx.created_at)}</p>
                </div>
                <div className="text-right">
                  <span className="font-bold text-slate-900">{formatCurrency(tx.amount, tx.currency)}</span>
                  <div>
                    <Badge variant={tx.status === 'approved' ? 'success' : 'default'} className="text-[10px]">
                      {tx.status}
                    </Badge>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
