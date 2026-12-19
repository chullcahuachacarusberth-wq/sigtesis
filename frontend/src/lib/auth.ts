import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Role =
  | "SUPERADMIN" | "ADMIN" | "COORDINADOR" | "DIRECTOR" | "SECRETARIA"
  | "ESTUDIANTE" | "ASESOR" | "EVALUADOR" | "JURADO" | "AUTORIDAD";

export interface AuthUser {
  id: number;
  email: string;
  nombres: string;
  apellidos: string;
  roles: Role[];
  debeCambiarPassword: boolean;
}

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  login: (token: string, user: AuthUser) => void;
  logout: () => void;
}

export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      login: (token, user) => set({ token, user }),
      logout: () => set({ token: null, user: null }),
    }),
    { name: "sigtesis-auth" }
  )
);