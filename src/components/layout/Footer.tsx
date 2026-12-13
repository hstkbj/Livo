import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../brand/Logo';

const COLUMNS = [
  {
    title: 'Services',
    links: [
      { to: '/marketplace', label: 'Marketplace' },
      { to: '/send-package', label: 'Envoyer un colis' },
      { to: '/receive-package', label: 'Recevoir un colis' },
      { to: '/tracking', label: 'Suivre un colis' },
    ],
  },
  {
    title: 'Partenaires',
    links: [
      { to: '/register', label: 'Ouvrir une boutique' },
      { to: '/register', label: 'Devenir livreur' },
      { to: '/login', label: 'Connexion' },
    ],
  },
];

export const Footer: React.FC = () => (
  <footer className="hidden md:block bg-ink text-slate-300 mt-auto">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-[1.4fr_1fr_1fr] gap-10 text-left">
      <div>
        <Logo tone="light" />
        <p className="mt-4 text-sm text-slate-400 max-w-xs leading-relaxed">
          Livraison express et marketplace de proximité à Cotonou, Calavi et Porto-Novo.
        </p>
      </div>
      {COLUMNS.map((col) => (
        <nav key={col.title} aria-label={col.title}>
          <h2 className="font-display text-base font-semibold text-paper">{col.title}</h2>
          <ul className="mt-3 space-y-2">
            {col.links.map((l) => (
              <li key={l.label}>
                <Link to={l.to} className="text-sm text-slate-400 hover:text-zem transition-colors">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ))}
    </div>
    <div className="border-t border-white/10">
      <p className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 text-xs text-slate-500 text-left">
        © {new Date().getFullYear()} Livo. Tous droits réservés.
      </p>
    </div>
  </footer>
);
