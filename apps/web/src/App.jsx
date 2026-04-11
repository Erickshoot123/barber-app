import { Route, Routes, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { NotificationsProvider } from "./context/NotificationsContext";
import { ToastProvider } from "./context/ToastContext";
import MainLayout from "./layouts/MainLayout";
import AdminLayout from "./layouts/AdminLayout";
import {
  StaffRoute,
  AdminRoute,
  BarberRoute
} from "./routes/ProtectedRoutes";
import ErrorBoundary from "./components/common/ErrorBoundary";
import ToastStack from "./components/ui/ToastStack";
import "./styles/design-tokens.css";
import "./app.css";

// Public Pages
import Login from "./pages/Login";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import TermsOfService from "./pages/TermsOfService";

// Public Pages
import Dashboard from "./pages/Dashboard";
import Citas from "./pages/Citas";
import CancelAppointment from "./pages/CancelAppointment";

// Admin Pages
import AdminDashboard from "./pages/AdminDashboard";
import AdminReportes from "./pages/AdminReportes";
import Servicios from "./pages/Servicios";
import Productos from "./pages/Productos";
import AdminBarbers from "./pages/AdminBarbers";
import BarbershopConfig from "./pages/BarbershopConfig";
import AdminClientes from "./pages/AdminClientes";
import AdminVentas from "./pages/AdminVentas";
import AdminBlockedSlots from "./pages/AdminBlockedSlots";
import AdminBarberStats from "./pages/AdminBarberStats";
import BarberDashboard from "./pages/BarberDashboard";
import BarberSales from "./pages/BarberSales";

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <NotificationsProvider>
          <ToastStack />
          <Routes>
        {/* Public Routes */}
        <Route
          path="/"
          element={
            <MainLayout>
              <Dashboard />
            </MainLayout>
          }
        />
        <Route
          path="/citas"
          element={
            <BarberRoute>
              <MainLayout>
                <Citas />
              </MainLayout>
            </BarberRoute>
          }
        />
        <Route path="/login" element={<Login />} />

        {/* Admin/Staff Routes */}
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminLayout>
                <AdminDashboard />
              </AdminLayout>
            </AdminRoute>
          }
        />
        <Route
          path="/admin/reportes"
          element={
            <AdminRoute>
              <AdminLayout>
                <AdminReportes />
              </AdminLayout>
            </AdminRoute>
          }
        />
        <Route
          path="/admin/ventas"
          element={
            <AdminRoute>
              <AdminLayout>
                <AdminVentas />
              </AdminLayout>
            </AdminRoute>
          }
        />
        <Route
          path="/admin/servicios"
          element={
            <AdminRoute>
              <AdminLayout>
                <Servicios />
              </AdminLayout>
            </AdminRoute>
          }
        />
        <Route
          path="/admin/productos"
          element={
            <AdminRoute>
              <AdminLayout>
                <Productos />
              </AdminLayout>
            </AdminRoute>
          }
        />
        <Route
          path="/admin/barberos"
          element={
            <AdminRoute>
              <AdminLayout>
                <AdminBarbers />
              </AdminLayout>
            </AdminRoute>
          }
        />
        <Route
          path="/admin/configuracion"
          element={
            <AdminRoute>
              <AdminLayout>
                <BarbershopConfig />
              </AdminLayout>
            </AdminRoute>
          }
        />
        <Route
          path="/admin/clientes"
          element={
            <AdminRoute>
              <AdminLayout>
                <AdminClientes />
              </AdminLayout>
            </AdminRoute>
          }
        />

        <Route
          path="/barber/dashboard"
          element={
            <StaffRoute>
              <AdminLayout>
                <BarberDashboard />
              </AdminLayout>
            </StaffRoute>
          }
        />
        <Route
          path="/barber/sales"
          element={
            <BarberRoute>
              <AdminLayout>
                <BarberSales />
              </AdminLayout>
            </BarberRoute>
          }
        />

        <Route
          path="/agendar"
          element={
            <MainLayout>
              <Citas />
            </MainLayout>
          }
        />

        <Route
          path="/cancelar-cita"
          element={
            <MainLayout>
              <CancelAppointment />
            </MainLayout>
          }
        />

        <Route
          path="/privacy-policy"
          element={
            <MainLayout>
              <PrivacyPolicy />
            </MainLayout>
          }
        />
        <Route
          path="/terms-of-service"
          element={
            <MainLayout>
              <TermsOfService />
            </MainLayout>
          }
        />

        <Route
          path="/admin/horarios-bloqueados"
          element={
            <AdminRoute>
              <AdminLayout>
                <AdminBlockedSlots />
              </AdminLayout>
            </AdminRoute>
          }
        />
        <Route
          path="/admin/estadisticas-barberos"
          element={
            <AdminRoute>
              <AdminLayout>
                <AdminBarberStats />
              </AdminLayout>
            </AdminRoute>
          }
        />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </NotificationsProvider>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
