import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { useEffect } from 'react';
import { AuthProvider } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ApiConfigModal } from './components/ApiConfigModal';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LandingCatalog } from './pages/LandingCatalog';
import { EquipmentDetail } from './pages/EquipmentDetail';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { MyBookingsPage } from './pages/MyBookingsPage';
import { FacultyApprovalsPage } from './pages/FacultyApprovalsPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

import { MyBookingsDrawer } from './components/MyBookingsDrawer';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  return null;
}

function AppShell() {
  const [apiModalOpen, setApiModalOpen] = useState(false);
  const [bookingsDrawerOpen, setBookingsDrawerOpen] = useState(false);
  const { pathname } = useLocation();
  const isLanding = pathname === '/';

  return (
    <div className="min-h-screen flex flex-col bg-[#070A0F] text-[#F5F8FB]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#00BFA6] focus:text-[#051114] focus:text-sm focus:font-semibold"
      >
        Skip to main content
      </a>
      <ScrollToTop />
      <Navbar onOpenBookings={() => setBookingsDrawerOpen(true)} />
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <Routes>
          <Route
            path="/"
            element={<LandingCatalog onOpenMyBookings={() => setBookingsDrawerOpen(true)} />}
          />
          <Route path="/equipment/:id" element={<EquipmentDetail />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/my-bookings"
            element={
              <ProtectedRoute allowedRoles={['student', 'faculty', 'admin']}>
                <MyBookingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/approvals"
            element={
              <ProtectedRoute allowedRoles={['faculty', 'admin']}>
                <FacultyApprovalsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {!isLanding && <Footer onOpenApiConfig={() => setApiModalOpen(true)} />}
      {isLanding && (
        <div className="h-10 border-t border-white/[0.06] bg-[#06090D] px-5 sm:px-8 flex items-center justify-between text-[11px] text-[#697C8F]">
          <span>OptimusPrime Research Portal</span>
          <button
            type="button"
            onClick={() => setApiModalOpen(true)}
            className="text-[#00BFA6] hover:text-[#26D5BE] transition-colors"
          >
            API Settings
          </button>
        </div>
      )}
      <MyBookingsDrawer open={bookingsDrawerOpen} onClose={() => setBookingsDrawerOpen(false)} />
      <ApiConfigModal open={apiModalOpen} onClose={() => setApiModalOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </AuthProvider>
    </MotionConfig>
  );
}
