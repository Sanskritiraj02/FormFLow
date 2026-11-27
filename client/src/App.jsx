import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './routes/ProtectedRoute';
import DashboardLayout from './components/common/DashboardLayout';

import LandingPage from './pages/public/LandingPage';
import PublicFormPage from './pages/public/PublicFormPage';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';

import DashboardOverviewPage from './pages/dashboard/DashboardOverviewPage';
import FormsListPage from './pages/forms/FormsListPage';
import FormEditorPage from './pages/forms/FormEditorPage';
import FormResponsesPage from './pages/forms/FormResponsesPage';
import AnalyticsDashboardPage from './pages/dashboard/AnalyticsDashboardPage';
import SettingsPage from './pages/settings/SettingsPage';
import AdminPanelPage from './pages/admin/AdminPanelPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forms/:slug" element={<PublicFormPage />} />

          {/* Authenticated Creator Routes */}
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<DashboardLayout />}>
              <Route index element={<DashboardOverviewPage />} />
              <Route path="forms" element={<FormsListPage />} />
              <Route path="forms/new" element={<FormEditorPage />} />
              <Route path="forms/:id/edit" element={<FormEditorPage />} />
              <Route path="forms/:id/responses" element={<FormResponsesPage />} />
              <Route path="analytics" element={<AnalyticsDashboardPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
          </Route>

          {/* Protected Admin Routes */}
          <Route element={<ProtectedRoute requireAdmin />}>
            <Route path="/admin" element={<DashboardLayout />}>
              <Route index element={<AdminPanelPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
