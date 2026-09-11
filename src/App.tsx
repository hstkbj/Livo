import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { CartProvider } from './contexts/CartContext';
import { Navbar } from './components/layout/Navbar';
import { MobileNav } from './components/layout/MobileNav';
import { Footer } from './components/layout/Footer';
import { CartDrawer } from './components/layout/CartDrawer';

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
import { SellerDashboardPage } from './pages/seller/SellerDashboardPage';
import { SellerProductsPage } from './pages/seller/SellerProductsPage';
import { SellerOrdersPage } from './pages/seller/SellerOrdersPage';
import { SellerStoreSettingsPage } from './pages/seller/SellerStoreSettingsPage';

// Driver Pages
import { DriverDashboardPage } from './pages/driver/DriverDashboardPage';
import { DriverDeliveriesPage } from './pages/driver/DriverDeliveriesPage';
import { DriverMapPage } from './pages/driver/DriverMapPage';
import { DriverEarningsPage } from './pages/driver/DriverEarningsPage';

// Admin Page
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';

export default function App() {
  const [isCartOpen, setIsCartOpen] = useState(false);

  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 font-sans antialiased selection:bg-emerald-500 selection:text-white">
            {/* Top Navigation */}
            <Navbar onOpenCart={() => setIsCartOpen(true)} />

            {/* Main Content Area */}
            <main className="flex-1 w-full">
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
                <Route path="/profile" element={<ProfilePage />} />

                {/* Customer Account */}
                <Route path="/my-orders" element={<MyOrdersPage />} />
                <Route path="/my-deliveries" element={<MyDeliveriesPage />} />

                {/* Seller Portal */}
                <Route path="/seller/dashboard" element={<SellerDashboardPage />} />
                <Route path="/seller/products" element={<SellerProductsPage />} />
                <Route path="/seller/orders" element={<SellerOrdersPage />} />
                <Route path="/seller/store" element={<SellerStoreSettingsPage />} />

                {/* Driver Portal */}
                <Route path="/driver/dashboard" element={<DriverDashboardPage />} />
                <Route path="/driver/deliveries" element={<DriverDeliveriesPage />} />
                <Route path="/driver/map" element={<DriverMapPage />} />
                <Route path="/driver/earnings" element={<DriverEarningsPage />} />

                {/* SuperAdmin Console */}
                <Route path="/admin" element={<AdminDashboardPage />} />

                {/* Catch-all Fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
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
