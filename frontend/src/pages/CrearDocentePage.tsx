import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { UserPlus, Loader2, ArrowLeft } from "lucide-react";

const schema = z.object({
  nombres: z.string().min(2, "Requerido"),
  apellidos: z.string().min(2, "Requerido"),
  dni: z.string().length(8, "8 dígitos").regex(/^\d+$/, "Solo números"),
  telefono: z.string().min(9, "Teléfono inválido"),
  username: z.string().min(4, "Mínimo 4 caracteres"),
  password: z.string().min(8, "Mínimo 8 caracteres"),
  categoria: z.string().min(2, "Requerido"),
});

type FormData = z.infer<typeof schema>;

export default function CrearDocentePage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    try {
      await api.post("/admin/docentes", data);
      setSuccess(true);
      setTimeout(() => navigate("/admin"), 3000); // Volver al panel de admin
    } catch (err: any) {
      alert(err.response?.data?.message || "Error al crear docente");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="p-8 text-center bg-white rounded-3xl shadow-sm max-w-lg mx-auto mt-20">
        <UserPlus className="w-20 h-20 text-green-500 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-[#0B1D3A]">¡Docente Creado!</h2>
        <p className="text-slate-500 mt-2">El docente ya puede acceder al sistema como Asesor.</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto p-4 pb-20">
      <button onClick={() => navigate("/admin")} className="flex items-center gap-2 text-slate-500 hover:text-[#0B1D3A] font-medium mb-6">
        <ArrowLeft className="w-5 h-5" /> Volver al Panel
      </button>

      <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="bg-[#0B1D3A] p-8 text-center text-white">
          <h1 className="text-3xl font-black mb-2">Crear Nuevo Docente</h1>
          <p className="text-gray-300 text-sm">Registra a un nuevo asesor de tesis.</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-8 space-y-6">
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-bold text-slate-600">Nombres</label>
              <input {...register("nombres")} className="w-full border p-2.5 rounded-lg mt-1" />
              {errors.nombres && <p className="text-red-500 text-xs">{errors.nombres.message}</p>}
            </div>
            <div>
              <label className="text-sm font-bold text-slate-600">Apellidos</label>
              <input {...register("apellidos")} className="w-full border p-2.5 rounded-lg mt-1" />
              {errors.apellidos && <p className="text-red-500 text-xs">{errors.apellidos.message}</p>}
            </div>
            <div>
              <label className="text-sm font-bold text-slate-600">DNI</label>
              <input {...register("dni")} maxLength={8} className="w-full border p-2.5 rounded-lg mt-1" />
              {errors.dni && <p className="text-red-500 text-xs">{errors.dni.message}</p>}
            </div>
            <div>
              <label className="text-sm font-bold text-slate-600">Teléfono</label>
              <input {...register("telefono")} className="w-full border p-2.5 rounded-lg mt-1" />
              {errors.telefono && <p className="text-red-500 text-xs">{errors.telefono.message}</p>}
            </div>
            <div>
              <label className="text-sm font-bold text-slate-600">Categoría</label>
              <select {...register("categoria")} className="w-full border p-2.5 rounded-lg mt-1">
                <option value="Auxiliar">Auxiliar</option>
                <option value="Asociado">Asociado</option>
                <option value="Principal">Principal</option>
              </select>
              {errors.categoria && <p className="text-red-500 text-xs">{errors.categoria.message}</p>}
            </div>
            <div>
              <label className="text-sm font-bold text-slate-600">Nombre de Usuario</label>
              <div className="flex items-center mt-1">
                <input {...register("username")} className="w-full border p-2.5 rounded-l-lg" placeholder="Ej. juan.perez" />
                <span className="bg-slate-100 border border-l-0 p-2.5 rounded-r-lg text-slate-500 text-sm">@unamba.edu.pe</span>
              </div>
              {errors.username && <p className="text-red-500 text-xs">{errors.username.message}</p>}
            </div>
            <div className="md:col-span-2">
              <label className="text-sm font-bold text-slate-600">Contraseña</label>
              <input type="password" {...register("password")} className="w-full border p-2.5 rounded-lg mt-1" />
              {errors.password && <p className="text-red-500 text-xs">{errors.password.message}</p>}
            </div>
          </div>

          <button type="submit" disabled={loading} className="w-full bg-[#0B1D3A] text-white py-3 rounded-xl font-bold text-lg flex justify-center items-center gap-2 disabled:opacity-50">
            {loading ? <Loader2 className="animate-spin" /> : "Crear Docente"}
          </button>
        </form>
      </div>
    </div>
  );
}