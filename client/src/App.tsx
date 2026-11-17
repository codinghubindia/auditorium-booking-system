import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.js';
import { Navbar } from './components/common/Navbar.js';
import { Footer } from './components/common/Footer.js';
import { OfflineBanner } from './components/common/OfflineBanner.js';
import { PwaInstallBanner } from './components/common/PwaInstallBanner.js';
import { ProtectedRoute } from './components/guards/ProtectedRoute.js';
import { RoleGuard } from './components/guards/RoleGuard.js';

// Pages
import { LoginPage } from './pages/LoginPage.js';
import { DashboardPage as DeptDashboardPage } from './pages/department/DashboardPage.js';
import { AvailabilityPage } from './pages/department/AvailabilityPage.js';
import { MyBookingsPage } from './pages/department/MyBookingsPage.js';

import { AdminDashboardPage } from './pages/admin/AdminDashboardPage.js';
import { VenuesManagementPage } from './pages/admin/VenuesManagementPage.js';
import { DepartmentsManagementPage } from './pages/admin/DepartmentsManagementPage.js';
import { UsersManagementPage } from './pages/admin/UsersManagementPage.js';
import { MasterBookingsPage } from './pages/admin/MasterBookingsPage.js';
import { ReportsExportPage } from './pages/admin/ReportsExportPage.js';
import { NotFoundPage } from './pages/NotFoundPage.js';
import { ForbiddenPage } from './pages/ForbiddenPage.js';
import { LoadingScreen } from './components/common/LoadingScreen.js';

const RootRedirect: React.FC = () => {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return (
      <LoadingScreen
        message="Connecting to VenueDesk Platform..."
        subMessage="Restoring verified session & institutional venue resources"
      />
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'SUPER_ADMIN') return <Navigate to="/admin/dashboard" replace />;
  return <Navigate to="/app/dashboard" replace />;
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900 relative overflow-x-clip font-sans selection:bg-[#003087] selection:text-white">
          {/* Subtle ambient light — very light so it doesn't overpower the white bg */}
          <div className="fixed top-0 -left-32 w-[700px] h-[700px] bg-blue-100/60 rounded-full blur-[160px] pointer-events-none -z-10" />
          <div className="fixed bottom-0 -right-32 w-[600px] h-[600px] bg-amber-100/50 rounded-full blur-[160px] pointer-events-none -z-10" />
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-blue-50/80 rounded-full blur-[180px] pointer-events-none -z-10" />
          {/* Dot-grid texture overlay */}
          <div className="fixed inset-0 dot-grid pointer-events-none -z-10 opacity-40" />

          <OfflineBanner />
          <PwaInstallBanner />
          <Navbar />
          <main className="flex-1 relative z-10">
            <Routes>
              {/* Public Routes */}
              <Route path="/login" element={<LoginPage />} />

              {/* Department Protected Routes */}
              <Route
                path="/app/dashboard"
                element={
                  <ProtectedRoute>
                    <RoleGuard allowedRoles={['DEPARTMENT_USER']}>
                      <DeptDashboardPage />
                    </RoleGuard>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/availability"
                element={
                  <ProtectedRoute>
                    <RoleGuard allowedRoles={['DEPARTMENT_USER', 'SUPER_ADMIN']}>
                      <AvailabilityPage />
                    </RoleGuard>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/my-bookings"
                element={
                  <ProtectedRoute>
                    <RoleGuard allowedRoles={['DEPARTMENT_USER']}>
                      <MyBookingsPage />
                    </RoleGuard>
                  </ProtectedRoute>
                }
              />

              {/* Super Admin Protected Routes */}
              <Route
                path="/admin/dashboard"
                element={
                  <ProtectedRoute>
                    <RoleGuard allowedRoles={['SUPER_ADMIN']}>
                      <AdminDashboardPage />
                    </RoleGuard>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/venues"
                element={
                  <ProtectedRoute>
                    <RoleGuard allowedRoles={['SUPER_ADMIN']}>
                      <VenuesManagementPage />
                    </RoleGuard>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/departments"
                element={
                  <ProtectedRoute>
                    <RoleGuard allowedRoles={['SUPER_ADMIN']}>
                      <DepartmentsManagementPage />
                    </RoleGuard>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/users"
                element={
                  <ProtectedRoute>
                    <RoleGuard allowedRoles={['SUPER_ADMIN']}>
                      <UsersManagementPage />
                    </RoleGuard>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/bookings"
                element={
                  <ProtectedRoute>
                    <RoleGuard allowedRoles={['SUPER_ADMIN']}>
                      <MasterBookingsPage />
                    </RoleGuard>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/reports"
                element={
                  <ProtectedRoute>
                    <RoleGuard allowedRoles={['SUPER_ADMIN']}>
                      <ReportsExportPage />
                    </RoleGuard>
                  </ProtectedRoute>
                }
              />

              {/* Critical System Screens */}
              <Route path="/" element={<RootRedirect />} />
              <Route path="/403" element={<ForbiddenPage />} />
              <Route path="/404" element={<NotFoundPage />} />

              {/* Default Fallback for Unmatched Routes */}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </main>
          <Footer />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
};

