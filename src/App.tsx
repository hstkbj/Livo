import React, { Suspense, lazy, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { CartProvider } from './contexts/CartContext';
import { Navbar } from './components/layout/Navbar';
import { MobileNav } from './components/layout/MobileNav';
import { Footer } from './components/layout/Footer';
import { CartDrawer } from './components/layout/CartDrawer';
import { RequireRole } from './components/auth/RequireRole';
import { DemoBanner } from './components/layout/DemoBanner';

// Public Pages
import { HomePage } from './pages/public/HomePage';
import { MarketplacePage } from './pages/public/MarketplacePage';
import { ProductDetailPage } from './pages/public/ProductDetailPage';
import { StoreDetailPage } from './pages/public/StoreDetailPage';
import { DirectDeliveryPage } from './pages/public/DirectDeliveryPage';
import { ReceivePackagePage } from './pages/public/ReceivePackagePage';
import { TrackingPage } from './pages/public/TrackingPage';

// Auth Pages
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ProfilePage } from './pages/auth/ProfilePage';

// Customer Pages
import { MyOrdersPage } from './pages/customer/MyOrdersPage';
import { MyDeliveriesPage } from './pages/customer/MyDeliveriesPage';

// Seller Pages
const SellerDashboardPage = lazy(() => import('./pages/seller/SellerDashboardPage').then((m) => ({ default: m.SellerDashboardPage })));
const SellerProductsPage = lazy(() => import('./pages/seller/SellerProductsPage').then((m) => ({ default: m.SellerProductsPage })));
const SellerOrdersPage = lazy(() => import('./pages/seller/SellerOrdersPage').then((m) => ({ default: m.SellerOrdersPage })));
const SellerStoreSettingsPage = lazy(() => import('./pages/seller/SellerStoreSettingsPage').then((m) => ({ default: m.SellerStoreSettingsPage })));

// Driver Pages
const DriverDashboardPage = lazy(() => import('./pages/driver/DriverDashboardPage').then((m) => ({ default: m.DriverDashboardPage })));
const DriverDeliveriesPage = lazy(() => import('./pages/driver/DriverDeliveriesPage').then((m) => ({ default: m.DriverDeliveriesPage })));
const DriverMapPage = lazy(() => import('./pages/driver/DriverMapPage').then((m) => ({ default: m.DriverMapPage })));
const DriverEarningsPage = lazy(() => import('./pages/driver/DriverEarningsPage').then((m) => ({ default: m.DriverEarningsPage })));

// Admin Page
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })));

export default function App() {
  const [isCartOpen, setIsCartOpen] = useState(false);

  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <div className="min-h-screen flex flex-col bg-paper text-ink font-sans antialiased">
            <DemoBanner />
            {/* Top Navigation */}
            <Navbar onOpenCart={() => setIsCartOpen(true)} />

            {/* Main Content Area */}
            <main className="flex-1 w-full pb-16 md:pb-0">
              <Suspense fallback={<div className="min-h-[50vh]" role="status" aria-label="Chargement" />}>
              <Routes>
                {/* Public & Customer Routes */}
                <Route path="/" element={<HomePage />} />
                <Route path="/marketplace" element={<MarketplacePage />} />
                <Route path="/product/:slug" element={<ProductDetailPage />} />
                <Route path="/store/:slug" element={<StoreDetailPage />} />
                <Route path="/send-package" element={<DirectDeliveryPage />} />
                <Route path="/receive-package" element={<ReceivePackagePage />} />
                <Route path="/tracking" element={<TrackingPage />} />
                <Route path="/delivery/:code" element={<TrackingPage />} />

                {/* Authentication & Profile */}
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/profile" element={<RequireRole><ProfilePage /></RequireRole>} />

                {/* Compte client (connexion requise) */}
                <Route path="/my-orders" element={<RequireRole><MyOrdersPage /></RequireRole>} />
                <Route path="/my-deliveries" element={<RequireRole><MyDeliveriesPage /></RequireRole>} />

                {/* Espace vendeur */}
                <Route path="/seller/dashboard" element={<RequireRole roles={['seller']} allowAdmin><SellerDashboardPage /></RequireRole>} />
                <Route path="/seller/products" element={<RequireRole roles={['seller']} allowAdmin><SellerProductsPage /></RequireRole>} />
                <Route path="/seller/orders" element={<RequireRole roles={['seller']} allowAdmin><SellerOrdersPage /></RequireRole>} />
                <Route path="/seller/store" element={<RequireRole roles={['seller']} allowAdmin><SellerStoreSettingsPage /></RequireRole>} />

                {/* Espace livreur */}
                <Route path="/driver/dashboard" element={<RequireRole roles={['driver']} allowAdmin><DriverDashboardPage /></RequireRole>} />
                <Route path="/driver/deliveries" element={<RequireRole roles={['driver']} allowAdmin><DriverDeliveriesPage /></RequireRole>} />
                <Route path="/driver/map" element={<RequireRole roles={['driver']} allowAdmin><DriverMapPage /></RequireRole>} />
                <Route path="/driver/earnings" element={<RequireRole roles={['driver']} allowAdmin><DriverEarningsPage /></RequireRole>} />

                {/* Administration */}
                <Route path="/admin" element={<RequireRole roles={['admin', 'superadmin']}><AdminDashboardPage /></RequireRole>} />

                {/* Catch-all Fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
              </Suspense>
            </main>

            {/* Shopping Cart Drawer */}
            <CartDrawer isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />

            {/* Responsive Mobile Bottom Navigation */}
            <MobileNav />

            {/* Desktop / Tablet Footer */}
            <Footer />
          </div>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
