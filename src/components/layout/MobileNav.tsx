import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  Home,
  ShoppingBag,
  Package,
  User,
  Bike,
  Coins,
  MapPin,
  Store,
  Boxes,
  ClipboardList,
  Search,
} from 'lucide-react';

export const MobileNav: React.FC = () => {
  const { user } = useAuth();
  const location = useLocation();

  // Determine role perspective based on URL route or user role
  const isDriverArea = location.pathname.startsWith('/driver');
  const isSellerArea = location.pathname.startsWith('/seller');

  // Customer / Default Navigation
  if (!isDriverArea && !isSellerArea) {
    return (
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 safe-area-pb">
        <div className="flex items-center justify-around h-16 px-2">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `flex flex-col items-center justify-center w-full py-1 text-[11px] font-medium transition-colors ${
                isActive ? 'text-slate-900 font-semibold' : 'text-slate-500 hover:text-slate-700'
              }`
            }
          >
            <Home className="w-5 h-5 mb-0.5" />
            <span>Accueil</span>
          </NavLink>

          <NavLink
            to="/marketplace"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center w-full py-1 text-[11px] font-medium transition-colors ${
                isActive ? 'text-slate-900 font-semibold' : 'text-slate-500 hover:text-slate-700'
              }`
            }
          >
            <ShoppingBag className="w-5 h-5 mb-0.5" />
            <span>Marché</span>
          </NavLink>

          <NavLink
            to="/send-package"
            className="flex flex-col items-center justify-center w-full py-1 -mt-5"
          >
            <div className="w-12 h-12 rounded-full bg-slate-900 text-white flex items-center justify-center shadow-lg border-4 border-white active:scale-95 transition-transform">
              <Package className="w-5 h-5 text-emerald-400" />
            </div>
            <span className="text-[10px] font-semibold text-slate-800 mt-1">Envoyer</span>
          </NavLink>

          <NavLink
            to="/tracking"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center w-full py-1 text-[11px] font-medium transition-colors ${
                isActive ? 'text-slate-900 font-semibold' : 'text-slate-500 hover:text-slate-700'
              }`
            }
          >
            <Search className="w-5 h-5 mb-0.5" />
            <span>Suivi</span>
          </NavLink>

          <NavLink
            to={user ? "/profile" : "/login"}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center w-full py-1 text-[11px] font-medium transition-colors ${
                isActive ? 'text-slate-900 font-semibold' : 'text-slate-500 hover:text-slate-700'
              }`
            }
          >
            <User className="w-5 h-5 mb-0.5" />
            <span>{user ? 'Profil' : 'Connexion'}</span>
          </NavLink>
        </div>
      </nav>
    );
  }

  // Driver Navigation: Accueil, Livraisons, Carte, Gains, Profil
  if (isDriverArea) {
    return (
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 safe-area-pb">
        <div className="flex items-center justify-around h-16 px-2">
          <NavLink
            to="/driver/dashboard"
            end
            className={({ isActive }) =>
              `flex flex-col items-center justify-center w-full py-1 text-[11px] font-medium transition-colors ${
                isActive ? 'text-blue-600 font-semibold' : 'text-slate-500'
              }`
            }
          >
            <Bike className="w-5 h-5 mb-0.5" />
            <span>Accueil</span>
          </NavLink>

          <NavLink
            to="/driver/deliveries"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center w-full py-1 text-[11px] font-medium transition-colors ${
                isActive ? 'text-blue-600 font-semibold' : 'text-slate-500'
              }`
            }
          >
            <Package className="w-5 h-5 mb-0.5" />
            <span>Missions</span>
          </NavLink>

          <NavLink
            to="/driver/map"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center w-full py-1 text-[11px] font-medium transition-colors ${
                isActive ? 'text-blue-600 font-semibold' : 'text-slate-500'
              }`
            }
          >
            <MapPin className="w-5 h-5 mb-0.5" />
            <span>Carte</span>
          </NavLink>

          <NavLink
            to="/driver/earnings"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center w-full py-1 text-[11px] font-medium transition-colors ${
                isActive ? 'text-blue-600 font-semibold' : 'text-slate-500'
              }`
            }
          >
            <Coins className="w-5 h-5 mb-0.5" />
            <span>Gains</span>
          </NavLink>

          <NavLink
            to="/profile"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center w-full py-1 text-[11px] font-medium transition-colors ${
                isActive ? 'text-blue-600 font-semibold' : 'text-slate-500'
              }`
            }
          >
            <User className="w-5 h-5 mb-0.5" />
            <span>Profil</span>
          </NavLink>
        </div>
      </nav>
    );
  }

  // Seller Navigation: Dashboard, Produits, Commandes, Boutique, Profil
  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 safe-area-pb">
      <div className="flex items-center justify-around h-16 px-2">
        <NavLink
          to="/seller/dashboard"
          end
          className={({ isActive }) =>
            `flex flex-col items-center justify-center w-full py-1 text-[11px] font-medium transition-colors ${
              isActive ? 'text-emerald-600 font-semibold' : 'text-slate-500'
            }`
          }
        >
          <Home className="w-5 h-5 mb-0.5" />
          <span>Dashboard</span>
        </NavLink>

        <NavLink
          to="/seller/products"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center w-full py-1 text-[11px] font-medium transition-colors ${
              isActive ? 'text-emerald-600 font-semibold' : 'text-slate-500'
            }`
          }
        >
          <Boxes className="w-5 h-5 mb-0.5" />
          <span>Produits</span>
        </NavLink>

        <NavLink
          to="/seller/orders"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center w-full py-1 text-[11px] font-medium transition-colors ${
              isActive ? 'text-emerald-600 font-semibold' : 'text-slate-500'
            }`
          }
        >
          <ClipboardList className="w-5 h-5 mb-0.5" />
          <span>Commandes</span>
        </NavLink>

        <NavLink
          to="/seller/store"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center w-full py-1 text-[11px] font-medium transition-colors ${
              isActive ? 'text-emerald-600 font-semibold' : 'text-slate-500'
            }`
          }
        >
          <Store className="w-5 h-5 mb-0.5" />
          <span>Boutique</span>
        </NavLink>

        <NavLink
          to="/profile"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center w-full py-1 text-[11px] font-medium transition-colors ${
              isActive ? 'text-emerald-600 font-semibold' : 'text-slate-500'
            }`
          }
        >
          <User className="w-5 h-5 mb-0.5" />
          <span>Profil</span>
        </NavLink>
      </div>
    </nav>
  );
};
