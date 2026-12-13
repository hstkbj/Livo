import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Bike, Store, User } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import type { UserRole } from '../../types/database.types';
import type { VehicleType } from '../../services/authService';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { cn } from '../../lib/utils';

const ROLES: { value: UserRole; label: string; hint: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { value: 'customer', label: 'Client', hint: 'Commander et envoyer des colis', icon: User },
  { value: 'seller', label: 'Commerçant', hint: 'Vendre mes produits', icon: Store },
  { value: 'driver', label: 'Livreur', hint: 'Effectuer des courses', icon: Bike },
];

export const RegisterPage: React.FC = () => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+229 ');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('customer');
  const [vehicleType, setVehicleType] = useState<VehicleType>('motorcycle');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const { signUp } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      setError('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    try {
      setLoading(true);
      setError(null);
      setNotice(null);
      await signUp({
        email: email.trim(),
        password,
        fullName: fullName.trim(),
        phone: phone.trim(),
        role,
        vehicleType: role === 'driver' ? vehicleType : undefined,
      });
      if (role === 'seller') navigate('/seller/dashboard');
      else if (role === 'driver') navigate('/driver/dashboard');
      else navigate('/marketplace');
    } catch (err: any) {
      const message: string = err.message || "Erreur lors de l'inscription";
      // Cas normal quand la confirmation d'email est activée : ce n'est pas une erreur
      if (message.startsWith('Compte créé')) setNotice(message);
      else setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Créer votre compte"
      subtitle="Quelques informations suffisent. Vous pourrez compléter votre profil ensuite."
      footer={
        <>
          Vous avez déjà un compte ?{' '}
          <Link to="/login" className="font-semibold text-ink underline underline-offset-4 decoration-zem decoration-2">
            Se connecter
          </Link>
        </>
      }
    >
      {error && (
        <div role="alert" className="mb-5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div role="status" className="mb-5 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">
          {notice}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <fieldset>
          <legend className="block text-sm font-medium text-slate-700 mb-1.5">Je m'inscris en tant que</legend>
          <div className="grid grid-cols-3 gap-2">
            {ROLES.map((r) => (
              <button
                key={r.value}
                type="button"
                onClick={() => setRole(r.value)}
                aria-pressed={role === r.value}
                className={cn(
                  'p-3 rounded-lg border text-left transition-colors',
                  role === r.value ? 'border-ink bg-ink text-paper' : 'border-slate-300 bg-white text-ink hover:border-ink'
                )}
              >
                <r.icon className={cn('w-4 h-4 mb-2', role === r.value ? 'text-zem' : 'text-slate-500')} />
                <span className="block text-sm font-semibold">{r.label}</span>
                <span className={cn('block text-[11px] leading-snug mt-0.5', role === r.value ? 'text-slate-300' : 'text-slate-500')}>
                  {r.hint}
                </span>
              </button>
            ))}
          </div>
          {role === 'driver' && (
            <p className="mt-2 text-xs text-slate-600">
              Votre compte livreur sera validé par l'équipe Livo avant de pouvoir recevoir des courses.
            </p>
          )}
          {role === 'seller' && (
            <p className="mt-2 text-xs text-slate-600">
              Votre boutique sera visible sur la marketplace après validation par l'équipe Livo.
            </p>
          )}
        </fieldset>

        <Input label="Nom et prénom(s)" required autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Paul Dossou" />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input label="Adresse email" required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nom@exemple.com" />
          <Input label="Téléphone" required type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+229 97 12 34 56" />
        </div>

        <Input label="Mot de passe" required type="password" autoComplete="new-password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="6 caractères minimum" />

        {role === 'driver' && (
          <div>
            <label htmlFor="vehicle" className="block text-sm font-medium text-slate-700 mb-1.5">
              Moyen de transport
            </label>
            <select
              id="vehicle"
              value={vehicleType}
              onChange={(e) => setVehicleType(e.target.value as VehicleType)}
              className="w-full h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm focus:outline-none focus:border-ink focus:ring-1 focus:ring-ink"
            >
              <option value="motorcycle">Moto</option>
              <option value="bicycle">Vélo</option>
              <option value="car">Voiture ou utilitaire</option>
            </select>
          </div>
        )}

        <Button type="submit" variant="primary" size="lg" className="w-full" isLoading={loading}>
          Créer mon compte
        </Button>
      </form>
    </AuthLayout>
  );
};
