import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { User, BookOpen, Lock, CheckCircle2, Loader2, ArrowLeft } from "lucide-react";
import InputPassword from "../components/InputPassword";

const registroSchema = z.object({
  nombres: z.string().min(2, "Ingresa tus nombres"),
  apellidos: z.string().min(2, "Ingresa tus apellidos"),
  dni: z.string().length(8, "El DNI debe tener 8 dígitos").regex(/^\d+$/, "Solo números"),
  codigoEstudiante: z.string().min(5, "Código inválido"),
  facultad: z.string().min(2, "Ingresa tu facultad"),
  escuela: z.string().min(2, "Ingresa tu escuela profesional"),
  email: z.string().email("Correo inválido"),
  telefono: z.string().min(9, "Teléfono inválido"),
  password: z.string().min(8, "Mínimo 8 caracteres"),
  confirmPassword: z.string(),
  aceptaTerminos: z.boolean().refine((val) => val === true, {
    message: "Debes aceptar los términos y condiciones",
  }),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Las contraseñas no coinciden",
  path: ["confirmPassword"],
});

type FormData = z.infer<typeof registroSchema>;

export default function RegistroAlumnoPage({ onClose }: { onClose?: () => void }) {
  const navigate = useNavigate();
  const [serverError, setServerError] = useState("");
  const [success, setSuccess] = useState(false);

  const { register, handleSubmit, watch, formState: { errors, isValid, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(registroSchema),
    mode: "onChange",
  });

  const aceptaTerminos = watch("aceptaTerminos");

  const onSubmit = async (data: FormData) => {
    setServerError("");
    try {
      await api.post("/registro/alumno", data);
      setSuccess(true);
      setTimeout(() => {
        if (onClose) onClose();
        navigate("/login");
      }, 3000);
    } catch (err: any) {
      setServerError(err.response?.data?.message || "Error al registrar usuario");
    }
  };

  if (success) {
    return (
      <div className="p-10 text-center">
        <CheckCircle2 className="w-20 h-20 text-green-500 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-[#0B1D3A] mb-2">¡Registro Exitoso!</h2>
        <p className="text-slate-500 mb-6">Ya puedes iniciar sesión con tu correo institucional.</p>
      </div>
    );
  }

  return (
    <div className="p-8 max-h-[90vh] overflow-y-auto">
      {onClose && (
        <button
          onClick={onClose}
          className="flex items-center gap-2 text-slate-500 hover:text-[#0B1D3A] mb-4 text-sm font-medium"
        >
          <ArrowLeft className="w-4 h-4" /> Volver al inicio
        </button>
      )}

      <div className="text-center mb-6">
        <h1 className="text-2xl font-black text-[#0B1D3A]">Registro de Estudiante</h1>
        <p className="text-sm text-slate-500 mt-1">Completa tus datos para acceder</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {serverError && (
          <div className="bg-red-50 text-red-600 p-4 rounded-xl text-sm text-center border border-red-100">
            {serverError}
          </div>
        )}

        {/* SECCIÓN 1: DATOS PERSONALES */}
        <div>
          <h3 className="text-lg font-bold text-[#0B1D3A] flex items-center gap-2 mb-4 border-b pb-2">
            <User className="w-5 h-5" /> Datos Personales
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Nombres</label>
              <input {...register("nombres")} className="w-full border border-slate-300 p-3 rounded-xl focus:ring-2 focus:ring-[#D4AF37] outline-none" placeholder="Ej. Juan Carlos" />
              {errors.nombres && <p className="text-red-500 text-xs mt-1">{errors.nombres.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Apellidos</label>
              <input {...register("apellidos")} className="w-full border border-slate-300 p-3 rounded-xl focus:ring-2 focus:ring-[#D4AF37] outline-none" placeholder="Ej. Quispe Flores" />
              {errors.apellidos && <p className="text-red-500 text-xs mt-1">{errors.apellidos.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">DNI</label>
              <input {...register("dni")} maxLength={8} className="w-full border border-slate-300 p-3 rounded-xl focus:ring-2 focus:ring-[#D4AF37] outline-none" placeholder="8 dígitos" />
              {errors.dni && <p className="text-red-500 text-xs mt-1">{errors.dni.message}</p>}
            </div>
          </div>
        </div>

        {/* SECCIÓN 2: DATOS ACADÉMICOS */}
        <div>
          <h3 className="text-lg font-bold text-[#0B1D3A] flex items-center gap-2 mb-4 border-b pb-2">
            <BookOpen className="w-5 h-5" /> Datos Académicos
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Código de Estudiante</label>
              <input {...register("codigoEstudiante")} className="w-full border border-slate-300 p-3 rounded-xl focus:ring-2 focus:ring-[#D4AF37] outline-none" placeholder="Ej. 202012345" />
              {errors.codigoEstudiante && <p className="text-red-500 text-xs mt-1">{errors.codigoEstudiante.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Facultad</label>
              <input {...register("facultad")} className="w-full border border-slate-300 p-3 rounded-xl focus:ring-2 focus:ring-[#D4AF37] outline-none" placeholder="Ej. Ingeniería" />
              {errors.facultad && <p className="text-red-500 text-xs mt-1">{errors.facultad.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Escuela Profesional</label>
              <input {...register("escuela")} className="w-full border border-slate-300 p-3 rounded-xl focus:ring-2 focus:ring-[#D4AF37] outline-none" placeholder="Ej. Ingeniería Informática" />
              {errors.escuela && <p className="text-red-500 text-xs mt-1">{errors.escuela.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Correo Institucional</label>
              <input type="email" {...register("email")} className="w-full border border-slate-300 p-3 rounded-xl focus:ring-2 focus:ring-[#D4AF37] outline-none" placeholder="usuario@unamba.edu.pe" />
              {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Teléfono</label>
              <input {...register("telefono")} className="w-full border border-slate-300 p-3 rounded-xl focus:ring-2 focus:ring-[#D4AF37] outline-none" placeholder="Ej. 987654321" />
              {errors.telefono && <p className="text-red-500 text-xs mt-1">{errors.telefono.message}</p>}
            </div>
          </div>
        </div>

        {/* SECCIÓN 3: DATOS DE ACCESO */}
        <div>
          <h3 className="text-lg font-bold text-[#0B1D3A] flex items-center gap-2 mb-4 border-b pb-2">
            <Lock className="w-5 h-5" /> Datos de Acceso
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Contraseña</label>
              <InputPassword
                value={watch("password") || ""}
                onChange={(e) => register("password").onChange(e)}
                placeholder="Mínimo 8 caracteres"
              />
              {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Confirmar Contraseña</label>
              <InputPassword
                value={watch("confirmPassword") || ""}
                onChange={(e) => register("confirmPassword").onChange(e)}
                placeholder="Repite tu contraseña"
              />
              {errors.confirmPassword && <p className="text-red-500 text-xs mt-1">{errors.confirmPassword.message}</p>}
            </div>
          </div>
        </div>

        {/* TÉRMINOS */}
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
          <label className="flex items-start gap-3 cursor-pointer">
            <input type="checkbox" {...register("aceptaTerminos")} className="mt-1 w-5 h-5 text-[#0B1D3A] rounded focus:ring-[#D4AF37]" />
            <span className="text-sm text-slate-600">
              Acepto las condiciones de uso y el tratamiento de mis datos personales según la Ley N.º 29733.
            </span>
          </label>
          {errors.aceptaTerminos && <p className="text-red-500 text-xs mt-2 ml-8">{errors.aceptaTerminos.message}</p>}
        </div>

        <button
          type="submit"
          disabled={!isValid || !aceptaTerminos || isSubmitting}
          className="w-full bg-[#D4AF37] hover:bg-yellow-500 text-[#0B1D3A] py-4 rounded-xl font-black text-lg transition-all shadow-lg flex justify-center items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting ? <Loader2 className="w-6 h-6 animate-spin" /> : "Enviar Solicitud de Registro"}
        </button>
      </form>
    </div>
  );
}