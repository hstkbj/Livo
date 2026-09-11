import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { UserRole } from '../../types/database.types';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { User, Shield, Store, Bike, Check, RefreshCw } from 'lucide-react';

export const ProfilePage: React.FC = () => {
  const { user, switchRole } = useAuth();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [isSaved, setIsSaved] = useState(false);

  if (!user) {
    return (
      <div className="max-w-md mx-auto py-12 text-center text-slate-500 text-sm">
        Veuillez vous connecter pour accéder à votre profil.
      </div>
    );
  }

  const handleSwitchRole = async (newRole: UserRole) => {
    await switchRole(newRole);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-left space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Mon Profil</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Gérez vos informations personnelles et vos accès métiers.
        </p>
      </div>

      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-6">
        <div className="flex items-center gap-4 pb-6 border-b border-slate-100">
          <div className="w-16 h-16 rounded-2xl bg-slate-900 text-white flex items-center justify-center font-bold text-2xl">
            {user.full_name?.charAt(0).toUpperCase() || user.email.charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">{user.full_name || 'Utilisateur'}</h2>
            <p className="text-xs text-slate-500">{user.email}</p>
            <div className="mt-2">
              <Badge variant="default" className="text-[11px] uppercase font-bold">
                Rôle Actuel: {user.role}
              </Badge>
            </div>
          </div>
        </div>

        {/* Profile info fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Nom complet"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
          <Input
            label="Téléphone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>

        {/* Prototype Role Switcher */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <RefreshCw className="w-3.5 h-3.5 text-slate-600" />
              Basculer d'espace de travail (Mode Démo / Multirôle)
            </span>
            <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-medium">
              Actif
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Changez instantanément de rôle pour tester les dashboards Vendeur, Livreur ou SuperAdmin avec votre session :
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            <button
              onClick={() => handleSwitchRole('customer')}
              className={`p-2.5 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-all ${
                user.role === 'customer'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              Client
            </button>

            <button
              onClick={() => handleSwitchRole('seller')}
              className={`p-2.5 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-all ${
                user.role === 'seller'
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              Vendeur
            </button>

            <button
              onClick={() => handleSwitchRole('driver')}
              className={`p-2.5 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-all ${
                user.role === 'driver'
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Bike className="w-3.5 h-3.5" />
              Livreur
            </button>

            <button
              onClick={() => handleSwitchRole('admin')}
              className={`p-2.5 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-all ${
                user.role === 'admin'
                  ? 'bg-purple-600 text-white border-purple-600'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              Admin
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
