import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../brand/Logo';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}

/** Page d'authentification : formulaire à droite, panneau de marque à gauche (écrans larges). */
export const AuthLayout: React.FC<AuthLayoutProps> = ({ title, subtitle, children, footer }) => (
  <div className="min-h-[calc(100vh-4rem)] grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
    <aside className="hidden lg:flex relative overflow-hidden bg-ink text-paper flex-col justify-between p-12">
      <Link to="/" aria-label="Livo, accueil">
        <Logo tone="light" size="lg" />
      </Link>

      <svg
        className="absolute -right-24 top-24 w-[34rem] opacity-90 pointer-events-none"
        viewBox="0 0 520 560"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M440 30V250q0 50-50 50H190q-50 0-50 50v120"
          stroke="#1D3A32"
          strokeWidth="26"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M440 30V250q0 50-50 50H190q-50 0-50 50v120"
          stroke="#FFC21A"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray="2 20"
        />
        <circle cx="440" cy="30" r="18" fill="#10231E" stroke="#FFC21A" strokeWidth="7" />
        <circle cx="140" cy="490" r="34" fill="#FFC21A" />
        <circle cx="140" cy="490" r="12" fill="#10231E" />
      </svg>

      <div className="relative max-w-sm">
        <p className="font-display text-4xl font-semibold leading-[1.1] tracking-tight">
          Du commerçant du quartier jusqu'à votre porte.
        </p>
        <p className="mt-4 text-slate-300 text-[15px] leading-relaxed">
          Cotonou, Calavi et Porto-Novo : commandez, envoyez un colis et suivez votre livreur en direct.
        </p>
      </div>
    </aside>

    <section className="flex items-center justify-center px-4 py-10 sm:px-8">
      <div className="w-full max-w-md text-left">
        <Link to="/" className="lg:hidden inline-block mb-8" aria-label="Livo, accueil">
          <Logo />
        </Link>
        <h1 className="text-3xl font-bold text-ink">{title}</h1>
        <p className="mt-2 text-sm text-slate-600">{subtitle}</p>
        <div className="mt-8">{children}</div>
        <div className="mt-8 pt-6 border-t border-slate-200 text-sm text-slate-600">{footer}</div>
      </div>
    </section>
  </div>
);
