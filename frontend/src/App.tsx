import { Routes, Route, Navigate } from "react-router-dom";
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import RegistroAlumnoPage from "./pages/RegistroAlumnoPage";
import DashboardPage from "./pages/DashboardPage";
import TesisPage from "./pages/TesisPage";
import AsesorDashboard from "./pages/AsesorDashboard";
import CoordinadorDashboard from "./pages/CoordinadorDashboard";
import AdminDashboard from "./pages/AdminDashboard";
import CrearPersonalPage from "./pages/CrearPersonalPage";
import DetalleExpedientePage from "./pages/DetalleExpedientePage";
import { ProtectedRoute } from "./components/ProtectedRoute";
import SidebarLayout from "./components/SidebarLayout";
import RegistrarProyectoPage from "./pages/RegistrarProyectoPage";
import SustentacionPage from "./pages/SustentacionPage";
import GestionSustentacionPage from "./pages/GestionSustentacionPage";
import CrearDocentePage from "./pages/CrearDocentePage";
import RecuperarPasswordPage from "./pages/RecuperarPasswordPage";
export default function App() {
  return (
    <Routes>
      {/* Rutas Públicas */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/registroalumno" element={<RegistroAlumnoPage />} />
      <Route path="/recuperar-password" element={<RecuperarPasswordPage />} />
      {/* Rutas Protegidas */}
      <Route element={<ProtectedRoute />}>
        <Route element={<SidebarLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/tesis" element={<TesisPage />} />
          <Route path="/asesor" element={<AsesorDashboard />} />
          <Route path="/coordinador" element={<CoordinadorDashboard />} />
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/personal/crear" element={<CrearPersonalPage />} />
          <Route path="/expedientes/:id" element={<DetalleExpedientePage />} />
          <Route path="/tesis/registrar" element={<RegistrarProyectoPage />} />
          <Route path="/sustentacion/:tesisId" element={<GestionSustentacionPage />} />
          <Route path="/sustentacion/:tesisId" element={<SustentacionPage />} />
          <Route path="/admin/docentes/crear" element={<CrearDocentePage />} />
        </Route>
      </Route>

      {/* Redirección por defecto */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}