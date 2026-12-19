import { useEffect, useState, lazy, Suspense } from "react";
import { api } from "../lib/api";
import {
  FileText, Calendar as CalendarIcon, BookOpen, MessageSquare,
  ArrowRight, Bell, CheckCircle2, Circle, Loader2, GraduationCap,
  User, TrendingUp, Upload, Sparkles, AlertCircle
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { useCalendario } from "../lib/useCalendario";
import { EstadoTesisBadge } from "../components/ui/EstadoTesisBadge";
import { CardSkeleton } from "../components/ui/Skeleton";
import { Toast } from "../components/ui/Toast";
import { ModalReunion, ModalRecursos, ModalContacto } from "../components/ModalesAlumno";

// Lazy loading de modales (mejora performance inicial)
const SubirDocumentoModal = lazy(() => import("../components/SubirDocumentoModal"));

interface DashboardData {
  nombreEstudiante: string;
  tieneTesis: boolean;
  tesis: {
    id: number;
    expedienteId: number;
    codigo: string;
    titulo: string;
    estado: string;
    asesor: string;
    porcentajeAvance: number;
  } | null;
  tareasPendientes: {
    id: number;
    nombre: string;
    completada: boolean;
    fechaLimite: string;
  }[];
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  // Estados de modales
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showModalReunion, setShowModalReunion] = useState(false);
  const [showModalRecursos, setShowModalRecursos] = useState(false);
  const [showModalContacto, setShowModalContacto] = useState(false);

  const { user } = useAuth();
  const navigate = useNavigate();
  const calendario = useCalendario();

  // ─── Carga de datos ──────────────────────────────────────────────
  const cargarDashboard = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.get("/dashboard");
      setData(res.data);
    } catch (err: any) {
      console.error("Error cargando dashboard:", err);
      setError(err.response?.data?.message || "No se pudieron cargar los datos.");
    } finally {
      setLoading(false);
    }
  };

  // ─── Redirección por roles (segura) ─────────────────────────────
  useEffect(() => {
    const roles = user?.roles ?? [];
    if (roles.includes("ASESOR") && !roles.includes("ESTUDIANTE")) {
      navigate("/asesor"); return;
    }
    if (roles.includes("COORDINADOR")) {
      navigate("/coordinador"); return;
    }
    if (roles.includes("ADMIN") || roles.includes("SUPERADMIN")) {
      navigate("/admin"); return;
    }
    cargarDashboard();
  }, [user, navigate]);

  // ─── Render de carga global ──────────────────────────────────────
  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="w-10 h-10 animate-spin text-[#0B1D3A]" />
      </div>
    );
  }

  // ─── Render de error ─────────────────────────────────────────────
  if (error) {
    return (
      <div className="max-w-2xl mx-auto mt-20 p-10 text-center bg-white rounded-3xl shadow-sm border border-red-100">
        <AlertCircle className="w-16 h-16 mx-auto text-red-400 mb-4" />
        <h2 className="text-xl font-bold text-red-600 mb-2">Error al cargar el dashboard</h2>
        <p className="text-slate-500 mb-6">{error}</p>
        <button onClick={cargarDashboard}
          className="bg-[#0B1D3A] text-white px-6 py-3 rounded-xl font-semibold hover:bg-[#0f2647] transition-colors">
          Reintentar
        </button>
      </div>
    );
  }

  // ─── Estado vacío: sin tesis ─────────────────────────────────────
  if (!data?.tieneTesis || !data.tesis) {
    return (
      <div className="max-w-3xl mx-auto mt-20 text-center bg-white p-12 rounded-3xl shadow-sm border border-slate-100">
        <div className="w-24 h-24 mx-auto bg-gradient-to-br from-[#D4AF37]/20 to-[#0B1D3A]/10 rounded-full flex items-center justify-center mb-6">
          <GraduationCap className="w-12 h-12 text-[#D4AF37]" />
        </div>
        <h2 className="text-3xl font-bold text-[#0B1D3A] mb-3">
          ¡Bienvenido, {data?.nombreEstudiante || user?.nombres || "Estudiante"}!
        </h2>
        <p className="text-slate-500 mb-8 max-w-md mx-auto">
          Aún no tienes un proyecto de tesis registrado. Comienza ahora para avanzar hacia tu grado profesional.
        </p>
        <button onClick={() => navigate("/tesis/registrar")}
          className="bg-[#D4AF37] hover:bg-yellow-500 text-[#0B1D3A] px-8 py-3.5 rounded-full font-bold text-lg shadow-lg hover:shadow-xl transition-all hover:scale-105 flex items-center gap-2 mx-auto">
          <Sparkles className="w-5 h-5" /> Registrar mi Proyecto
        </button>
      </div>
    );
  }

  // ─── Cálculo del gráfico circular ────────────────────────────────
  const percent = Math.min(100, Math.max(0, data.tesis.porcentajeAvance));
  const radius = 45;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percent / 100) * circumference;

  const tareasPendientes = data.tareasPendientes.filter(t => !t.completada).length;
  const tareasCompletadas = data.tareasPendientes.filter(t => t.completada).length;

  return (
    <div className="max-w-7xl mx-auto space-y-6">

      {/* ═══ BANNER PRINCIPAL ═══ */}
      <div className="relative rounded-3xl overflow-hidden shadow-lg h-52 md:h-60 flex items-center">
        <img
          src="/unamba.png"
          alt="UNAMBA"
          className="absolute inset-0 w-full h-full object-cover"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = "none";
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B1D3A] via-[#0B1D3A]/95 to-[#0B1D3A]/70" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(212,175,55,0.15),transparent_50%)]" />

        <div className="relative z-10 px-6 md:px-10 max-w-2xl">
          <div className="flex items-center gap-2 mb-3">
            <span className="inline-block w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
            <span className="text-[#D4AF37] text-xs font-bold uppercase tracking-wider">Estudiante UNAMBA</span>
          </div>
          <h2 className="text-2xl md:text-4xl font-bold text-white mb-3 leading-tight">
            Tu plan de tesis, un paso más<br className="hidden md:block" /> hacia tu grado profesional
          </h2>
          <p className="text-gray-300 text-sm mb-5 max-w-lg">
            Organiza, planifica y avanza con el respaldo de la Universidad Nacional Micaela Bastidas de Apurímac.
          </p>
          <button onClick={() => setShowUploadModal(true)}
            className="bg-[#D4AF37] hover:bg-yellow-400 text-[#0B1D3A] px-6 py-2.5 rounded-full font-bold text-sm flex items-center gap-2 transition-all shadow-lg hover:shadow-xl hover:scale-105">
            <Upload className="w-4 h-4" /> Subir Documento <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ═══ GRID PRINCIPAL ═══ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* COLUMNA IZQUIERDA */}
        <div className="lg:col-span-9 space-y-6">

          {/* Fila: Proyecto + Accesos rápidos */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">

            {/* Tarjeta Proyecto */}
            <div className="md:col-span-6 bg-white p-6 rounded-3xl shadow-sm border border-slate-100 flex flex-col justify-between hover:shadow-md transition-shadow">
              <div>
                <div className="flex justify-between items-start mb-4">
                  <h3 className="font-bold text-lg text-[#0B1D3A] flex items-center gap-2">
                    <FileText className="w-5 h-5" /> Mi Proyecto
                  </h3>
                  <EstadoTesisBadge estado={data.tesis.estado} />
                </div>
                <h4 className="font-semibold text-slate-800 mb-2 leading-tight line-clamp-2">
                  {data.tesis.titulo}
                </h4>
                <p className="text-xs text-slate-400 font-mono mb-4">{data.tesis.codigo}</p>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mb-6">
                  <span className="flex items-center gap-1 bg-slate-50 px-2 py-1 rounded-lg">
                    <GraduationCap className="w-3.5 h-3.5" /> Pregrado
                  </span>
                  <span className="flex items-center gap-1 bg-slate-50 px-2 py-1 rounded-lg">
                    <User className="w-3.5 h-3.5" /> {data.tesis.asesor || "Sin asignar"}
                  </span>
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 mb-1.5">
                  <span>Avance total</span>
                  <span className="text-[#0B1D3A]">{percent}%</span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2.5 mb-4 overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-[#0B1D3A] to-[#D4AF37] h-2.5 rounded-full transition-all duration-700"
                    style={{ width: `${percent}%` }}
                  />
                </div>
                <button
                  onClick={() => {
                    if (data.tesis?.expedienteId) {
                      navigate(`/expedientes/${data.tesis.expedienteId}`);
                    } else {
                      setToast({ msg: "El expediente aún no está asignado", type: "error" });
                    }
                  }}
                  className="text-[#0B1D3A] font-bold text-sm flex items-center gap-1 hover:gap-2 transition-all"
                >
                  Ver detalles <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Accesos Rápidos */}
            <div className="md:col-span-6 grid grid-cols-2 gap-3">
              {[
                { icon: Upload, label: "Subir\nDocumento", onClick: () => setShowUploadModal(true), color: "text-[#0B1D3A]" },
                { icon: CalendarIcon, label: "Agendar\nReunión", onClick: () => setShowModalReunion(true), color: "text-[#0B1D3A]" },
                { icon: BookOpen, label: "Consultar\nRecursos", onClick: () => setShowModalRecursos(true), color: "text-[#0B1D3A]" },
                { icon: MessageSquare, label: "Contactar\nAsesor", onClick: () => setShowModalContacto(true), color: "text-[#0B1D3A]" },
              ].map((acc, i) => (
                <button key={i} onClick={acc.onClick}
                  className="bg-white p-4 rounded-3xl shadow-sm border border-slate-100 flex flex-col items-center justify-center text-center cursor-pointer hover:shadow-md hover:border-[#D4AF37]/50 hover:-translate-y-0.5 transition-all group"
                  aria-label={acc.label.replace("\n", " ")}>
                  <acc.icon className={`w-7 h-7 ${acc.color} mb-2 group-hover:scale-110 transition-transform`} strokeWidth={1.5} />
                  <p className="text-[11px] font-bold text-slate-700 whitespace-pre-line leading-tight">{acc.label}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Fila: Avance + Calendario + Recursos */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

            {/* Gráfico de Avance */}
            <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
              <h3 className="font-bold text-[#0B1D3A] flex items-center gap-2 mb-6">
                <TrendingUp className="w-5 h-5" /> Mi Avance
              </h3>
              <div className="flex flex-col items-center">
                <div className="relative w-32 h-32 flex items-center justify-center mb-5">
                  <svg className="transform -rotate-90 w-32 h-32">
                    <circle cx="64" cy="64" r={radius} stroke="#F1F5F9" strokeWidth="10" fill="transparent" />
                    <circle cx="64" cy="64" r={radius} stroke="url(#grad)" strokeWidth="10" fill="transparent"
                      strokeDasharray={circumference} strokeDashoffset={strokeDashoffset} strokeLinecap="round"
                      className="transition-all duration-1000" />
                    <defs>
                      <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#0B1D3A" />
                        <stop offset="100%" stopColor="#D4AF37" />
                      </linearGradient>
                    </defs>
                  </svg>
                  <div className="absolute flex flex-col items-center">
                    <span className="text-3xl font-black text-[#0B1D3A]">{percent}%</span>
                    <span className="text-[10px] text-slate-500 font-medium">Completado</span>
                  </div>
                </div>

                {/* Resumen de tareas */}
                <div className="w-full space-y-2 pt-4 border-t border-slate-100">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Completadas
                    </span>
                    <span className="font-bold text-emerald-600">{tareasCompletadas}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500 flex items-center gap-1.5">
                      <Circle className="w-3.5 h-3.5 text-[#D4AF37]" /> Pendientes
                    </span>
                    <span className="font-bold text-[#D4AF37]">{tareasPendientes}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Calendario Dinámico */}
            <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-bold text-[#0B1D3A] flex items-center gap-2">
                  <CalendarIcon className="w-5 h-5" /> Calendario
                </h3>
              </div>
              <p className="text-center font-bold text-sm text-slate-700 mb-3 capitalize">
                {calendario.nombreMes}
              </p>
              <div className="grid grid-cols-7 gap-1 text-center">
                {calendario.diasSemana.map((d, i) => (
                  <div key={i} className="text-[10px] font-bold text-slate-400 py-1">{d}</div>
                ))}
                {calendario.dias.map((day, i) => (
                  <div key={i} className={`py-1.5 rounded-lg text-xs transition-colors ${
                    day === calendario.hoy.getDate()
                      ? "bg-[#0B1D3A] text-white font-bold"
                      : day
                      ? "text-slate-600 hover:bg-slate-50"
                      : ""
                  }`}>
                    {day ?? ""}
                  </div>
                ))}
              </div>
            </div>

            {/* Recursos Útiles */}
            <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
              <h3 className="font-bold text-[#0B1D3A] mb-4 flex items-center gap-2">
                <BookOpen className="w-5 h-5" /> Recursos Útiles
              </h3>
              <div className="space-y-3">
                {[
                  { title: "Guía para la elaboración de tesis", icon: FileText },
                  { title: "Normas APA 7.ª edición", icon: BookOpen },
                  { title: "Repositorio Institucional", icon: BookOpen },
                ].map((res, i) => (
                  <div key={i} className="flex items-center gap-3 group cursor-pointer p-2 rounded-xl hover:bg-slate-50 transition-colors">
                    <div className="bg-blue-50 p-2 rounded-lg group-hover:bg-[#0B1D3A] transition-colors">
                      <res.icon className="w-4 h-4 text-[#0B1D3A] group-hover:text-white" />
                    </div>
                    <span className="text-xs font-medium text-slate-700 flex-1">{res.title}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#D4AF37] group-hover:translate-x-0.5 transition-all" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* ═══ COLUMNA DERECHA: Tareas ═══ */}
        <div className="lg:col-span-3 space-y-6">
          <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 sticky top-6">
            <div className="flex justify-between items-center mb-5">
              <h3 className="font-bold text-[#0B1D3A] flex items-center gap-2">
                <Bell className="w-5 h-5" /> Mis Tareas
              </h3>
              <span className="bg-[#D4AF37]/20 text-[#0B1D3A] text-[10px] font-bold px-2.5 py-1 rounded-full">
                {data.tareasPendientes.length}
              </span>
            </div>

            {data.tareasPendientes.length === 0 ? (
              <div className="text-center py-8">
                <CheckCircle2 className="w-12 h-12 text-emerald-300 mx-auto mb-2" />
                <p className="text-xs text-slate-500 font-medium">¡Sin tareas pendientes!</p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                {data.tareasPendientes.map((t) => (
                  <div key={t.id} className={`flex gap-3 items-start p-3 rounded-xl transition-colors ${
                    t.completada ? "bg-slate-50" : "bg-[#D4AF37]/5 hover:bg-[#D4AF37]/10"
                  }`}>
                    <div className="mt-0.5 shrink-0">
                      {t.completada
                        ? <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        : <Circle className="w-4 h-4 text-[#D4AF37]" />
                      }
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-semibold leading-tight ${
                        t.completada ? "text-slate-400 line-through" : "text-slate-800"
                      }`}>{t.nombre}</p>
                      <p className="text-[10px] text-slate-400 mt-1">
                        📅 {t.fechaLimite}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ═══ MODALES (Lazy Loaded) ═══ */}
      <Suspense fallback={null}>
        {showUploadModal && data.tesis && (
          <SubirDocumentoModal
            tesisId={data.tesis.id}
            onClose={() => setShowUploadModal(false)}
            onSuccess={() => {
              setShowUploadModal(false);
              setToast({ msg: "¡Documento subido exitosamente!", type: "success" });
              cargarDashboard();
            }}
          />
        )}

        {showModalReunion && (
          
          <ModalReunion onClose={() => setShowModalReunion(false)} />
        )}
        {showModalRecursos && (
          <ModalRecursos onClose={() => setShowModalRecursos(false)} />
        )}
        {showModalContacto && data.tesis && (
          <ModalContacto
            onClose={() => setShowModalContacto(false)}
            tesisId={data.tesis.id}
            tieneAsesor={Boolean(data.tesis.asesor && data.tesis.asesor !== "Sin asignar")}
          />
        )}
      </Suspense>

      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}