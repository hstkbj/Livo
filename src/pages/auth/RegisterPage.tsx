import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { UserRole } from '../../types/database.types';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { ArrowRight, AlertCircle, ShoppingBag, Store, Bike, User } from 'lucide-react';

export const RegisterPage: React.FC = () => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+229 ');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('customer');
  const [vehicleType, setVehicleType] = useState('Moto');

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const { signUp } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError(null);
      await signUp({
        email,
        password,
        fullName,
        phone,
        role,
        vehicleType: role === 'driver' ? vehicleType : undefined,
      });

      if (role === 'seller') navigate('/seller/dashboard');
      else if (role === 'driver') navigate('/driver/dashboard');
      else navigate('/marketplace');
    } catch (err: any) {
      setError(err.message || "Erreur lors de l'inscription");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-12 text-left">
      <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center font-bold text-xl mx-auto">
            <span className="text-emerald-400">L</span>ivo
          </div>
          <h1 className="text-xl font-bold text-slate-900">Créer un compte Livo</h1>
          <p className="text-xs text-slate-500">
            Rejoignez la communauté de livraison et de commerce de proximité au Bénin.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Role selector buttons */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">Type de compte</label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setRole('customer')}
                className={`p-3 rounded-xl border text-xs flex flex-col items-center gap-1.5 transition-all ${
                  role === 'customer'
                    ? 'border-slate-900 bg-slate-900 text-white font-semibold'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <User className="w-4 h-4" />
                <span>Client</span>
              </button>

              <button
                type="button"
                onClick={() => setRole('seller')}
                className={`p-3 rounded-xl border text-xs flex flex-col items-center gap-1.5 transition-all ${
                  role === 'seller'
                    ? 'border-emerald-600 bg-emerald-600 text-white font-semibold'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Store className="w-4 h-4" />
                <span>Commerçant</span>
              </button>

              <button
                type="button"
                onClick={() => setRole('driver')}
                className={`p-3 rounded-xl border text-xs flex flex-col items-center gap-1.5 transition-all ${
                  role === 'driver'
                    ? 'border-blue-600 bg-blue-600 text-white font-semibold'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Bike className="w-4 h-4" />
                <span>Livreur</span>
              </button>
            </div>
          </div>

          <Input
            label="Nom et prénom(s)"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Ex: Paul Dossou"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Adresse email"
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="paul.dossou@gmail.com"
            />
            <Input
              label="Numéro de téléphone"
              required
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+229 97 12 34 56"
            />
          </div>

          <Input
            label="Mot de passe"
            required
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 6 caractères"
          />

          {role === 'driver' && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Moyen de transport</label>
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value)}
                className="w-full h-11 rounded-lg border border-slate-300 bg-white px-3 text-xs focus:ring-2 focus:ring-slate-900 focus:outline-none"
              >
                <option value="Moto">Moto (Zémidjan / Déplacement rapide)</option>
                <option value="Vélo">Vélo / E-Bike</option>
                <option value="Voiture">Véhicule utilitaire / Voiture</option>
              </select>
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full"
            isLoading={loading}
          >
            Créer mon compte
            <ArrowRight className="w-4 h-4" />
          </Button>
        </form>

        <div className="pt-2 border-t border-slate-100 text-center text-xs text-slate-500">
          Vous avez déjà un compte ?{' '}
          <Link to="/login" className="font-semibold text-slate-900 hover:underline">
            Se connecter
          </Link>
        </div>
      </div>
    </div>
  );
};
