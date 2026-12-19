import { api } from "../lib/api";
import { useAuth } from "../lib/auth";

export const authService = {
  login: async (email: string, password: string) => {
    try {
      // Hacemos la petición al backend
      const { data: res } = await api.post("/auth/login", { email, password });
      
      // GUARDAMOS EL TOKEN Y EL USUARIO EN EL ESTADO GLOBAL (Zustand)
      useAuth.getState().login(res.accessToken, {
        id: res.userId,
        email: res.email,
        nombres: res.nombres,
        apellidos: res.apellidos,
        roles: res.roles,
        debeCambiarPassword: res.debeCambiarPassword,
      });
      
      return res;
    } catch (error: any) {
      // Si el backend devuelve un error (401, 500), lo lanzamos para que el LoginPage lo muestre
      throw new Error(error.response?.data?.message || "Error al conectar con el servidor");
    }
  },
  
  logout: () => {
    useAuth.getState().logout();
  }
};