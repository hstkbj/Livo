import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useCart } from '../../contexts/CartContext';
import { notificationService } from '../../services/notificationService';
import { NotificationItem } from '../../types/database.types';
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
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface NavbarProps {
  onOpenCart?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenCart }) => {
  const { user, signOut, switchRole } = useAuth();
  const { itemCount } = useCart();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  // Capture PWA install prompt
  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallPWA = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  // Load user notifications
  useEffect(() => {
    if (user?.id) {
      notificationService.getUserNotifications(user.id).then(setNotifications);
    }
  }, [user?.id]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleSignOut = async () => {
    await signOut();
    setUserMenuOpen(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200 bg-white/95 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-2.5 group shrink-0">
          <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold text-lg shadow-sm group-hover:bg-slate-800 transition-colors">
            <span className="text-emerald-400">L</span>ivo
          </div>
          <div className="flex flex-col">
            <span className="text-base font-bold tracking-tight text-slate-900 leading-none">
              Livo
            </span>
            <span className="text-[10px] font-medium text-slate-500 tracking-wider uppercase mt-0.5">
              Bénin Express
            </span>
          </div>
        </Link>

        {/* Desktop Navigation Links */}
        <nav className="hidden md:flex items-center gap-1 text-sm font-medium text-slate-600">
          <Link
            to="/marketplace"
            className="px-3 py-2 rounded-lg hover:text-slate-900 hover:bg-slate-50 transition-colors flex items-center gap-1.5"
          >
            <ShoppingBag className="w-4 h-4 text-slate-500" />
            Marketplace
          </Link>
          <Link
            to="/send-package"
            className="px-3 py-2 rounded-lg hover:text-slate-900 hover:bg-slate-50 transition-colors flex items-center gap-1.5"
          >
            <Package className="w-4 h-4 text-emerald-600" />
            Envoyer un colis
          </Link>
          <Link
            to="/receive-package"
            className="px-3 py-2 rounded-lg hover:text-slate-900 hover:bg-slate-50 transition-colors"
          >
            Recevoir un colis
          </Link>
          <Link
            to="/tracking"
            className="px-3 py-2 rounded-lg hover:text-slate-900 hover:bg-slate-50 transition-colors flex items-center gap-1.5"
          >
            <Search className="w-4 h-4 text-slate-400" />
            Suivre
          </Link>
        </nav>

        {/* Right Action Icons & Auth */}
        <div className="flex items-center gap-2">
          {/* PWA Install Button if available */}
          {deferredPrompt && (
            <button
              onClick={handleInstallPWA}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors"
              title="Installer l'application sur votre appareil"
            >
              <Download className="w-3.5 h-3.5" />
              Installer l'App
            </button>
          )}

          {/* Cart Trigger */}
          <button
            onClick={onOpenCart}
            aria-label="Panier d'achats"
            className="relative p-2 rounded-xl text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <ShoppingBag className="w-5 h-5" />
            {itemCount > 0 && (
              <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center">
                {itemCount}
              </span>
            )}
          </button>

          {/* Notifications Trigger */}
          {user && (
            <div className="relative">
              <button
                onClick={() => setNotificationsOpen(!notificationsOpen)}
                aria-label="Notifications"
                className="relative p-2 rounded-xl text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-rose-500" />
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-white border border-slate-200 shadow-xl p-3 z-50 text-left">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                    <span className="text-xs font-bold text-slate-900">Notifications</span>
                    <span className="text-[11px] text-slate-400">{notifications.length} au total</span>
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-2">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">Aucune notification pour le moment.</p>
                    ) : (
                      notifications.slice(0, 5).map((n) => (
                        <div
                          key={n.id}
                          onClick={() => {
                            notificationService.markAsRead(n.id);
                            if (n.link) navigate(n.link);
                            setNotificationsOpen(false);
                          }}
                          className={`p-2.5 rounded-xl text-xs cursor-pointer transition-colors ${
                            n.is_read ? 'bg-slate-50 text-slate-600' : 'bg-emerald-50 text-emerald-950 font-medium'
                          }`}
                        >
                          <p className="font-semibold">{n.title}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* User Profile / Auth Action */}
          {user ? (
            <div className="relative">
              <button
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-slate-100 transition-colors"
              >
                <div className="w-8 h-8 rounded-full bg-slate-900 text-white text-xs font-bold flex items-center justify-center">
                  {user.full_name?.charAt(0).toUpperCase() || user.email.charAt(0).toUpperCase()}
                </div>
                <span className="hidden sm:inline text-xs font-semibold text-slate-800 max-w-[100px] truncate">
                  {user.full_name || user.email.split('@')[0]}
                </span>
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white border border-slate-200 shadow-xl p-2 z-50 text-left">
                  <div className="px-3 py-2 border-b border-slate-100 mb-1">
                    <p className="text-xs font-bold text-slate-900 truncate">{user.full_name || 'Utilisateur'}</p>
                    <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
                    <div className="mt-1.5">
                      <Badge variant="default" className="text-[10px] uppercase font-bold tracking-wider">
                        Rôle: {user.role}
                      </Badge>
                    </div>
                  </div>

                  <div className="space-y-0.5 text-xs text-slate-700">
                    <Link
                      to="/profile"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-50"
                    >
                      <User className="w-3.5 h-3.5" />
                      Mon Profil
                    </Link>
                    <Link
                      to="/my-deliveries"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-50"
                    >
                      <Package className="w-3.5 h-3.5" />
                      Mes Colis
                    </Link>
                    <Link
                      to="/my-orders"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-50"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      Mes Commandes
                    </Link>

                    {/* Quick switch between spaces */}
                    <div className="my-1 border-t border-slate-100" />
                    <p className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase">Espaces métiers</p>

                    <Link
                      to="/seller/dashboard"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-50 text-emerald-800 font-medium"
                    >
                      <Store className="w-3.5 h-3.5 text-emerald-600" />
                      Espace Vendeur
                    </Link>
                    <Link
                      to="/driver/dashboard"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-50 text-blue-800 font-medium"
                    >
                      <Bike className="w-3.5 h-3.5 text-blue-600" />
                      Espace Livreur
                    </Link>
                    <Link
                      to="/admin"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-50 text-slate-800 font-medium"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-slate-600" />
                      SuperAdmin
                    </Link>

                    <div className="my-1 border-t border-slate-100" />
                    <button
                      onClick={handleSignOut}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-rose-600 hover:bg-rose-50 font-medium"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Se déconnecter
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link to="/login">
                <Button variant="ghost" size="sm">
                  Connexion
                </Button>
              </Link>
              <Link to="/register">
                <Button variant="primary" size="sm">
                  S'inscrire
                </Button>
              </Link>
            </div>
          )}

          {/* Mobile hamburger menu trigger */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 rounded-xl text-slate-700 hover:bg-slate-100"
            aria-label="Menu"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3 text-left">
          <nav className="flex flex-col space-y-1">
            <Link
              to="/marketplace"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              <ShoppingBag className="w-4 h-4 text-emerald-600" />
              Marketplace Produits
            </Link>
            <Link
              to="/send-package"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              <Package className="w-4 h-4 text-emerald-600" />
              Envoyer un colis (A → B)
            </Link>
            <Link
              to="/receive-package"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              <Download className="w-4 h-4 text-slate-600" />
              Recevoir un colis (Saisir code)
            </Link>
            <Link
              to="/tracking"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              <Search className="w-4 h-4 text-slate-500" />
              Suivre une livraison
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
};
