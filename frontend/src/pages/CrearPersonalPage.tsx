import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { ShieldCheck, UserCog, Loader2, Upload } from "lucide-react";

const schema = z.object({
  nombres: z.string().min(2, "Requerido"),
  apellidos: z.string().min(2, "Requerido"),
  dni: z.string().length(8, "8 dígitos").regex(/^\d+$/, "Solo números"),
  email: z.string().email("Correo inválido"),
  telefono: z.string().min(9, "Teléfono inválido"),
  cargo: z.string().min(2, "Requerido"),
  area: z.string().min(2, "Requerido"),
  username: z.string().min(4, "Mínimo 4 caracteres"),
  password: z.string().min(8, "Mínimo 8 caracteres"),
  confirmPassword: z.string(),
  rol: z.enum(["ADMIN", "COORDINADOR"]),
  codigoDocente: z.string().optional(),
  gradoAcademico: z.string().optional(),
  facultad: z.string().optional(),
  escuela: z.string().optional(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Las contraseñas no coinciden",
  path: ["confirmPassword"],
});

type FormData = z.infer<typeof schema>;

export default function CrearPersonalPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const { register, handleSubmit, watch, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { rol: "COORDINADOR" }
  });

  const rolSeleccionado = watch("rol");

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    try {
      await api.post("/personal", data);
      setSuccess(true);
      setTimeout(() => navigate("/dashboard"), 3000);
    } catch (err: any) {
      console.error(err);
      alert("Error del servidor: " + (err.response?.data?.message || err.message));
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="p-8 text-center bg-white rounded-3xl shadow-sm max-w-lg mx-auto mt-20">
        <ShieldCheck className="w-20 h-20 text-green-500 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-[#0B1D3A]">¡Perfil Creado!</h2>
        <p className="text-slate-500 mt-2">El usuario ya puede acceder al sistema.</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto p-4 pb-20">
      <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
        
        <div className="bg-[#0B1D3A] p-8 text-center text-white">
          <div className="flex justify-center mb-4">
            {rolSeleccionado === "ADMIN" ? <ShieldCheck className="w-12 h-12" /> : <UserCog className="w-12 h-12" />}
          </div>
          <p className="text-[#D4AF37] font-bold tracking-widest text-sm uppercase mb-1">SIGTESIS – UNAMBA</p>
          <h1 className="text-3xl font-black mb-2">
            {rolSeleccionado === "ADMIN" ? "Crear perfil de administrador" : "Crear perfil de coordinador"}
          </h1>
          <p className="text-gray-300 text-sm">
            {rolSeleccionado === "ADMIN" 
              ? "Información del responsable de administrar la plataforma" 
              : "Información del responsable de gestionar los procesos de tesis"}
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-8 space-y-8">
          
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex gap-6">
            <label className="flex items-center gap-2 cursor-pointer font-bold text-sm text-[#0B1D3A]">
              <input type="radio" value="ADMIN" {...register("rol")} className="w-4 h-4" /> Administrador General
            </label>
            <label className="flex items-center gap-2 cursor-pointer font-bold text-sm text-[#0B1D3A]">
              <input type="radio" value="COORDINADOR" {...register("rol")} className="w-4 h-4" /> Coordinador
            </label>
          </div>

          <div>
            <h3 className="text-lg font-bold text-slate-800 mb-4 border-b pb-2">Información personal</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-bold text-slate-600">Nombres</label>
                <input {...register("nombres")} className="w-full border border-slate-300 p-2.5 rounded-lg mt-1 focus:ring-2 focus:ring-[#0B1D3A] outline-none" placeholder="Nombres" />
                {errors.nombres && <p className="text-red-500 text-xs">{errors.nombres.message}</p>}
              </div>
              <div>
                <label className="text-sm font-bold text-slate-600">Apellidos</label>
                <input {...register("apellidos")} className="w-full border border-slate-300 p-2.5 rounded-lg mt-1 focus:ring-2 focus:ring-[#0B1D3A] outline-none" placeholder="Apellidos" />
                {errors.apellidos && <p className="text-red-500 text-xs">{errors.apellidos.message}</p>}
              </div>
              <div className="md:col-span-2">
                <label className="text-sm font-bold text-slate-600">DNI</label>
                <input {...register("dni")} maxLength={8} className="w-full border border-slate-300 p-2.5 rounded-lg mt-1 focus:ring-2 focus:ring-[#0B1D3A] outline-none" placeholder="Número de documento" />
                {errors.dni && <p className="text-red-500 text-xs">{errors.dni.message}</p>}
              </div>
              <div className="md:col-span-2">
                <label className="text-sm font-bold text-slate-600">Fotografía de perfil</label>
                <div className="flex items-center gap-2 border border-slate-300 p-2.5 rounded-lg mt-1 text-slate-500 cursor-pointer hover:bg-slate-50">
                  <Upload className="w-5 h-5" /> Subir fotografía (Opcional)
                </div>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-lg font-bold text-slate-800 mb-4 border-b pb-2">Información institucional</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-bold text-slate-600">Cargo institucional</label>
                <input {...register("cargo")} className="w-full border border-slate-300 p-2.5 rounded-lg mt-1 focus:ring-2 focus:ring-[#0B1D3A] outline-none" placeholder="Ej. Responsable de SIGTesis" />
                {errors.cargo && <p className="text-red-500 text-xs">{errors.cargo.message}</p>}
              </div>
              <div>
                <label className="text-sm font-bold text-slate-600">Área u oficina</label>
                <input {...register("area")} className="w-full border border-slate-300 p-2.5 rounded-lg mt-1 focus:ring-2 focus:ring-[#0B1D3A] outline-none" placeholder="Ej. Oficina de TI" />
                {errors.area && <p className="text-red-500 text-xs">{errors.area.message}</p>}
              </div>
              <div>
                <label className="text-sm font-bold text-slate-600">Correo institucional</label>
                <input type="email" {...register("email")} className="w-full border border-slate-300 p-2.5 rounded-lg mt-1 focus:ring-2 focus:ring-[#0B1D3A] outline-none" placeholder="usuario@unamba.edu.pe" />
                {errors.email && <p className="text-red-500 text-xs">{errors.email.message}</p>}
              </div>
              <div>
                <label className="text-sm font-bold text-slate-600">Teléfono institucional</label>
                <input {...register("telefono")} className="w-full border border-slate-300 p-2.5 rounded-lg mt-1 focus:ring-2 focus:ring-[#0B1D3A] outline-none" placeholder="Número de contacto" />
                {errors.telefono && <p className="text-red-500 text-xs">{errors.telefono.message}</p>}
              </div>
            </div>
          </div>

          {rolSeleccionado === "COORDINADOR" && (
            <div>
              <h3 className="text-lg font-bold text-slate-800 mb-4 border-b pb-2">Información académica e institucional</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-bold text-slate-600">Código docente</label>
                  <input {...register("codigoDocente")} className="w-full border border-slate-300 p-2.5 rounded-lg mt-1" placeholder="Código institucional" />
                </div>
                <div>
                  <label className="text-sm font-bold text-slate-600">Grado académico</label>
                  <select {...register("gradoAcademico")} className="w-full border border-slate-300 p-2.5 rounded-lg mt-1 bg-white">
                    <option value="">Seleccione grado</option>
                    <option value="Bachiller">Bachiller</option>
                    <option value="Magíster">Magíster</option>
                    <option value="Doctor">Doctor</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm font-bold text-slate-600">Facultad</label>
                  <input {...register("facultad")} className="w-full border border-slate-300 p-2.5 rounded-lg mt-1" placeholder="Facultad" />
                </div>
                <div>
                  <label className="text-sm font-bold text-slate-600">Escuela profesional</label>
                  <input {...register("escuela")} className="w-full border border-slate-300 p-2.5 rounded-lg mt-1" placeholder="Escuela" />
                </div>
              </div>
            </div>
          )}

          <div>
            <h3 className="text-lg font-bold text-slate-800 mb-4 border-b pb-2">Credenciales de acceso</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="text-sm font-bold text-slate-600">Nombre de usuario institucional</label>
                <div className="flex items-center mt-1">
                  <input 
                    {...register("username")} 
                    className="w-full border border-slate-300 p-2.5 rounded-l-lg focus:ring-2 focus:ring-[#0B1D3A] outline-none" 
                    placeholder="Ej. juan.perez" 
                  />
                  <span className="bg-slate-100 border border-l-0 border-slate-300 p-2.5 rounded-r-lg text-slate-500 font-medium">
                    @unamba.edu.pe
                  </span>
                </div>
                {errors.username && <p className="text-red-500 text-xs mt-1">{errors.username.message}</p>}
              </div>
              <div>
                <label className="text-sm font-bold text-slate-600">Contraseña</label>
                <input type="password" {...register("password")} className="w-full border border-slate-300 p-2.5 rounded-lg mt-1" placeholder="Crear contraseña segura" />
                {errors.password && <p className="text-red-500 text-xs">{errors.password.message}</p>}
              </div>
              <div>
                <label className="text-sm font-bold text-slate-600">Confirmar contraseña</label>
                <input type="password" {...register("confirmPassword")} className="w-full border border-slate-300 p-2.5 rounded-lg mt-1" placeholder="Repetir contraseña" />
                {errors.confirmPassword && <p className="text-red-500 text-xs">{errors.confirmPassword.message}</p>}
              </div>
            </div>
          </div>

          <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 text-center">
            <h3 className="text-sm font-bold text-slate-800 mb-2">Asignación institucional</h3>
            <div className="flex justify-center items-center gap-2 mb-2">
              <span className="text-sm text-slate-600">Rol</span>
              <span className="bg-[#0B1D3A] text-white text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                {rolSeleccionado === "ADMIN" ? "Administrador General" : "Coordinador"}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#0B1D3A] hover:bg-[#152c4f] text-white py-3.5 rounded-xl font-bold text-lg transition-all shadow-md flex justify-center items-center gap-2 disabled:opacity-50"
          >
            {loading ? <Loader2 className="animate-spin" /> : `Crear perfil de ${rolSeleccionado === "ADMIN" ? "administrador" : "coordinador"}`}
          </button>
        </form>
      </div>
    </div>
  );
}