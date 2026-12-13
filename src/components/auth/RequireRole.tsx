import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Loader2, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import type { UserRole } from '../../types/database.types';
import { Button } from '../ui/Button';

const ADMIN_ROLES: UserRole[] = ['admin', 'superadmin'];

interface RequireRoleProps {
  /** Rôles autorisés. Omettre pour exiger seulement d'être connecté. */
  roles?: UserRole[];
  /** Les administrateurs peuvent aussi ouvrir cet espace (support, supervision). */
  allowAdmin?: boolean;
  children: React.ReactNode;
}

const ROLE_NAME: Partial<Record<UserRole, string>> = {
  seller: 'vendeur',
  driver: 'livreur',
  admin: 'administrateur',
  superadmin: 'administrateur',
};

/**
 * Garde d'accès côté interface. La vraie protection reste la sécurité de la base
 * (RLS et fonctions serveur) : cette garde évite surtout d'afficher des écrans vides.
 */
export const RequireRole: React.FC<RequireRoleProps> = ({ roles, allowAdmin = false, children }) => {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading && !user) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center text-slate-500" role="status">
        <Loader2 className="w-6 h-6 animate-spin" />
        <span className="sr-only">Chargement</span>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }

  if (!roles) return <>{children}</>;

  const isAdmin = ADMIN_ROLES.includes(user.role);
  const allowed = roles.includes(user.role) || (allowAdmin && isAdmin);
  if (allowed) return <>{children}</>;

  const wanted = roles.map((r) => ROLE_NAME[r]).filter(Boolean)[0] ?? 'autorisé';
  const canSelfServe = roles.some((r) => r === 'seller' || r === 'driver') && !isAdmin;

  return (
    <div className="max-w-md mx-auto px-4 py-20 text-center">
      <div className="mx-auto w-12 h-12 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center mb-5">
        <ShieldAlert className="w-6 h-6" />
      </div>
      <h1 className="text-2xl font-bold text-ink">Espace réservé aux comptes {wanted}s</h1>
      <p className="mt-2 text-sm text-slate-600">
        {canSelfServe
          ? `Votre compte est actuellement ${ROLE_NAME[user.role] ?? 'client'}. Vous pouvez passer en compte ${wanted} depuis votre profil.`
          : "Votre compte n'a pas accès à cet espace. Si c'est une erreur, contactez l'administration."}
      </p>
      <div className="mt-6 flex items-center justify-center gap-3">
        <Link to="/">
          <Button variant="outline">Retour à l'accueil</Button>
        </Link>
        {canSelfServe && (
          <Link to="/profile">
            <Button variant="primary">Ouvrir mon profil</Button>
          </Link>
        )}
      </div>
    </div>
  );
};
