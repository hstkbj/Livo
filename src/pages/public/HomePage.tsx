import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Package,
  ShoppingBag,
  ArrowRight,
  Search,
  MapPin,
  ShieldCheck,
  Zap,
  Bike,
  Store,
  Compass,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';

export const HomePage: React.FC = () => {
  const [trackingCode, setTrackingCode] = useState('');
  const navigate = useNavigate();

  const handleTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (trackingCode.trim()) {
      navigate(`/delivery/${trackingCode.trim().toUpperCase()}`);
    }
  };

  return (
    <div className="space-y-12 pb-16 text-left">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-slate-900 text-white rounded-3xl mx-4 sm:mx-6 lg:mx-8 mt-4 p-8 sm:p-14 border border-slate-800 shadow-xl">
        <div className="max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800/90 text-emerald-400 text-xs font-semibold border border-slate-700">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            Service disponible à Cotonou, Calavi & Porto-Novo
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight text-white">
            Livrez simplement, <br className="hidden sm:inline" />
            <span className="text-emerald-400">localement.</span>
          </h1>

          <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
            Plateforme de livraison urbaine au Bénin. Envoyez un colis à un proche en générant un code unique, ou achetez directement auprès des commerces de votre ville.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link to="/send-package">
              <Button variant="secondary" size="lg" className="shadow-md">
                <Package className="w-5 h-5" />
                Envoyer un colis
              </Button>
            </Link>
            <Link to="/marketplace">
              <Button
                variant="outline"
                size="lg"
                className="bg-slate-800/80 text-white border-slate-700 hover:bg-slate-700"
              >
                <ShoppingBag className="w-5 h-5 text-emerald-400" />
                Explorer la marketplace
              </Button>
            </Link>
          </div>
        </div>

        {/* Floating Tracking Search Form */}
        <div className="mt-10 pt-8 border-t border-slate-800/80 max-w-lg">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
            Suivi rapide de votre colis
          </p>
          <form onSubmit={handleTrackSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
              <input
                type="text"
                value={trackingCode}
                onChange={(e) => setTrackingCode(e.target.value)}
                placeholder="Ex: DEL-839241"
                className="w-full h-11 pl-10 pr-3 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono uppercase"
              />
            </div>
            <Button type="submit" variant="secondary" size="md">
              Suivre
            </Button>
          </form>
        </div>
      </section>

      {/* Two Core Pillars */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card 1: Direct Delivery A -> B */}
          <div className="p-8 rounded-2xl bg-white border border-slate-200 hover:border-slate-300 transition-shadow shadow-xs flex flex-col justify-between">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-100 flex items-center justify-center">
                <Package className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold text-slate-900">
                Livraison directe A → B par code
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Envoyez un colis sans connaître obligatoirement l'adresse exacte du destinataire. Vous renseignez votre point de départ, le système génère un code sécurisé, et votre destinataire valide sa destination.
              </p>
              <div className="space-y-2 pt-2 text-xs text-slate-500 font-medium">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 font-bold flex items-center justify-center text-[10px]">1</span>
                  <span>Vous préparez le colis et obtenez le code</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 font-bold flex items-center justify-center text-[10px]">2</span>
                  <span>Le destinataire entre le code et sa localisation</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 font-bold flex items-center justify-center text-[10px]">3</span>
                  <span>Un coursier est assigné et effectue le trajet</span>
                </div>
              </div>
            </div>

            <div className="pt-6 flex gap-3">
              <Link to="/send-package" className="flex-1">
                <Button variant="primary" className="w-full text-xs">
                  Envoyer un colis
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
              <Link to="/receive-package" className="flex-1">
                <Button variant="outline" className="w-full text-xs">
                  Recevoir par code
                </Button>
              </Link>
            </div>
          </div>

          {/* Card 2: Marketplace */}
          <div className="p-8 rounded-2xl bg-white border border-slate-200 hover:border-slate-300 transition-shadow shadow-xs flex flex-col justify-between">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 border border-blue-100 flex items-center justify-center">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold text-slate-900">
                Marketplace des commerces locaux
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Achetez des produits auprès de commerçants indépendants du Bénin. Passez commande en quelques clics et faites-vous livrer rapidement à domicile ou au bureau.
              </p>
              <div className="space-y-2 pt-2 text-xs text-slate-500 font-medium">
                <div className="flex items-center gap-2">
                  <Store className="w-4 h-4 text-slate-600" />
                  <span>Boutiques vérifiées et produits locaux</span>
                </div>
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-slate-600" />
                  <span>Panier simple et commande immédiate</span>
                </div>
                <div className="flex items-center gap-2">
                  <Bike className="w-4 h-4 text-slate-600" />
                  <span>Livraison automatique couplée à la commande</span>
                </div>
              </div>
            </div>

            <div className="pt-6 flex gap-3">
              <Link to="/marketplace" className="flex-1">
                <Button variant="primary" className="w-full text-xs">
                  Voir les boutiques
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
              <Link to="/seller/dashboard" className="flex-1">
                <Button variant="outline" className="w-full text-xs">
                  Devenir vendeur
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Professional Trust Badges (No fake stats, strictly architectural features) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="p-8 rounded-2xl bg-slate-100 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-emerald-600 shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-900">Géolocalisation & Carte</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Calcul précis des distances et suivi du coursier sur carte interactive.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-blue-600 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-900">Sécurité Supabase</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Données protégées avec Row Level Security et authentification robuste.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-purple-600 shrink-0">
              <Bike className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-900">PWA Mobile-First</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Installable sur smartphone sans passer par un store d'applications.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
