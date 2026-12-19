import { useEffect, useState, useCallback } from "react";
import { api } from "./api";

export interface NotificacionItem {
  id: number;
  titulo: string;
  mensaje: string;
  tipo: string;
  creada_en: string;
}

export function useNotificaciones() {
  // 🔒 SIEMPRE número primitivo — nunca objeto, nunca undefined
  const [noLeidas, setNoLeidas] = useState<number>(0);
  const [items, setItems] = useState<NotificacionItem[]>([]);
  const [cargando, setCargando] = useState(true);

  const cargar = useCallback(async () => {
    try {
      const { data } = await api.get("/notificaciones/no-leidas");

      // 🔥 FIX CLAVE: extraer primitivos, con fallbacks
      const total = Number(data?.total ?? 0);
      const lista = Array.isArray(data?.items) ? data.items : [];

      setNoLeidas(Number.isFinite(total) ? total : 0);
      setItems(lista);
    } catch (err) {
      console.warn("useNotificaciones: endpoint no disponible", err);
      // Nunca dejar estado corrupto
      setNoLeidas(0);
      setItems([]);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
    const id = setInterval(cargar, 60_000);
    return () => clearInterval(id);
  }, [cargar]);

  return { noLeidas, items, cargando, refresh: cargar };
}