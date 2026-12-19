import { useEffect, useMemo, useState, useRef } from "react";
import { useAuth } from "../lib/auth";
import { api } from "../lib/api";
import {
  Users, FileCheck, FileText, Loader2, UserPlus, AlertTriangle, Eye, X,
  Search, ChevronDown, ChevronUp, Inbox, TrendingUp, MoreVertical,
  FileSearch, History, Download, UserMinus, RefreshCw, CheckCircle2,
  BarChart3, Clock, GraduationCap, ArrowRight
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { ModalAsignarAsesor } from "../components/ModalesGestion";
import { createPortal } from "react-dom"; 

// ═══════════════════════════════════════════════════════════════
//  INTERFACES
// ═══════════════════════════════════════════════════════════════
interface TesisEscuela {
  tesis_id: number;
  codigo: string;
  titulo: string;
  estado: string;
  alumno: string;
  escuela: string;
  email_alumno: string;
  asesor?: string;
}

interface DocenteDetalle {
  docente_id: number;
  nombre: string;
  email: string;
  categoria: string;
  max_tesis: number;
  tesis_asignadas: number;
}

type SortKey = "codigo" | "alumno" | "estado";
type ToastType = "success" | "error" | "info";

function safeText(v: any): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (typeof v === "object") {
    // Caso { type, value }
    if ("value" in v && v.value !== null && v.value !== undefined) {
      return safeText(v.value);
    }
    // Caso { type, value, null } o cualquier otro
    if ("type" in v && "value" in v) {
      return v.value != null ? String(v.value) : "";
    }
    return JSON.stringify(v);
  }
  return String(v);
}
// ═══════════════════════════════════════════════════════════════
//  COMPONENTES UI INTERNOS (autocontenidos)
// ═══════════════════════════════════════════════════════════════

/** Badge de estado con colores según tipo */
function EstadoBadge({ estado }: { estado: any }) {
  // 🔥 Convertimos cualquier valor a string seguro
  const estadoStr = safeText(estado);

  const map: Record<string, string> = {
    BORRADOR: "bg-yellow-100 text-yellow-700 ring-yellow-200",
    PRESENTADO: "bg-blue-100 text-blue-700 ring-blue-200",
    EN_VALIDACION: "bg-indigo-100 text-indigo-700 ring-indigo-200",
    ADMITIDO: "bg-cyan-100 text-cyan-700 ring-cyan-200",
    EN_EVALUACION: "bg-purple-100 text-purple-700 ring-purple-200",
    PLAN_APROBADO: "bg-emerald-100 text-emerald-700 ring-emerald-200",
    EN_EJECUCION: "bg-teal-100 text-teal-700 ring-teal-200",
    INFORME_PRESENTADO: "bg-orange-100 text-orange-700 ring-orange-200",
    INFORME_EN_REVISION: "bg-amber-100 text-amber-700 ring-amber-200",
    INFORME_APROBADO: "bg-green-100 text-green-700 ring-green-200",
    JURADO_DESIGNADO: "bg-violet-100 text-violet-700 ring-violet-200",
    SUSTENTACION_PROGRAMADA: "bg-pink-100 text-pink-700 ring-pink-200",
    SUSTENTADO_APROBADO: "bg-lime-100 text-lime-700 ring-lime-200",
    CERRADO: "bg-slate-200 text-slate-700 ring-slate-300",
    OBSERVADO_ADMIN: "bg-red-100 text-red-700 ring-red-200",
  };

  const cls = map[estadoStr] ?? "bg-slate-100 text-slate-600 ring-slate-200";

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold ring-1 ${cls}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-60" />
      {estadoStr.replace(/_/g, " ")}
    </span>
  );
}

/** Barra de progreso con color dinámico */
function ProgressBar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const color = pct >= 100 ? "bg-red-500" : pct >= 60 ? "bg-[#D4AF37]" : "bg-emerald-500";
  return (
    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
      <div className={`h-full ${color} rounded-full transition-all duration-700`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Toast de notificación */
function Toast({ msg, type, onClose }: { msg: string; type: ToastType; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, 3500);
    return () => clearTimeout(t);
  }, [onClose]);

  const styles = {
    success: "bg-emerald-600",
    error: "bg-red-600",
    info: "bg-[#0B1D3A]",
  };

  return (
    <div className="fixed bottom-6 right-6 z-[100] animate-[slideUp_.25s_ease]">
      <div className={`${styles[type]} text-white px-5 py-3 rounded-xl shadow-2xl flex items-center gap-3`}>
        {type === "success" ? <CheckCircle2 className="w-5 h-5" /> : type === "error" ? <AlertTriangle className="w-5 h-5" /> : <FileCheck className="w-5 h-5" />}
        <span className="text-sm font-medium">{msg}</span>
        <button onClick={onClose} className="ml-2 text-white/70 hover:text-white"><X className="w-4 h-4" /></button>
      </div>
    </div>
  );
}

/** Dropdown de acciones (reemplaza los botones planos) */
function DropdownAcciones({ acciones }: {
  acciones: { label: string; icon: React.ReactNode; onClick: () => void; danger?: boolean }[];
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Cálculo de posición con position:fixed (escapa de overflow-x-auto)
  const abrir = () => {
    if (!btnRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    const menuW = 208; // w-52
    const menuH = acciones.length * 36 + 8;
    const left = Math.max(8, Math.min(r.right - menuW, window.innerWidth - menuW - 8));
    const top = r.bottom + menuH > window.innerHeight
      ? Math.max(8, r.top - menuH - 4)   // abrir hacia arriba si no cabe abajo
      : r.bottom + 4;
    setPos({ top, left });
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current?.contains(e.target as Node)) return;
      if (btnRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onScroll = () => setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  return (
    <>
      <button
        ref={btnRef}
        onClick={abrir}
        aria-label="Más acciones"
        aria-expanded={open}
        className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-[#0B1D3A] transition-colors"
      >
        <MoreVertical className="w-4 h-4" />
      </button>

      {/* 🚀 Portal: se renderiza en <body>, fuera de cualquier overflow */}
      {open && createPortal(
        <div
          ref={menuRef}
          style={{ position: "fixed", top: pos.top, left: pos.left }}
          className="w-52 bg-white rounded-xl shadow-2xl border border-slate-100 py-1 z-[9999] animate-[fadeIn_.12s_ease]"
          role="menu"
        >
          {acciones.map((a, i) => (
            <button
                key={i}
                role="menuitem"
                onClick={() => { setOpen(false); a.onClick(); }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium transition-colors ${
                a.danger ? "text-red-600 hover:bg-red-50" : "text-slate-700 hover:bg-slate-50"
                }`}
            >
                <span className="text-slate-400">{a.icon && typeof a.icon === "object" ? a.icon : null}</span>
                {String(a.label)}
            </button>
            ))}
        </div>,
        document.body
      )}
    </>
  );
}


// ═══════════════════════════════════════════════════════════════
//  COMPONENTE PRINCIPAL
// ═══════════════════════════════════════════════════════════════
export default function CoordinadorDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Datos
  const [tesis, setTesis] = useState<TesisEscuela[]>([]);
  const [docentes, setDocentes] = useState<DocenteDetalle[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorConexion, setErrorConexion] = useState(false);

  // Modales
  const [selectedDocente, setSelectedDocente] = useState<DocenteDetalle | null>(null);
  const [showModalAsignar, setShowModalAsignar] = useState(false);
  const [selectedTesis, setSelectedTesis] = useState<number | null>(null);

  // Filtros, búsqueda, orden, paginación
  const [q, setQ] = useState("");
  const [estadoFilter, setEstadoFilter] = useState("TODOS");
  const [sortKey, setSortKey] = useState<SortKey>("codigo");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  // Toast
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);

  // ─── Carga de datos ──────────────────────────────────────────
  const cargarDatos = async () => {
    setLoading(true);
    setErrorConexion(false);
    try {
      const [resTesis, resDocentes] = await Promise.all([
        api.get("/coordinador/tesis-escuela"),
        api.get("/coordinador/docentes-detalle"),
      ]);
      setTesis(resTesis.data);
      setDocentes(resDocentes.data);
    } catch {
      setErrorConexion(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { cargarDatos(); }, []);

  // ─── KPIs derivados ──────────────────────────────────────────
  const kpis = useMemo(() => ({
    total: tesis.length,
    borradores: tesis.filter(t => t.estado === "BORRADOR").length,
    enRevision: tesis.filter(t => ["EN_EVALUACION", "INFORME_EN_REVISION", "EN_VALIDACION"].includes(t.estado)).length,
    aprobadas: tesis.filter(t => ["PLAN_APROBADO", "INFORME_APROBADO", "SUSTENTADO_APROBADO", "CERRADO"].includes(t.estado)).length,
    docentesDisponibles: docentes.filter(d => d.tesis_asignadas < d.max_tesis).length,
    docentesLlenos: docentes.filter(d => d.tesis_asignadas >= d.max_tesis).length,
  }), [tesis, docentes]);

  // ─── Filtrado + ordenamiento ─────────────────────────────────
  const tesisFiltradas = useMemo(() => {
    let arr = tesis.filter(t => {
      const matchQ = !q ||
        t.codigo.toLowerCase().includes(q.toLowerCase()) ||
        t.alumno?.toLowerCase().includes(q.toLowerCase()) ||
        t.email_alumno?.toLowerCase().includes(q.toLowerCase()) ||
        t.titulo?.toLowerCase().includes(q.toLowerCase());
      const matchEstado = estadoFilter === "TODOS" || t.estado === estadoFilter;
      return matchQ && matchEstado;
    });
    arr.sort((a, b) => {
      const va = String(a[sortKey] ?? "").toLowerCase();
      const vb = String(b[sortKey] ?? "").toLowerCase();
      return sortDir === "asc" ? va.localeCompare(vb) : vb.localeCompare(va);
    });
    return arr;
  }, [tesis, q, estadoFilter, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(tesisFiltradas.length / perPage));
  const pageItems = tesisFiltradas.slice((page - 1) * perPage, page * perPage);
  useEffect(() => { setPage(1); }, [q, estadoFilter, perPage]);

  const toggleSort = (k: SortKey) => {
    if (sortKey === k) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortKey(k); setSortDir("asc"); }
  };

  // ─── Acciones por fila ───────────────────────────────────────
  const accionesPara = (t: TesisEscuela) => [
    { label: "Ver expediente", icon: <FileSearch className="w-4 h-4" />, onClick: () => navigate(`/expedientes/${t.tesis_id}`) },
    { label: "Asignar asesor", icon: <UserPlus className="w-4 h-4" />, onClick: () => { setSelectedTesis(t.tesis_id); setShowModalAsignar(true); } },
    { label: "Historial", icon: <History className="w-4 h-4" />, onClick: () => setToast({ msg: `Historial de ${t.codigo}`, type: "info" }) },
    { label: "Exportar PDF", icon: <Download className="w-4 h-4" />, onClick: () => setToast({ msg: `Generando PDF de ${t.codigo}...`, type: "info" }) },
  ];

    // 🔥 FUNCIÓN MÁGICA: Convierte cualquier valor (objeto, null, número) a texto seguro
  const safe = (v: any): string => {
    if (v === null || v === undefined) return "";
    if (typeof v === "object") {
      if ("value" in v) return String(v.value);
      return JSON.stringify(v);
    }
    return String(v);
  };

  // ─── Estados de carga/error ──────────────────────────────────
  if (loading) return (
    <div className="flex h-full items-center justify-center gap-3">
      <Loader2 className="w-10 h-10 animate-spin text-[#0B1D3A]" />
      <span className="text-slate-500 text-sm">Cargando panel...</span>
    </div>
  );

  if (errorConexion) return (
    <div className="p-12 text-center">
      <AlertTriangle className="w-14 h-14 text-red-400 mx-auto mb-4" />
      <h3 className="text-lg font-bold text-slate-700 mb-2">Error de conexión</h3>
      <p className="text-sm text-slate-500 mb-4">No se pudo cargar los datos del servidor.</p>
      <button onClick={cargarDatos} className="bg-[#0B1D3A] text-white px-5 py-2.5 rounded-xl flex items-center gap-2 mx-auto hover:bg-[#0f2647] transition-colors">
        <RefreshCw className="w-4 h-4" /> Reintentar
      </button>
    </div>
  );

  if (!user) return null;

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12">

      {/* ═══ BANNER ═══ */}
      <div className="bg-gradient-to-br from-[#0B1D3A] via-[#0f2647] to-[#1a3a5c] rounded-3xl p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-[#D4AF37]/8 rounded-full -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-1/3 w-40 h-40 bg-white/5 rounded-full translate-y-1/2" />
        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-3">
            <span className="inline-block w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
            <p className="text-[#D4AF37] font-bold tracking-widest text-xs uppercase">Panel de Coordinación · Sesión activa</p>
          </div>
          <h1 className="text-3xl font-bold mb-2">Bienvenido, {user.nombres} {user.apellidos} 👋</h1>
          <p className="text-gray-300 text-sm max-w-2xl">Gestiona expedientes de tesis, asigna asesores y supervisa la carga docente de tu escuela.</p>
        </div>
      </div>

      {/* ═══ KPIs ═══ */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: "Total Tesis", value: kpis.total, icon: FileText, color: "text-[#0B1D3A]", bg: "bg-blue-50" },
          { label: "Borradores", value: kpis.borradores, icon: Inbox, color: "text-yellow-600", bg: "bg-yellow-50" },
          { label: "En Revisión", value: kpis.enRevision, icon: Clock, color: "text-blue-600", bg: "bg-blue-50" },
          { label: "Aprobadas", value: kpis.aprobadas, icon: CheckCircle2, color: "text-emerald-600", bg: "bg-emerald-50" },
          { label: "Doc. Disponibles", value: `${kpis.docentesDisponibles}/${docentes.length}`, icon: Users, color: "text-[#D4AF37]", bg: "bg-amber-50" },
          { label: "Doc. Saturados", value: kpis.docentesLlenos, icon: AlertTriangle, color: "text-red-500", bg: "bg-red-50" },
        ].map((k, i) => (
        
        <div key={i} className={`${k.bg} rounded-2xl p-4 border border-transparent hover:border-slate-200 transition-all cursor-default`}>
            <k.icon className={`w-5 h-5 ${k.color} mb-2`} />
            <p className="text-2xl font-bold text-[#0B1D3A] leading-tight">{String(k.value ?? 0)}</p>
            <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide mt-1">{String(k.label ?? "")}</p>
        </div>
        ))}
      </div>

      {/* ═══ GRID PRINCIPAL ═══ */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">

        {/* ─── Tabla de tesis (3 cols) ─── */}
        <div className="xl:col-span-3 bg-white rounded-3xl shadow-sm border border-slate-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-[#0B1D3A] flex items-center gap-2">
              <FileText className="w-5 h-5" /> Tesis de la Escuela
              <span className="text-xs font-normal text-slate-400 ml-1">({tesisFiltradas.length})</span>
            </h2>
            <button onClick={cargarDatos} className="p-2 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-[#0B1D3A] transition-colors" title="Actualizar">
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>

          {/* Búsqueda + Filtro */}
          <div className="flex flex-col sm:flex-row gap-2 mb-4">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                value={q} onChange={e => setQ(e.target.value)}
                placeholder="Buscar código, alumno, email o título..."
                className="w-full pl-9 pr-9 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20 focus:border-[#0B1D3A] transition-shadow"
              />
              {q && (
                <button onClick={() => setQ("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-red-500">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="relative">
              <select
                value={estadoFilter} onChange={e => setEstadoFilter(e.target.value)}
                className="appearance-none pl-3 pr-9 py-2.5 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20 w-full sm:w-52"
              >
                {["TODOS", "BORRADOR", "PRESENTADO", "EN_VALIDACION", "ADMITIDO", "EN_EVALUACION", "PLAN_APROBADO", "EN_EJECUCION", "INFORME_PRESENTADO", "INFORME_EN_REVISION", "INFORME_APROBADO", "JURADO_DESIGNADO", "SUSTENTACION_PROGRAMADA", "SUSTENTADO_APROBADO", "CERRADO"].map(e => (
                  <option key={e} value={e}>{e.replace(/_/g, " ")}</option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>
          </div>

          {/* Tabla */}
          <div className="overflow-x-auto -mx-6 px-6">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200">
                  {(["codigo", "alumno", "estado"] as SortKey[]).map(k => (
                    <th key={k} className="p-3">
                      <button onClick={() => toggleSort(k)} className="flex items-center gap-1 text-[11px] font-bold text-slate-500 uppercase tracking-wider hover:text-[#0B1D3A] transition-colors">
                        {k}
                        {sortKey === k && (sortDir === "asc" ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                      </button>
                    </th>
                  ))}
                  <th className="p-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right w-12">⋮</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.length === 0 ? (
                  <tr><td colSpan={4} className="p-12 text-center">
                    <Inbox className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                    <p className="text-sm text-slate-400 font-medium">No hay tesis que coincidan</p>
                    {(q || estadoFilter !== "TODOS") && (
                      <button onClick={() => { setQ(""); setEstadoFilter("TODOS"); }} className="mt-2 text-xs text-blue-600 hover:underline">Limpiar filtros</button>
                    )}
                  </td></tr>
                ) : pageItems.map(t => (
                  <tr key={t.tesis_id} className="border-b border-slate-50 hover:bg-blue-50/30 transition-colors group">
                    <td className="p-3">
                    <p className="font-mono text-[11px] text-[#0B1D3A] font-semibold">{String(t.codigo ?? "")}</p>
                    <p className="text-[10px] text-slate-400 truncate max-w-[140px]" title={String(t.titulo ?? "")}>{String(t.titulo ?? "")}</p>
                    </td>
                    <td className="p-3">
                    <p className="font-semibold text-slate-800 text-sm">{String(t.alumno ?? "—")}</p>
                    <p className="text-[10px] text-slate-400">{String(t.email_alumno ?? "")}</p>
                    </td>
                    <td className="p-3">
                    <EstadoBadge estado={String(t.estado ?? "BORRADOR")} />
                    </td>
                    <td className="p-3 text-right">
                    <DropdownAcciones acciones={accionesPara(t)} />
                    </td>
                </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Paginación */}
          {tesisFiltradas.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-4 border-t border-slate-100">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>Filas:</span>
                <select value={perPage} onChange={e => setPerPage(Number(e.target.value))}
                  className="border border-slate-200 rounded-lg px-2 py-1 text-xs focus:outline-none">
                  {[10, 25, 50].map(n => <option key={n} value={n}>{n}</option>)}
                </select>
                <span className="ml-2">Mostrando {(page - 1) * perPage + 1}–{Math.min(page * perPage, tesisFiltradas.length)} de {tesisFiltradas.length}</span>
              </div>
              <div className="flex items-center gap-1">
                <button disabled={page === 1} onClick={() => setPage(p => p - 1)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium disabled:opacity-30 hover:bg-slate-50 transition-colors">← Anterior</button>
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pageNum: number;
                  if (totalPages <= 5) pageNum = i + 1;
                  else if (page <= 3) pageNum = i + 1;
                  else if (page >= totalPages - 2) pageNum = totalPages - 4 + i;
                  else pageNum = page - 2 + i;
                  return (
                    <button key={pageNum} onClick={() => setPage(pageNum)}
                      className={`w-8 h-8 rounded-lg text-xs font-bold transition-colors ${page === pageNum ? "bg-[#0B1D3A] text-white" : "hover:bg-slate-100 text-slate-600"}`}>
                      {pageNum}
                    </button>
                  );
                })}
                <button disabled={page === totalPages} onClick={() => setPage(p => p + 1)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium disabled:opacity-30 hover:bg-slate-50 transition-colors">Siguiente →</button>
              </div>
            </div>
          )}
        </div>

        {/* ─── Docentes (2 cols) ─── */}
        <div className="xl:col-span-2 space-y-6">

          {/* Panel de carga docente */}
          <div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold text-[#0B1D3A] flex items-center gap-2">
                <Users className="w-5 h-5" /> Carga Docente
              </h2>
              <span className="bg-slate-100 text-slate-600 text-xs font-bold px-3 py-1 rounded-full">
                {docentes.length}
              </span>
            </div>

            {/* Resumen rápido */}
            <div className="grid grid-cols-3 gap-2 mb-4">
              {[
                { label: "Libre", count: docentes.filter(d => d.tesis_asignadas === 0).length, cls: "bg-emerald-50 text-emerald-700" },
                { label: "Parcial", count: docentes.filter(d => d.tesis_asignadas > 0 && d.tesis_asignadas < d.max_tesis).length, cls: "bg-amber-50 text-amber-700" },
                { label: "Lleno", count: kpis.docentesLlenos, cls: "bg-red-50 text-red-700" },
              ].map((s, i) => (
                <div key={i} className={`${s.cls} rounded-xl p-3 text-center`}>
                  <p className="text-xl font-bold">{s.count}</p>
                  <p className="text-[10px] font-semibold uppercase">{s.label}</p>
                </div>
              ))}
            </div>

            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {docentes.length === 0 ? (
                <div className="text-center py-8">
                  <Users className="w-8 h-8 text-slate-200 mx-auto mb-2" />
                  <p className="text-sm text-slate-400">Sin docentes registrados</p>
                </div>
              ) : docentes.map(doc => {
                const lleno = doc.tesis_asignadas >= doc.max_tesis;
                return (
                  <div key={doc.docente_id}
                    className={`p-3 rounded-xl border transition-all cursor-pointer hover:shadow-md ${
                      lleno ? "border-red-100 bg-red-50/30" : "border-slate-100 hover:border-[#D4AF37]/40"
                    }`}
                    onClick={() => setSelectedDocente(doc)}>
                    <div className="flex items-center gap-3 mb-2">
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-bold shrink-0 ${
                        lleno ? "bg-red-500" : doc.tesis_asignadas / doc.max_tesis > 0.6 ? "bg-[#D4AF37]" : "bg-[#0B1D3A]"
                      }`}>
                        {doc.nombre.charAt(0)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-slate-800 text-sm truncate">{String(doc.nombre ?? "")}</p>
                        <p className="text-[10px] text-slate-400 truncate">{String(doc.email ?? "")}</p>
                      </div>
                      <Eye className="w-4 h-4 text-slate-300 shrink-0" />
                    </div>
                    <div className="flex items-center gap-2">
                      <ProgressBar value={doc.tesis_asignadas} max={doc.max_tesis} />
                      <span className={`text-[10px] font-bold whitespace-nowrap ${lleno ? "text-red-600" : "text-slate-500"}`}>
                        {doc.tesis_asignadas}/{doc.max_tesis}
                      </span>
                    </div>
                    <div className="flex items-center justify-between mt-1.5">
                      <span className="text-[9px] text-slate-400 uppercase font-medium">{doc.categoria}</span>
                      {lleno && <span className="text-[9px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded font-bold">SIN CUPO</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Actividad reciente */}
          <div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6">
            <h2 className="text-lg font-bold text-[#0B1D3A] flex items-center gap-2 mb-4">
              <TrendingUp className="w-5 h-5" /> Resumen
            </h2>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-blue-50 rounded-xl">
                <div className="flex items-center gap-3">
                  <FileText className="w-5 h-5 text-blue-600" />
                  <div>
                    <p className="text-sm font-semibold text-slate-800">Tesis activas</p>
                    <p className="text-[10px] text-slate-500">En proceso este periodo</p>
                  </div>
                </div>
                <span className="text-2xl font-bold text-blue-600">{kpis.total - kpis.borradores}</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-emerald-50 rounded-xl">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  <div>
                    <p className="text-sm font-semibold text-slate-800">Tasa de aprobación</p>
                    <p className="text-[10px] text-slate-500">Del total registrado</p>
                  </div>
                </div>
                <span className="text-2xl font-bold text-emerald-600">
                  {kpis.total > 0 ? Math.round((kpis.aprobadas / kpis.total) * 100) : 0}%
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ═══ MODAL DETALLE DOCENTE ═══ */}
      {selectedDocente && (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
                onClick={() => setSelectedDocente(null)}>
                <div onClick={e => e.stopPropagation()}
                    className="bg-white rounded-3xl p-8 w-full max-w-md shadow-2xl relative">
                
                {/* ✅ Botón cerrar corregido */}
                <button
                    onClick={() => setSelectedDocente(null)}
                    className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                    aria-label="Cerrar"
                >
                    <X className="w-5 h-5" />
                </button>

                {/* Contenido del modal */}
                <div className="text-center mb-6">
                    <div className="w-20 h-20 bg-gradient-to-br from-[#0B1D3A] to-[#1a3a5c] text-white rounded-full flex items-center justify-center mx-auto mb-4 text-2xl font-bold shadow-lg">
                    {selectedDocente.nombre.charAt(0)}
                    </div>
                    <h2 className="text-xl font-bold text-[#0B1D3A]">{String(selectedDocente.nombre ?? "")}</h2>
                    <p className="text-sm text-slate-500 mt-1">{String(selectedDocente.email ?? "")}</p>
                    <span className="inline-block mt-2 px-3 py-1 bg-slate-100 text-slate-600 text-xs font-bold rounded-full">
                    {String(selectedDocente.categoria ?? "")}
                    </span>
                </div>

            <div className="bg-slate-50 rounded-2xl p-5 space-y-4">
              <div>
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-slate-500 font-medium">Carga de Tesis</span>
                  <span className="font-bold text-[#0B1D3A]">{selectedDocente.tesis_asignadas} / {selectedDocente.max_tesis}</span>
                </div>
                <ProgressBar value={selectedDocente.tesis_asignadas} max={selectedDocente.max_tesis} />
                <p className="text-[10px] text-slate-400 mt-1">
                  {selectedDocente.max_tesis - selectedDocente.tesis_asignadas > 0
                    ? `${selectedDocente.max_tesis - selectedDocente.tesis_asignadas} cupo(s) disponible(s)`
                    : "Sin cupo disponible"}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                <div className="text-center">
                  <TrendingUp className="w-5 h-5 text-emerald-500 mx-auto mb-1" />
                  <p className="text-lg font-bold text-[#0B1D3A]">{selectedDocente.tesis_asignadas}</p>
                  <p className="text-[10px] text-slate-400">Activas</p>
                </div>
                <div className="text-center">
                  <FileCheck className="w-5 h-5 text-blue-500 mx-auto mb-1" />
                  <p className="text-lg font-bold text-[#0B1D3A]">{selectedDocente.max_tesis}</p>
                  <p className="text-[10px] text-slate-400">Máximo</p>
                </div>
              </div>
            </div>

            <button onClick={() => { setSelectedDocente(null); setSelectedTesis(null); setShowModalAsignar(true); }}
              className="w-full mt-6 bg-[#0B1D3A] text-white py-3 rounded-xl font-semibold text-sm hover:bg-[#1a3a5c] transition-colors flex items-center justify-center gap-2">
              <UserPlus className="w-4 h-4" /> Asignar Tesis a este Docente
            </button>
          </div>
        </div>
      )}

      {/* ═══ MODAL ASIGNAR ASESOR ═══ */}
      {showModalAsignar && selectedTesis && (
        <ModalAsignarAsesor
          tesisId={selectedTesis}
          onClose={() => setShowModalAsignar(false)}
          onSuccess={() => {
            setShowModalAsignar(false);
            cargarDatos();
            setToast({ msg: "✅ Asesor asignado correctamente", type: "success" });
          }}
        />
      )}

      {/* ═══ TOAST ═══ */}
      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}