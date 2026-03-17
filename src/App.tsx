import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Pending } from './pages/Pending';
import { DriverDashboard } from './pages/driver/Dashboard';
import { DriverHistory } from './pages/driver/History';
import { AdminDashboard } from './pages/admin/Dashboard';
import { AdminDrivers } from './pages/admin/Drivers';
import { AdminHistory } from './pages/admin/History';
import { SuperAdminDashboard } from './pages/superadmin/Dashboard';

const ProtectedRoute: React.FC<{ children: React.ReactNode, allowedRoles?: string[] }> = ({ children, allowedRoles }) => {
  const { currentUser, userData, loading } = useAuth();

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white">Chargement...</div>;
  }

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (userData?.role === 'pending') {
    return <Navigate to="/pending" replace />;
  }

  if (allowedRoles && userData && !allowedRoles.includes(userData.role)) {
    // Redirect to their respective dashboard
    if (userData.role === 'superadmin') return <Navigate to="/superadmin" replace />;
    if (userData.role === 'admin') return <Navigate to="/admin" replace />;
    if (userData.role === 'driver') return <Navigate to="/driver" replace />;
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/pending" element={<Pending />} />
              
              <Route element={<Layout />}>
                {/* Super Admin Routes */}
                <Route path="/superadmin" element={
                  <ProtectedRoute allowedRoles={['superadmin']}>
                    <SuperAdminDashboard />
                  </ProtectedRoute>
                } />

                {/* Driver Routes */}
                <Route path="/driver" element={
                  <ProtectedRoute allowedRoles={['driver']}>
                    <DriverDashboard />
                  </ProtectedRoute>
                } />
                <Route path="/driver/history" element={
                  <ProtectedRoute allowedRoles={['driver']}>
                    <DriverHistory />
                  </ProtectedRoute>
                } />

                {/* Admin Routes */}
                <Route path="/admin" element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminDashboard />
                  </ProtectedRoute>
                } />
                <Route path="/admin/drivers" element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminDrivers />
                  </ProtectedRoute>
                } />
                <Route path="/admin/history" element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminHistory />
                  </ProtectedRoute>
                } />
              </Route>

              {/* Default Route */}
              <Route path="*" element={
                <ProtectedRoute>
                  <Navigate to="/driver" replace />
                </ProtectedRoute>
              } />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
