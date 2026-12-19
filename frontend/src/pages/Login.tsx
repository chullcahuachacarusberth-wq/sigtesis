import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";

const schema = z.object({
  email: z.string().email("Correo inválido"),
  password: z.string().min(8, "Mínimo 8 caracteres"),
});
type FormData = z.infer<typeof schema>;

export default function LoginPage() {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });
  const [serverError, setServerError] = useState<string | null>(null);
  const login = useAuth((s) => s.login);
  const navigate = useNavigate();

  async function onSubmit(data: FormData) {
    setServerError(null);
    try {
      const { data: res } = await api.post("/auth/login", data);
      login(res.accessToken, {
        id: res.userId,
        email: res.email,
        nombres: res.nombres,
        apellidos: res.apellidos,
        roles: res.roles,
        debeCambiarPassword: res.debeCambiarPassword,
      });
      navigate("/dashboard");
    } catch (e: any) {
      setServerError(e.response?.data?.message ?? "No se pudo iniciar sesión");
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
      <form onSubmit={handleSubmit(onSubmit)} className="bg-white shadow-lg rounded-xl p-8 w-full max-w-md space-y-4">
        <header className="text-center mb-2">
          <h1 className="text-2xl font-bold text-slate-800">SIGTESIS</h1>
          <p className="text-sm text-slate-500">UNAMBA · Gestión de Tesis</p>
        </header>

        <label className="block">
          <span className="text-sm text-slate-700">Correo institucional</span>
          <input
            type="email"
            autoComplete="email"
            {...register("email")}
            className="mt-1 w-full rounded-lg border-slate-300 border p-2 focus:ring-2 focus:ring-indigo-500 outline-none"
          />
          {errors.email && <small className="text-red-600">{errors.email.message}</small>}
        </label>

        <label className="block">
          <span className="text-sm text-slate-700">Contraseña</span>
          <input
            type="password"
            autoComplete="current-password"
            {...register("password")}
            className="mt-1 w-full rounded-lg border-slate-300 border p-2 focus:ring-2 focus:ring-indigo-500 outline-none"
          />
          {errors.password && <small className="text-red-600">{errors.password.message}</small>}
        </label>

        {serverError && (
          <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-2">{serverError}</div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg py-2 font-medium disabled:opacity-50"
        >
          {isSubmitting ? "Ingresando…" : "Ingresar"}
        </button>
      </form>
    </div>
  );
}