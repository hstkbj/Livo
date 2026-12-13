import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Bike, Package, ShoppingBag, Store } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../contexts/AuthContext';

const STEPS = [
  {
    title: 'Vous décrivez le colis',
    text: "Indiquez votre adresse de départ et ce que vous envoyez. Vous recevez un code de suivi tout de suite.",
  },
  {
    title: 'Le destinataire donne son adresse',
    text: "Il saisit le code et choisit où se faire livrer. Vous n'avez pas besoin de connaître son adresse exacte.",
  },
  {
    title: 'Un livreur prend la course',
    text: "Le prix est calculé selon la distance. Vous suivez le livreur sur la carte jusqu'à la remise du colis.",
  },
];

export const HomePage: React.FC = () => {
  const [code, setCode] = useState('');
  const navigate = useNavigate();
  const { user } = useAuth();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = code.trim().toUpperCase();
    if (clean) navigate(`/delivery/${encodeURIComponent(clean)}`);
  };

  return (
    <div className="text-left">
      {/* Accueil : le colis et son code de suivi au premier plan */}
      <section className="relative overflow-hidden bg-ink text-paper">
        <svg
          className="hidden lg:block absolute -right-10 top-3 w-[34rem] max-w-none pointer-events-none"
          viewBox="0 0 620 560"
          fill="none"
          aria-hidden="true"
        >
          <path d="M520 20V250q0 55-55 55H215q-55 0-55 55v150" stroke="#1D3A32" strokeWidth="28" strokeLinecap="round" />
          <path
            className="route-draw"
            style={{ ['--route-length' as string]: 1100 }}
            d="M520 20V250q0 55-55 55H215q-55 0-55 55v150"
            stroke="#FFC21A"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <circle cx="520" cy="20" r="18" fill="#10231E" stroke="#FFC21A" strokeWidth="7" />
          <circle cx="160" cy="520" r="34" fill="#FFC21A" />
          <circle cx="160" cy="520" r="12" fill="#10231E" />
        </svg>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-20 grid grid-cols-1 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-12 items-center">
          <div>
            <h1 className="font-display font-semibold text-[2rem] sm:text-5xl lg:text-6xl leading-[1.06] tracking-tight max-w-2xl">
              Vos colis et vos achats, livrés à Cotonou, Calavi et Porto-Novo.
            </h1>
            <p className="mt-5 sm:mt-6 text-base sm:text-lg text-slate-300 max-w-xl leading-relaxed">
              Envoyez un colis à un proche ou commandez chez les commerçants de votre quartier. Un livreur, un code,
              un suivi en direct.
            </p>
            <div className="mt-7 sm:mt-8 flex flex-wrap gap-3">
              <Link to="/send-package">
                <Button variant="primary" size="lg">
                  <Package className="w-5 h-5" />
                  Envoyer un colis
                </Button>
              </Link>
              <Link to="/marketplace">
                <Button size="lg" variant="outline" className="bg-transparent text-paper border-slate-500 hover:bg-white/10 hover:border-paper">
                  <ShoppingBag className="w-5 h-5 text-zem" />
                  Parcourir la marketplace
                </Button>
              </Link>
            </div>
          </div>

          {/* Bon de suivi */}
          <form
            onSubmit={submit}
            className="relative bg-paper text-ink rounded-xl p-6 sm:p-7 shadow-xl lg:rotate-[1.2deg]"
            aria-label="Suivre un colis"
          >
            <div className="absolute left-0 right-0 top-[4.9rem] border-t-2 border-dashed border-slate-300" aria-hidden="true" />
            <span className="absolute -left-2.5 top-[4.9rem] -mt-2.5 w-5 h-5 rounded-full bg-ink" aria-hidden="true" />
            <span className="absolute -right-2.5 top-[4.9rem] -mt-2.5 w-5 h-5 rounded-full bg-ink" aria-hidden="true" />

            <h2 className="font-display text-2xl font-semibold h-[3.4rem]">Où est mon colis ?</h2>
            <label htmlFor="home-track" className="block text-sm font-medium text-slate-700 mt-9">
              Code de suivi
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="home-track"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="LIV-7K3M9PA"
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                className="min-w-0 flex-1 h-12 px-3.5 rounded-lg border border-slate-300 bg-white font-mono text-base uppercase tracking-wider placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400 focus:outline-none focus:border-ink focus:ring-1 focus:ring-ink"
              />
              <Button type="submit" variant="dark" size="lg">
                Suivre
              </Button>
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Vous avez reçu un code à donner à l'expéditeur ?{' '}
              <Link to="/receive-package" className="font-semibold text-ink underline underline-offset-2">
                Indiquer mon adresse
              </Link>
            </p>
          </form>
        </div>
      </section>

      {/* Envoyer un colis : une vraie séquence en trois étapes */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-bold">Envoyer un colis sans connaître l'adresse</h2>
          <p className="mt-3 text-slate-600">
            L'expéditeur et le destinataire n'ont pas à se mettre d'accord par téléphone : le code de suivi fait le lien.
          </p>
        </div>
        <ol className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-x-10 gap-y-8">
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative pl-14">
              <span className="absolute left-0 top-0 w-10 h-10 rounded-lg bg-zem text-ink font-display font-bold text-lg flex items-center justify-center">
                {i + 1}
              </span>
              <h3 className="text-lg font-semibold">{s.title}</h3>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{s.text}</p>
            </li>
          ))}
        </ol>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link to="/send-package">
            <Button variant="dark">
              Envoyer un colis
              <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
          <Link to="/receive-package">
            <Button variant="outline">J'ai reçu un code</Button>
          </Link>
        </div>
      </section>

      {/* Les deux côtés du service */}
      <section className="border-y border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-2 md:divide-x divide-slate-200">
          <div className="md:pr-12 pb-10 md:pb-0">
            <Store className="w-7 h-7 text-savane" />
            <h2 className="mt-4 text-2xl font-bold">Vous tenez une boutique ?</h2>
            <p className="mt-2 text-slate-600 max-w-md">
              Créez votre boutique, publiez vos produits et recevez les commandes. La livraison est incluse : quand une
              commande est prête, un livreur est appelé automatiquement.
            </p>
            <Link to={user?.role === 'seller' ? '/seller/dashboard' : '/register'} className="inline-block mt-5">
              <Button variant="secondary">{user?.role === 'seller' ? 'Ouvrir ma boutique' : 'Ouvrir ma boutique sur Livo'}</Button>
            </Link>
          </div>
          <div className="md:pl-12 pt-10 md:pt-0 border-t border-slate-200 md:border-t-0">
            <Bike className="w-7 h-7 text-savane" />
            <h2 className="mt-4 text-2xl font-bold">Vous avez une moto ?</h2>
            <p className="mt-2 text-slate-600 max-w-md">
              Devenez livreur partenaire : choisissez vos courses, suivez vos gains course après course et travaillez
              quand vous le souhaitez, dans votre ville.
            </p>
            <Link to={user?.role === 'driver' ? '/driver/dashboard' : '/register'} className="inline-block mt-5">
              <Button variant="secondary">{user?.role === 'driver' ? 'Ouvrir mon espace livreur' : 'Devenir livreur'}</Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
