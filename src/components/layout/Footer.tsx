import React from 'react';
import { Link } from 'react-router-dom';
import { Package, ShieldCheck, MapPin } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-slate-200 bg-white text-slate-600 text-xs mt-auto pb-20 md:pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8 text-left">
          {/* Col 1: Brand info */}
          <div className="space-y-3 md:col-span-1">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center font-bold text-sm">
                <span className="text-emerald-400">L</span>ivo
              </div>
              <span className="font-bold text-slate-900 text-base">Livo Bénin</span>
            </div>
            <p className="text-slate-500 leading-relaxed text-xs">
              Livrez simplement, localement. Plateforme moderne de livraison directe de colis de point A à B et marketplace de proximité.
            </p>
            <div className="flex items-center gap-1.5 text-emerald-700 text-xs font-medium">
              <MapPin className="w-3.5 h-3.5" />
              <span>Cotonou &bull; Abomey-Calavi &bull; Bénin</span>
            </div>
          </div>

          {/* Col 2: Services */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Services</h4>
            <ul className="space-y-1.5">
              <li>
                <Link to="/send-package" className="hover:text-slate-900 transition-colors">
                  Envoyer un colis (A → B)
                </Link>
              </li>
              <li>
                <Link to="/receive-package" className="hover:text-slate-900 transition-colors">
                  Recevoir par code de livraison
                </Link>
              </li>
              <li>
                <Link to="/marketplace" className="hover:text-slate-900 transition-colors">
                  Marketplace locale
                </Link>
              </li>
              <li>
                <Link to="/tracking" className="hover:text-slate-900 transition-colors">
                  Suivi GPS de livraison
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Partenaires & Métiers */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Espaces</h4>
            <ul className="space-y-1.5">
              <li>
                <Link to="/seller/dashboard" className="hover:text-slate-900 transition-colors">
                  Ouvrir sa boutique (Vendeurs)
                </Link>
              </li>
              <li>
                <Link to="/driver/dashboard" className="hover:text-slate-900 transition-colors">
                  Devenir coursier (Livreurs)
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-slate-900 transition-colors">
                  Console d'administration
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4: Architecture & Sécurité */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Architecture</h4>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-[11px] space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Supabase & Row Level Security</span>
              </div>
              <p className="text-slate-500 leading-tight">
                Authentification sécurisée, géolocalisation Leaflet, PWA installable et préparation FedaPay.
              </p>
            </div>
          </div>
        </div>

        <div className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2 text-slate-400 text-[11px]">
          <p>&copy; {new Date().getFullYear()} Livo Technologies. Prototype professionnel.</p>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1 text-emerald-600 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Service opérationnel au Bénin
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
};
