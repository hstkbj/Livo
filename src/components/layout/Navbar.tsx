import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useCart } from '../../contexts/CartContext';
import { useNotifications } from '../../hooks/useNotifications';
import { Logo } from '../brand/Logo';
import { Button } from '../ui/Button';
import { cn, formatDate } from '../../lib/utils';
import {
  Package,
  ShoppingBag,
  Bell,
  User,
  LogOut,
  Store,
  Bike,
  ShieldCheck,
  Menu,
  X,
  Download,
  Search,
  ClipboardList,
} from 'lucide-react';

interface NavbarProps {
  onOpenCart?: () => void;
}

const ROLE_LABEL: Record<string, string> = {
  customer: 'Client',
  seller: 'Vendeur',
  driver: 'Livreur',
  admin: 'Administrateur',
  superadmin: 'Super administrateur',
};

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'px-3 py-2 text-sm font-medium transition-colors border-b-2 -mb-px',
    isActive ? 'text-ink border-zem' : 'text-slate-600 border-transparent hover:text-ink'
  );

export const Navbar: React.FC<NavbarProps> = ({ onOpenCart }) => {
  const { user, signOut } = useAuth();
  const { itemCount } = useCart();
  const navigate = useNavigate();
  const { items: notifications, unreadCount, markRead, markAllRead } = useNotifications(user?.id);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Fermeture des menus au clic extérieur ou sur Échap
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) setUserMenuOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotificationsOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setUserMenuOpen(false);
        setNotificationsOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const handleInstallPWA = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') setDeferredPrompt(null);
  };

  const handleSignOut = async () => {
    await signOut();
    setUserMenuOpen(false);
    setMobileMenuOpen(false);
    navigate('/');
  };

  const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';
  const workspace = user
    ? isAdmin
      ? { to: '/admin', label: 'Administration', icon: ShieldCheck }
      : user.role === 'seller'
        ? { to: '/seller/dashboard', label: 'Ma boutique', icon: Store }
        : user.role === 'driver'
          ? { to: '/driver/dashboard', label: 'Espace livreur', icon: Bike }
          : null
    : null;

  const initial = (user?.full_name || user?.email || '?').charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200 bg-paper/95 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="shrink-0 rounded-lg" aria-label="Livo, retour à l'accueil">
          <Logo />
        </Link>

        <nav className="hidden md:flex items-end self-stretch gap-1" aria-label="Navigation principale">
          <NavLink to="/marketplace" className={navLinkClass} style={{ alignSelf: 'center' }}>
            Marketplace
          </NavLink>
          <NavLink to="/send-package" className={navLinkClass} style={{ alignSelf: 'center' }}>
            Envoyer un colis
          </NavLink>
          <NavLink to="/receive-package" className={navLinkClass} style={{ alignSelf: 'center' }}>
            Recevoir un colis
          </NavLink>
          <NavLink to="/tracking" className={navLinkClass} style={{ alignSelf: 'center' }}>
            Suivre un colis
          </NavLink>
        </nav>

        <div className="flex items-center gap-1.5">
          {deferredPrompt && (
            <button
              onClick={handleInstallPWA}
              className="hidden lg:inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-xs font-semibold border border-slate-300 text-ink hover:border-ink transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Installer l'application
            </button>
          )}

          {workspace && (
            <Link
              to={workspace.to}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-xs font-semibold bg-ink text-paper hover:bg-slate-800 transition-colors"
            >
              <workspace.icon className="w-3.5 h-3.5 text-zem" />
              {workspace.label}
            </Link>
          )}

          <button
            onClick={onOpenCart}
            aria-label={`Panier, ${itemCount} article${itemCount > 1 ? 's' : ''}`}
            className="relative w-10 h-10 inline-flex items-center justify-center rounded-lg text-ink hover:bg-slate-100 transition-colors"
          >
            <ShoppingBag className="w-5 h-5" />
            {itemCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1 rounded-full bg-zem text-ink text-[11px] font-bold flex items-center justify-center">
                {itemCount}
              </span>
            )}
          </button>

          {user && (
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => {
                  setNotificationsOpen((v) => !v);
                  setUserMenuOpen(false);
                }}
                aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} non lue${unreadCount > 1 ? 's' : ''}` : 'Notifications'}
                aria-expanded={notificationsOpen}
                className="relative w-10 h-10 inline-flex items-center justify-center rounded-lg text-ink hover:bg-slate-100 transition-colors"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1 rounded-full bg-laterite text-white text-[11px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-[22rem] max-w-[calc(100vw-2rem)] rounded-xl bg-white border border-slate-200 shadow-lg z-50 text-left">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
                    <span className="text-sm font-semibold text-ink">Notifications</span>
                    {unreadCount > 0 && (
                      <button onClick={markAllRead} className="text-xs font-medium text-savane hover:underline">
                        Tout marquer comme lu
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="text-sm text-slate-500 py-8 text-center">Rien de neuf pour le moment.</p>
                    ) : (
                      notifications.slice(0, 20).map((n) => (
                        <button
                          key={n.id}
                          onClick={() => {
                            markRead(n.id);
                            if (n.link) navigate(n.link);
                            setNotificationsOpen(false);
                          }}
                          className={cn(
                            'w-full text-left px-4 py-3 text-sm hover:bg-slate-50 transition-colors flex gap-3',
                            !n.is_read && 'bg-amber-50/60'
                          )}
                        >
                          <span
                            className={cn('mt-1.5 w-2 h-2 rounded-full shrink-0', n.is_read ? 'bg-transparent' : 'bg-zem-deep')}
                            aria-hidden="true"
                          />
                          <span className="min-w-0">
                            <span className="block font-semibold text-ink">{n.title}</span>
                            <span className="block text-slate-600 text-[13px] leading-snug">{n.message}</span>
                            <span className="block text-[11px] text-slate-400 mt-0.5">{formatDate(n.created_at)}</span>
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {user ? (
            <div className="relative" ref={userMenuRef}>
              <button
                onClick={() => {
                  setUserMenuOpen((v) => !v);
                  setNotificationsOpen(false);
                }}
                aria-expanded={userMenuOpen}
                aria-label="Menu du compte"
                className="flex items-center gap-2 pl-1 pr-2 h-10 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <span className="w-8 h-8 rounded-lg bg-zem text-ink text-sm font-bold flex items-center justify-center font-display">
                  {initial}
                </span>
                <span className="hidden lg:inline text-sm font-medium text-ink max-w-[120px] truncate">
                  {user.full_name || user.email.split('@')[0]}
                </span>
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-xl bg-white border border-slate-200 shadow-lg p-1.5 z-50 text-left">
                  <div className="px-3 py-2.5 border-b border-slate-100 mb-1">
                    <p className="text-sm font-semibold text-ink truncate">{user.full_name || 'Mon compte'}</p>
                    <p className="text-xs text-slate-500 truncate">{user.email}</p>
                    <p className="text-xs text-savane font-medium mt-1">{ROLE_LABEL[user.role] ?? user.role}</p>
                  </div>

                  <MenuLink to="/profile" icon={User} onClick={() => setUserMenuOpen(false)}>
                    Mon profil
                  </MenuLink>
                  <MenuLink to="/my-orders" icon={ClipboardList} onClick={() => setUserMenuOpen(false)}>
                    Mes commandes
                  </MenuLink>
                  <MenuLink to="/my-deliveries" icon={Package} onClick={() => setUserMenuOpen(false)}>
                    Mes colis
                  </MenuLink>
                  {workspace && (
                    <MenuLink to={workspace.to} icon={workspace.icon} onClick={() => setUserMenuOpen(false)}>
                      {workspace.label}
                    </MenuLink>
                  )}

                  <div className="my-1 border-t border-slate-100" />
                  <button
                    onClick={handleSignOut}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-laterite hover:bg-rose-50 font-medium"
                  >
                    <LogOut className="w-4 h-4" />
                    Se déconnecter
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <Link to="/login" className="hidden sm:block">
                <Button variant="ghost" size="sm">
                  Connexion
                </Button>
              </Link>
              <Link to="/register">
                <Button variant="primary" size="sm">
                  Créer un compte
                </Button>
              </Link>
            </div>
          )}

          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden w-10 h-10 inline-flex items-center justify-center rounded-lg text-ink hover:bg-slate-100"
            aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-paper px-4 py-3 text-left">
          <nav className="flex flex-col" aria-label="Navigation mobile">
            {[
              { to: '/marketplace', label: 'Marketplace', icon: ShoppingBag },
              { to: '/send-package', label: 'Envoyer un colis', icon: Package },
              { to: '/receive-package', label: 'Recevoir un colis', icon: Package },
              { to: '/tracking', label: 'Suivre un colis', icon: Search },
            ].map((l) => (
              <Link
                key={l.to}
                to={l.to}
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 px-2 py-3 text-base font-medium text-ink border-b border-slate-200 last:border-0"
              >
                <l.icon className="w-5 h-5 text-slate-500" />
                {l.label}
              </Link>
            ))}
            {workspace && (
              <Link
                to={workspace.to}
                onClick={() => setMobileMenuOpen(false)}
                className="mt-2 flex items-center gap-3 px-3 py-3 rounded-lg bg-ink text-paper font-semibold"
              >
                <workspace.icon className="w-5 h-5 text-zem" />
                {workspace.label}
              </Link>
            )}
            {!user && (
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="mt-2 flex items-center justify-center px-3 py-3 rounded-lg border border-slate-300 text-ink font-semibold"
              >
                Connexion
              </Link>
            )}
          </nav>
        </div>
      )}
    </header>
  );
};

const MenuLink: React.FC<{
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  children: React.ReactNode;
}> = ({ to, icon: Icon, onClick, children }) => (
  <Link to={to} onClick={onClick} className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-slate-700 hover:bg-slate-50 hover:text-ink">
    <Icon className="w-4 h-4 text-slate-500" />
    {children}
  </Link>
);
