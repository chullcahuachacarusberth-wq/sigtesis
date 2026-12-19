import { Navigate, Outlet } from "react-router-dom";
import { useAuth, type Role } from "../lib/auth";

export function ProtectedRoute({ roles }: { roles?: Role[] }) {
  const { token, user } = useAuth();
  
  // Si no hay token, al login
  if (!token) return <Navigate to="/login" replace />;
  
  // Si hay token pero el usuario aún no se ha decodificado, esperamos
  if (!user) return <div className="h-screen flex items-center justify-center">Cargando...</div>;

  // Si hay roles específicos, validamos
  if (roles && !user.roles.some((r) => roles.includes(r))) {
    return <Navigate to="/dashboard" replace />;
  }
  
  return <Outlet />;
}