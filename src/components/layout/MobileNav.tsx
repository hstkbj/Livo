import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Bike,
  Boxes,
  ClipboardList,
  Coins,
  Home,
  MapPin,
  Package,
  Search,
  ShoppingBag,
  Store,
  User,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { cn } from '../../lib/utils';

type Item = { to: string; label: string; icon: React.ComponentType<{ className?: string }>; end?: boolean; primary?: boolean };

const DRIVER: Item[] = [
  { to: '/driver/dashboard', label: 'Accueil', icon: Bike, end: true },
  { to: '/driver/deliveries', label: 'Missions', icon: Package },
  { to: '/driver/map', label: 'Carte', icon: MapPin },
  { to: '/driver/earnings', label: 'Gains', icon: Coins },
  { to: '/profile', label: 'Profil', icon: User },
];

const SELLER: Item[] = [
  { to: '/seller/dashboard', label: 'Accueil', icon: Home, end: true },
  { to: '/seller/products', label: 'Produits', icon: Boxes },
  { to: '/seller/orders', label: 'Commandes', icon: ClipboardList },
  { to: '/seller/store', label: 'Boutique', icon: Store },
  { to: '/profile', label: 'Profil', icon: User },
];

export const MobileNav: React.FC = () => {
  const { user } = useAuth();
  const { pathname } = useLocation();

  // Pas de barre mobile dans l'administration : l'écran a besoin de toute la largeur
  if (pathname.startsWith('/admin')) return null;

  const items: Item[] = pathname.startsWith('/driver')
    ? DRIVER
    : pathname.startsWith('/seller')
      ? SELLER
      : [
          { to: '/', label: 'Accueil', icon: Home, end: true },
          { to: '/marketplace', label: 'Marché', icon: ShoppingBag },
          { to: '/send-package', label: 'Envoyer', icon: Package, primary: true },
          { to: '/tracking', label: 'Suivi', icon: Search },
          { to: user ? '/profile' : '/login', label: user ? 'Profil' : 'Connexion', icon: User },
        ];

  return (
    <nav
      aria-label="Navigation mobile"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-paper/95 backdrop-blur-md border-t border-slate-200 pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="flex items-stretch justify-around h-16 px-1">
        {items.map((item) => (
          <li key={item.to + item.label} className="flex-1">
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'relative h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors',
                  isActive ? 'text-ink' : 'text-slate-500'
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && !item.primary && <span className="absolute top-0 h-0.5 w-8 bg-zem rounded-b" aria-hidden="true" />}
                  {item.primary ? (
                    <span className="-mt-6 w-12 h-12 rounded-xl bg-zem text-ink flex items-center justify-center shadow-md border-4 border-paper">
                      <item.icon className="w-5 h-5" />
                    </span>
                  ) : (
                    <item.icon className="w-5 h-5" />
                  )}
                  <span className={cn(item.primary && 'font-semibold text-ink')}>{item.label}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
};
