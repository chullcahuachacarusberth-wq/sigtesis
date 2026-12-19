import { useEffect, useState, useMemo } from "react";
import { api } from "../lib/api";
import {
  Users, BookOpen, CheckCircle2, Clock, Loader2, TrendingUp, ShieldCheck,
  UserPlus, Search, ChevronDown, ChevronUp, ArrowUpRight, ArrowDownRight,
  MoreVertical, Eye, Edit, Filter, RefreshCw, AlertCircle, GraduationCap
} from "lucide-react";
import { useNavigate } from "react-router-dom";

// ═══════════════════════════════════════════════════════════════
//  INTERFACES
// ═══════════════════════════════════════════════════════════════
interface AdminData {
  totalUsuarios: number;
  totalTesis: number;
  tesisAprobadas: number;
  tesisEnProceso: number;
  tesisPorEscuela: Record<string, number>;
  tesisPorEstado: Record<string, number>;
  ultimosUsuarios: {
    id: number;
    nombre: string;
    email: string;
    rol: string;
    fecha: string;
  }[];
}

type SortKey = "nombre" | "email" | "rol" | "fecha";

// ═══════════════════════════════════════════════════════════════
//  COMPONENTE PRINCIPAL
// ═══════════════════════════════════════════════════════════════
export default function AdminDashboard() {
  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  // Filtros y búsqueda
  const [searchQuery, setSearchQuery] = useState("");
  const [rolFilter, setRolFilter] = useState("TODOS");
  const [sortKey, setSortKey] = useState<SortKey>("fecha");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  const cargarDatos = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/admin/dashboard");
      setData(res.data);
    } catch (err) {
      console.error("Error cargando admin:", err);
      setError("No se pudieron cargar los datos del panel administrativo.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  // ─── Filtrado y ordenamiento de usuarios ───────────────────
  const usuariosFiltrados = useMemo(() => {
    if (!data?.ultimosUsuarios) return [];

    let arr = data.ultimosUsuarios.filter((u) => {
      const matchSearch =
        !searchQuery ||
        u.nombre.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.email.toLowerCase().includes(searchQuery.toLowerCase());
      const matchRol = rolFilter === "TODOS" || u.rol === rolFilter;
      return matchSearch && matchRol;
    });

    arr.sort((a, b) => {
      const va = String(a[sortKey] ?? "").toLowerCase();
      const vb = String(b[sortKey] ?? "").toLowerCase();
      return sortDir === "asc" ? va.localeCompare(vb) : vb.localeCompare(va);
    });

    return arr;
  }, [data, searchQuery, rolFilter, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(usuariosFiltrados.length / perPage));
  const pageItems = usuariosFiltrados.slice((page - 1) * perPage, page * perPage);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, rolFilter, perPage]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  // ─── Cálculos para gráficos ────────────────────────────────
  const total = data?.totalTesis || 1;
  const porcentajeAprobadas = Math.round(((data?.tesisAprobadas || 0) / total) * 100);
  const porcentajeEnProceso = Math.round(((data?.tesisEnProceso || 0) / total) * 100);

  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffsetAprobadas =
    circumference - (porcentajeAprobadas / 100) * circumference;

  // Colores para escuelas
  const coloresEscuela = [
    "#0B1D3A", "#D4AF37", "#10B981", "#F59E0B", "#EF4444",
    "#8B5CF6", "#EC4899", "#06B6D4", "#84CC16", "#F97316"
  ];

  // ─── Estados de carga/error ────────────────────────────────
  if (loading) {
    return (
      <div className="flex h-full items-center justify-center gap-3">
        <Loader2 className="w-10 h-10 animate-spin text-[#0B1D3A]" />
        <span className="text-slate-500 text-sm">Cargando panel administrativo...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-12 text-center">
        <AlertCircle className="w-14 h-14 text-red-400 mx-auto mb-4" />
        <h3 className="text-lg font-bold text-slate-700 mb-2">Error al cargar el panel</h3>
        <p className="text-sm text-slate-500 mb-4">{error}</p>
        <button
          onClick={cargarDatos}
          className="bg-[#0B1D3A] text-white px-5 py-2.5 rounded-xl flex items-center gap-2 mx-auto hover:bg-[#0f2647] transition-colors"
        >
          <RefreshCw className="w-4 h-4" /> Reintentar
        </button>
      </div>
    );
  }

  if (!data) {
    return <p className="p-8 text-center text-slate-500">No hay datos disponibles.</p>;
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12">
      {/* ═══ BANNER GERENCIAL ═══ */}
      <div className="relative rounded-3xl overflow-hidden shadow-xl h-64 flex items-center border border-slate-200">
        <img
          src="/unamba.png"
          alt="UNAMBA Campus"
          className="absolute inset-0 w-full h-full object-cover"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = "none";
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B1D3A] via-[#0B1D3A]/90 to-[#0B1D3A]/70" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(212,175,55,0.15),transparent_50%)]" />

        <div className="relative z-10 px-10">
          <div className="flex items-center gap-3 mb-3">
            <span className="inline-block w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
            <span className="text-[#D4AF37] font-bold tracking-widest text-xs uppercase">
              Administrador General · Sesión activa
            </span>
          </div>
          <h1 className="text-4xl font-black text-white mb-2">Visión Global Institucional</h1>
          <p className="text-gray-300 max-w-xl text-sm leading-relaxed">
            Panel de control gerencial de SIGTESIS. Supervisa el avance de las investigaciones,
            la carga académica y la gestión de usuarios en todas las escuelas profesionales de la UNAMBA.
          </p>
        </div>
      </div>

      {/* ═══ TARJETAS DE MÉTRICAS CON TENDENCIA ═══ */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Usuarios Totales",
            value: data.totalUsuarios || 0,
            icon: Users,
            color: "text-indigo-600",
            bg: "bg-indigo-50",
            trend: "+12%",
            trendUp: true,
          },
          {
            label: "Tesis Registradas",
            value: data.totalTesis || 0,
            icon: BookOpen,
            color: "text-blue-600",
            bg: "bg-blue-50",
            trend: "+8%",
            trendUp: true,
          },
          {
            label: "Tesis Aprobadas",
            value: data.tesisAprobadas || 0,
            icon: CheckCircle2,
            color: "text-emerald-600",
            bg: "bg-emerald-50",
            trend: `${porcentajeAprobadas}%`,
            trendUp: true,
          },
          {
            label: "En Proceso",
            value: data.tesisEnProceso || 0,
            icon: Clock,
            color: "text-amber-600",
            bg: "bg-amber-50",
            trend: `${porcentajeEnProceso}%`,
            trendUp: false,
          },
        ].map((kpi, i) => (
          <div
            key={i}
            className={`${kpi.bg} rounded-2xl p-5 border border-transparent hover:border-slate-200 transition-all cursor-default`}
          >
            <div className="flex items-start justify-between mb-3">
              <kpi.icon className={`w-7 h-7 ${kpi.color}`} />
              <div
                className={`flex items-center gap-1 text-xs font-bold ${
                  kpi.trendUp ? "text-emerald-600" : "text-amber-600"
                }`}
              >
                {kpi.trendUp ? (
                  <ArrowUpRight className="w-3 h-3" />
                ) : (
                  <ArrowDownRight className="w-3 h-3" />
                )}
                {kpi.trend}
              </div>
            </div>
            <p className="text-3xl font-black text-[#0B1D3A] leading-tight">{kpi.value}</p>
            <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide mt-1">
              {kpi.label}
            </p>
          </div>
        ))}
      </div>

      {/* ═══ ACCIONES RÁPIDAS ═══ */}
      <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 flex flex-wrap justify-between items-center gap-4">
        <div>
          <h3 className="font-bold text-lg text-[#0B1D3A]">Gestión de Docentes</h3>
          <p className="text-sm text-slate-500">Crea cuentas para nuevos asesores de tesis.</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => navigate("/admin/usuarios")}
            className="bg-slate-100 text-slate-700 px-5 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-slate-200 transition-colors"
          >
            <Eye className="w-4 h-4" /> Ver Usuarios
          </button>
          <button
            onClick={() => navigate("/admin/docentes/crear")}
            className="bg-[#0B1D3A] text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 shadow-md hover:bg-[#0f2647] transition-colors"
          >
            <UserPlus className="w-5 h-5" /> Crear Docente
          </button>
        </div>
      </div>

      {/* ═══ GRÁFICOS ═══ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Gráfico de Dona */}
        <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 flex flex-col items-center">
          <h3 className="font-bold text-[#0B1D3A] text-lg w-full mb-6 flex items-center gap-2">
            <TrendingUp className="w-5 h-5" /> Estado Global de Tesis
          </h3>
          <div className="relative w-48 h-48 flex items-center justify-center mb-6">
            <svg className="transform -rotate-90 w-48 h-48">
              <circle cx="96" cy="96" r={radius} stroke="#F1F5F9" strokeWidth="16" fill="transparent" />
              <circle
                cx="96"
                cy="96"
                r={radius}
                stroke="#10B981"
                strokeWidth="16"
                fill="transparent"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffsetAprobadas}
                strokeLinecap="round"
                className="transition-all duration-1000"
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              <span className="text-4xl font-black text-[#0B1D3A]">{porcentajeAprobadas}%</span>
              <span className="text-xs text-slate-500 font-bold uppercase mt-1">Aprobadas</span>
            </div>
          </div>
          <div className="w-full space-y-3 mt-4">
            <div className="flex justify-between items-center text-sm">
              <span className="flex items-center gap-2 text-slate-600">
                <div className="w-3 h-3 rounded-full bg-emerald-500"></div> Aprobadas
              </span>
              <span className="font-bold text-slate-800">{data.tesisAprobadas || 0}</span>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="flex items-center gap-2 text-slate-600">
                <div className="w-3 h-3 rounded-full bg-slate-200"></div> En Proceso
              </span>
              <span className="font-bold text-slate-800">{data.tesisEnProceso || 0}</span>
            </div>
          </div>
        </div>

        {/* Tesis por Escuela */}
        <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 lg:col-span-2">
          <h3 className="font-bold text-[#0B1D3A] text-lg mb-6">
            Investigaciones por Escuela Profesional
          </h3>
          <div className="space-y-5">
            {Object.keys(data.tesisPorEscuela || {}).length === 0 ? (
              <div className="text-center py-8">
                <GraduationCap className="w-12 h-12 text-slate-200 mx-auto mb-2" />
                <p className="text-slate-500 text-sm">No hay datos de escuelas registrados.</p>
              </div>
            ) : (
              Object.entries(data.tesisPorEscuela).map(([escuela, cantidad], idx) => {
                const max = Math.max(...Object.values(data.tesisPorEscuela), 1);
                const width = (Number(cantidad) / max) * 100;
                const color = coloresEscuela[idx % coloresEscuela.length];
                return (
                  <div key={escuela}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="font-semibold text-slate-700 truncate max-w-[70%]">
                        {escuela}
                      </span>
                      <span className="text-slate-500 font-bold">{cantidad} tesis</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
                      <div
                        className="h-3 rounded-full transition-all duration-1000"
                        style={{ width: `${width}%`, backgroundColor: color }}
                      ></div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* ═══ TABLA DE USUARIOS CON FILTROS ═══ */}
      <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-6 border-b border-slate-100">
          <div className="flex flex-wrap justify-between items-center gap-4 mb-4">
            <h3 className="font-bold text-[#0B1D3A] text-lg">Últimos Usuarios Registrados</h3>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por nombre o email..."
                  className="pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20 focus:border-[#0B1D3A] w-64"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-red-500"
                  >
                    ×
                  </button>
                )}
              </div>
              <div className="relative">
                <select
                  value={rolFilter}
                  onChange={(e) => setRolFilter(e.target.value)}
                  className="appearance-none pl-3 pr-9 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20"
                >
                  <option value="TODOS">Todos los roles</option>
                  <option value="ESTUDIANTE">Estudiante</option>
                  <option value="DOCENTE">Docente</option>
                  <option value="COORDINADOR">Coordinador</option>
                  <option value="ADMIN">Administrador</option>
                </select>
                <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            </div>
          </div>

          <div className="text-xs text-slate-500">
            Mostrando {pageItems.length} de {usuariosFiltrados.length} usuarios
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50">
              <tr>
                {(["nombre", "email", "rol", "fecha"] as SortKey[]).map((key) => (
                  <th key={key} className="p-4">
                    <button
                      onClick={() => toggleSort(key)}
                      className="flex items-center gap-1 text-sm font-bold text-slate-600 uppercase hover:text-[#0B1D3A] transition-colors"
                    >
                      {key === "nombre" ? "Usuario" : key === "fecha" ? "Fecha Registro" : key}
                      {sortKey === key &&
                        (sortDir === "asc" ? (
                          <ChevronUp className="w-3 h-3" />
                        ) : (
                          <ChevronDown className="w-3 h-3" />
                        ))}
                    </button>
                  </th>
                ))}
                <th className="p-4 text-sm font-bold text-slate-600 uppercase text-right">
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-12 text-center">
                    <Users className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                    <p className="text-sm text-slate-400 font-medium">
                      No hay usuarios que coincidan con los filtros
                    </p>
                    {(searchQuery || rolFilter !== "TODOS") && (
                      <button
                        onClick={() => {
                          setSearchQuery("");
                          setRolFilter("TODOS");
                        }}
                        className="mt-2 text-xs text-blue-600 hover:underline"
                      >
                        Limpiar filtros
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                pageItems.map((u) => (
                  <tr key={u.id} className="border-b border-slate-50 hover:bg-slate-50 transition-colors">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#0B1D3A] to-[#1a3a5c] text-white flex items-center justify-center text-sm font-bold">
                          {u.nombre.charAt(0)}
                        </div>
                        <span className="font-semibold text-[#0B1D3A]">{u.nombre}</span>
                      </div>
                    </td>
                    <td className="p-4 text-sm text-slate-500">{u.email}</td>
                    <td className="p-4">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-bold ${
                          u.rol === "ADMIN"
                            ? "bg-purple-100 text-purple-700"
                            : u.rol === "COORDINADOR"
                            ? "bg-blue-100 text-blue-700"
                            : u.rol === "DOCENTE"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {u.rol}
                      </span>
                    </td>
                    <td className="p-4 text-sm text-slate-500">{u.fecha}</td>
                    <td className="p-4 text-right">
                      <button className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-[#0B1D3A] transition-colors">
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        {usuariosFiltrados.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-t border-slate-100">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>Filas:</span>
              <select
                value={perPage}
                onChange={(e) => setPerPage(Number(e.target.value))}
                className="border border-slate-200 rounded-lg px-2 py-1 text-xs focus:outline-none"
              >
                {[10, 25, 50].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              <span className="ml-2">
                Mostrando {(page - 1) * perPage + 1}–{Math.min(page * perPage, usuariosFiltrados.length)} de{" "}
                {usuariosFiltrados.length}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium disabled:opacity-30 hover:bg-slate-50 transition-colors"
              >
                ← Anterior
              </button>
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum: number;
                if (totalPages <= 5) pageNum = i + 1;
                else if (page <= 3) pageNum = i + 1;
                else if (page >= totalPages - 2) pageNum = totalPages - 4 + i;
                else pageNum = page - 2 + i;
                return (
                  <button
                    key={pageNum}
                    onClick={() => setPage(pageNum)}
                    className={`w-8 h-8 rounded-lg text-xs font-bold transition-colors ${
                      page === pageNum
                        ? "bg-[#0B1D3A] text-white"
                        : "hover:bg-slate-100 text-slate-600"
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}
              <button
                disabled={page === totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium disabled:opacity-30 hover:bg-slate-50 transition-colors"
              >
                Siguiente →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}