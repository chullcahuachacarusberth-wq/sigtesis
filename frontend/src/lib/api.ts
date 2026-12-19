import axios from "axios";
import { useAuth } from "./auth";

export const api = axios.create({
  baseURL: "/api/v1",
  headers: { "Content-Type": "application/json" },
  timeout: 10000, // Si tarda más de 10s, aborta
});

// Interceptor de peticiones (Token)
api.interceptors.request.use((config) => {
  const token = useAuth.getState().token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Interceptor de respuestas (Reintentos y Errores)
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    
    // Si es un error de red (API caída) y no hemos reintentado más de 3 veces
    if (!error.response && !originalRequest._retryCount) {
      originalRequest._retryCount = 0;
    }
    if (!error.response && originalRequest._retryCount < 3) {
      originalRequest._retryCount += 1;
      console.log(`Reintentando petición (${originalRequest._retryCount}/3)...`);
      // Esperamos 1 segundo antes de reintentar
      await new Promise(res => setTimeout(res, 1000));
      return api(originalRequest);
    }

    // Si el token expiró (401), cerramos sesión
    if (error.response?.status === 401) {
      useAuth.getState().logout();
      if (location.pathname !== "/login") location.href = "/login";
    }
    return Promise.reject(error);
  }
);