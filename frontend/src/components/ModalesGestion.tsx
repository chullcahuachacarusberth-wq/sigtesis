import { useState, useEffect, useMemo, useRef } from "react";
import { X, UserPlus, Download, FileText, Search, AlertCircle, Loader2, Info, Eye, ExternalLink, Calendar, MessageSquare } from "lucide-react";
import { api } from "../lib/api";

// ═══════════════════════════════════════════════════════════════
//  1. MODAL ASIGNAR ASESOR (Coordinador)
// ═══════════════════════════════════════════════════════════════
interface ModalAsignarAsesorProps {
  tesisId: number;
  onClose: () => void;
  onSuccess: () => void;
}

export function ModalAsignarAsesor({ tesisId, onClose, onSuccess }: ModalAsignarAsesorProps) {
  const [docentes, setDocentes] = useState<any[]>([]);
  const [selectedDocente, setSelectedDocente] = useState<number | "">("");
  const [motivo, setMotivo] = useState("");
  const [loading, setLoading] = useState(false);
  const [cargandoLista, setCargandoLista] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");

  useEffect(() => {
    setCargandoLista(true);
    api.get("/asignaciones/docentes-todos")
        .then((res) => {
        setDocentes(res.data);
        setError(null);
        })
        .catch((err) => {
        // 🔍 Log detallado para depurar
        console.error("Detalle backend:", err.response?.status, err.response?.data);

        // 🔒 SIEMPRE un string, nunca un objeto (evita React #31)
        const d = err.response?.data;
        const msg =
            (typeof d === "string" ? d : null) ||
            d?.error ||
            d?.message ||
            (err.response?.status === 403
            ? "Acceso denegado: tu sesión no tiene el rol necesario (recarga o vuelve a iniciar sesión)"
            : err.response?.status === 401
            ? "Sesión expirada, vuelve a iniciar sesión"
            : "Error al cargar la lista de docentes.");

        setError(String(msg));   // ← String() como red de seguridad final
        })
        .finally(() => setCargandoLista(false));
    }, []);

  const docentesFiltrados = useMemo(() => {
    if (!busqueda.trim()) return docentes;
    const q = busqueda.toLowerCase();
    return docentes.filter(
      (d) =>
        d.nombre?.toLowerCase().includes(q) ||
        d.categoria?.toLowerCase().includes(q) ||
        d.email?.toLowerCase().includes(q)
    );
  }, [docentes, busqueda]);

  const docenteSeleccionado = docentes.find((d) => d.docente_id === selectedDocente);
  const cupoDisponible = docenteSeleccionado
    ? docenteSeleccionado.max_tesis - docenteSeleccionado.tesis_asignadas
    : 0;
  const sinCupo = docenteSeleccionado ? cupoDisponible <= 0 : false;

  const handleAsignar = async () => {
    if (!selectedDocente) {
      setError("Selecciona un docente");
      return;
    }
    if (sinCupo) {
      setError("El docente no tiene cupo disponible");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await api.post(`/asignaciones/tesis/${tesisId}/asesor`, {
        docenteId: selectedDocente,
        motivo: motivo.trim() || undefined,
      });
      onSuccess();
    } catch (err: any) {
      const msg = err.response?.data?.error || "Error al asignar asesor. Verifica que el docente tenga cupo disponible.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white p-6 rounded-2xl w-full max-w-md shadow-2xl relative animate-in fade-in zoom-in-95 duration-200">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-6">
          <div className="w-12 h-12 bg-[#0B1D3A] rounded-xl flex items-center justify-center mb-3">
            <UserPlus className="w-6 h-6 text-[#D4AF37]" />
          </div>
          <h3 className="text-xl font-bold text-[#0B1D3A]">Asignar Asesor</h3>
          <p className="text-sm text-slate-500 mt-1">
            Selecciona un docente para asesorar la tesis. El estado inicial será <span className="font-bold text-blue-600">DESIGNADO</span>.
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2">
            <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        {cargandoLista ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-8 h-8 animate-spin text-[#0B1D3A]" />
            <span className="ml-3 text-sm text-slate-500">Cargando docentes...</span>
          </div>
        ) : (
          <>
            <div className="relative mb-3">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por nombre, categoría o email..."
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20 focus:border-[#0B1D3A]"
              />
            </div>

            <select
              value={selectedDocente}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedDocente(val === "" ? "" : parseInt(val));
                setError(null);
              }}
              className="w-full border border-slate-200 p-3 rounded-xl mb-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20 focus:border-[#0B1D3A] bg-white"
            >
              <option value="">Seleccione un docente...</option>
              {docentesFiltrados.map((d) => {
                const cupo = d.max_tesis - d.tesis_asignadas;
                const lleno = cupo <= 0;
                return (
                  <option key={d.docente_id} value={d.docente_id} disabled={lleno}>
                    {d.nombre} ({d.categoria}) — {d.tesis_asignadas}/{d.max_tesis}
                    {lleno ? " [SIN CUPO]" : ` [${cupo} disponible${cupo > 1 ? "s" : ""}]`}
                  </option>
                );
              })}
            </select>

            {docenteSeleccionado && (
              <div className={`p-3 rounded-xl mb-3 border ${sinCupo ? "bg-red-50 border-red-200" : "bg-blue-50 border-blue-200"}`}>
                <div className="flex items-start gap-2">
                  <Info className={`w-4 h-4 shrink-0 mt-0.5 ${sinCupo ? "text-red-500" : "text-blue-500"}`} />
                  <div className="text-xs">
                    <p className="font-semibold text-slate-800">{String(docenteSeleccionado.nombre ?? "")}</p>
                    <p className="text-slate-500">{String(docenteSeleccionado.email ?? "")}</p>
                    console.log("docenteSeleccionado:", docenteSeleccionado);
                    <div className="flex items-center gap-2 mt-2">
                      <span className={`font-bold ${sinCupo ? "text-red-600" : "text-emerald-600"}`}>
                        {docenteSeleccionado.tesis_asignadas}/{docenteSeleccionado.max_tesis}
                      </span>
                      <span className="text-slate-500">tesis asignadas</span>
                    </div>
                    {!sinCupo && (
                      <p className="text-emerald-600 font-medium mt-1">
                        ✓ {cupoDisponible} cupo{cupoDisponible > 1 ? "s" : ""} disponible{cupoDisponible > 1 ? "s" : ""}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="mb-4">
              <label className="text-xs font-semibold text-slate-600 mb-1 block">
                Motivo de asignación <span className="text-slate-400 font-normal">(opcional)</span>
              </label>
              <textarea
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Ej: Especialista en el tema de investigación..."
                rows={2}
                className="w-full border border-slate-200 p-3 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20 focus:border-[#0B1D3A] resize-none"
              />
            </div>

            <button
              onClick={handleAsignar}
              disabled={loading || !selectedDocente || sinCupo}
              className="w-full bg-[#0B1D3A] hover:bg-[#0f2647] text-white py-3 rounded-xl font-bold disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Asignando...
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  Guardar Asignación
                </>
              )}
            </button>

            <p className="text-[10px] text-slate-400 text-center mt-3">
              💡 El docente recibirá una notificación y deberá aceptar la designación.
              <br />
              Si ya existía un asesor, será marcado como <span className="font-bold">REEMPLAZADO</span> (histórico conservado).
            </p>
          </>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
//  2. MODAL DOCUMENTOS (Asesor)
// ═══════════════════════════════════════════════════════════════
interface ModalDocumentosProps {
  tesisId: number;
  onClose: () => void;
}

interface Documento {
  id: number;
  nombre: string;
  tipo: string;
  fecha: string;
  ruta: string;
  tamano?: number;
  version?: number;
}

export function ModalDocumentos({ tesisId, onClose }: ModalDocumentosProps) {
  const [documentos, setDocumentos] = useState<Documento[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");

  const cargarDocumentos = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/documentos/tesis/${tesisId}`);
      setDocumentos(res.data);
    } catch (err: any) {
      console.error("Error cargando documentos:", err);
      setError(err.response?.data?.message || "No se pudieron cargar los documentos.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarDocumentos();
  }, [tesisId]);

  const documentosFiltrados = useMemo(() => {
    if (!busqueda.trim()) return documentos;
    const q = busqueda.toLowerCase();
    return documentos.filter(
      (d) =>
        d.nombre?.toLowerCase().includes(q) ||
        d.tipo?.toLowerCase().includes(q)
    );
  }, [documentos, busqueda]);

  const formatBytes = (bytes?: number) => {
    if (!bytes) return "—";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getTipoIcon = (tipo: string) => {
    const t = tipo?.toLowerCase() || "";
    if (t.includes("plan") || t.includes("tesis")) return "📄";
    if (t.includes("informe")) return "📊";
    if (t.includes("anexo")) return "📎";
    return "📁";
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white p-6 rounded-2xl w-full max-w-lg shadow-2xl relative animate-in fade-in zoom-in-95 duration-200">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-6">
          <div className="w-12 h-12 bg-[#0B1D3A] rounded-xl flex items-center justify-center mb-3">
            <FileText className="w-6 h-6 text-[#D4AF37]" />
          </div>
          <h3 className="text-xl font-bold text-[#0B1D3A]">Documentos del Expediente</h3>
          <p className="text-sm text-slate-500 mt-1">
            Revisa y descarga los documentos subidos por el estudiante.
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2">
            <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-sm text-red-700">{error}</p>
              <button
                onClick={cargarDocumentos}
                className="text-xs text-red-600 font-semibold mt-1 hover:underline"
              >
                Reintentar
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-[#0B1D3A]" />
            <span className="ml-3 text-sm text-slate-500">Cargando documentos...</span>
          </div>
        ) : (
          <>
            {documentos.length > 0 && (
              <div className="relative mb-4">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar por nombre o tipo..."
                  className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20 focus:border-[#0B1D3A]"
                />
              </div>
            )}

            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
              {documentosFiltrados.length === 0 ? (
                <div className="text-center py-10">
                  <FileText className="w-12 h-12 text-slate-200 mx-auto mb-3" />
                  <p className="text-sm text-slate-500 font-medium">
                    {busqueda ? "No hay documentos que coincidan" : "No hay documentos subidos aún"}
                  </p>
                  {busqueda && (
                    <button
                      onClick={() => setBusqueda("")}
                      className="text-xs text-blue-600 hover:underline mt-2"
                    >
                      Limpiar búsqueda
                    </button>
                  )}
                </div>
              ) : (
                documentosFiltrados.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center gap-3 p-3 border border-slate-100 rounded-xl hover:bg-slate-50 hover:border-[#D4AF37]/30 transition-all group"
                  >
                    <div className="text-2xl shrink-0">{getTipoIcon(doc.tipo)}</div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm text-[#0B1D3A] truncate">{doc.nombre}</p>
                      <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5">
                        <span className="bg-slate-100 px-1.5 py-0.5 rounded font-medium">{doc.tipo || "Documento"}</span>
                        {doc.version && <span>v{doc.version}</span>}
                        <span>•</span>
                        <span>{doc.fecha}</span>
                        {doc.tamano && (
                          <>
                            <span>•</span>
                            <span>{formatBytes(doc.tamano)}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => {
                          const url = doc.ruta.startsWith("http")
                            ? doc.ruta
                            : `http://localhost:8080/uploads/${doc.ruta.split("/").pop()}`;
                          window.open(url, "_blank", "noopener,noreferrer");
                        }}
                        className="p-2 rounded-lg text-slate-400 hover:bg-[#0B1D3A] hover:text-white transition-colors"
                        title="Ver documento"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <a
                        href={doc.ruta.startsWith("http") ? doc.ruta : `http://localhost:8080/uploads/${doc.ruta.split("/").pop()}`}
                        target="_blank"
                        rel="noreferrer"
                        download
                        className="p-2 rounded-lg text-slate-400 hover:bg-[#D4AF37] hover:text-[#0B1D3A] transition-colors"
                        title="Descargar"
                      >
                        <Download className="w-4 h-4" />
                      </a>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>{documentosFiltrados.length} de {documentos.length} documentos</span>
              <button
                onClick={cargarDocumentos}
                className="text-[#0B1D3A] font-semibold hover:underline flex items-center gap-1"
              >
                <Loader2 className="w-3 h-3" /> Actualizar
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
//  3. MODAL AGENDAR REUNIÓN (Alumno/Asesor)
// ═══════════════════════════════════════════════════════════════
interface ModalReunionProps {
  onClose: () => void;
  tesisId?: number;
}

export function ModalReunion({ onClose, tesisId }: ModalReunionProps) {
  const [fecha, setFecha] = useState("");
  const [hora, setHora] = useState("");
  const [tema, setTema] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleEnviar = async () => {
    if (!fecha || !hora || !tema) {
      setError("Completa todos los campos");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await api.post("/reuniones", {
        tesisId,
        fecha: `${fecha}T${hora}`,
        tema,
      });
      setSuccess(true);
      setTimeout(() => {
        onClose();
      }, 2000);
    } catch (err: any) {
      setError(err.response?.data?.message || "Error al agendar la reunión");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div className="bg-white p-8 rounded-2xl w-full max-w-sm shadow-2xl text-center">
          <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Calendar className="w-8 h-8 text-emerald-600" />
          </div>
          <h3 className="text-lg font-bold text-[#0B1D3A] mb-2">¡Reunión agendada!</h3>
          <p className="text-sm text-slate-500">Tu asesor recibirá la notificación.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white p-6 rounded-2xl w-full max-w-md shadow-2xl relative animate-in fade-in zoom-in-95 duration-200">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-6">
          <div className="w-12 h-12 bg-[#0B1D3A] rounded-xl flex items-center justify-center mb-3">
            <Calendar className="w-6 h-6 text-[#D4AF37]" />
          </div>
          <h3 className="text-xl font-bold text-[#0B1D3A]">Agendar Reunión</h3>
          <p className="text-sm text-slate-500 mt-1">Solicita una reunión de asesoría con tu docente.</p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2">
            <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1 block">Fecha</label>
              <input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                min={new Date().toISOString().split("T")[0]}
                className="w-full border border-slate-200 p-2.5 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20 focus:border-[#0B1D3A]"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1 block">Hora</label>
              <input
                type="time"
                value={hora}
                onChange={(e) => setHora(e.target.value)}
                className="w-full border border-slate-200 p-2.5 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20 focus:border-[#0B1D3A]"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 mb-1 block">Tema a tratar</label>
            <textarea
              value={tema}
              onChange={(e) => setTema(e.target.value)}
              placeholder="Describe brevemente el tema de la reunión..."
              rows={3}
              className="w-full border border-slate-200 p-3 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20 focus:border-[#0B1D3A] resize-none"
            />
          </div>

          <button
            onClick={handleEnviar}
            disabled={loading}
            className="w-full bg-[#0B1D3A] hover:bg-[#0f2647] text-white py-3 rounded-xl font-bold disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Agendando...
              </>
            ) : (
              <>
                <Calendar className="w-4 h-4" />
                Solicitar Reunión
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
//  4. MODAL RECURSOS (Alumno)
// ═══════════════════════════════════════════════════════════════
interface ModalRecursosProps {
  onClose: () => void;
}

export function ModalRecursos({ onClose }: ModalRecursosProps) {
  const recursos = [
    { titulo: "Guía para la elaboración de tesis", tipo: "PDF", icon: "📘" },
    { titulo: "Normas APA 7.ª edición", tipo: "PDF", icon: "📗" },
    { titulo: "Repositorio Institucional UNAMBA", tipo: "Link", icon: "🔗" },
    { titulo: "Plantilla de plan de tesis", tipo: "DOCX", icon: "📝" },
    { titulo: "Manual de citación bibliográfica", tipo: "PDF", icon: "📕" },
  ];

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white p-6 rounded-2xl w-full max-w-md shadow-2xl relative animate-in fade-in zoom-in-95 duration-200">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-6">
          <div className="w-12 h-12 bg-[#0B1D3A] rounded-xl flex items-center justify-center mb-3">
            <FileText className="w-6 h-6 text-[#D4AF37]" />
          </div>
          <h3 className="text-xl font-bold text-[#0B1D3A]">Recursos Académicos</h3>
          <p className="text-sm text-slate-500 mt-1">Material de apoyo para tu investigación.</p>
        </div>

        <div className="space-y-2">
          {recursos.map((r, i) => (
            <div
              key={i}
              className="flex items-center gap-3 p-3 border border-slate-100 rounded-xl hover:bg-slate-50 hover:border-[#D4AF37]/30 transition-all cursor-pointer group"
            >
              <div className="text-2xl">{r.icon}</div>
              <div className="flex-1">
                <p className="font-semibold text-sm text-[#0B1D3A]">{r.titulo}</p>
                <span className="text-[10px] bg-slate-100 px-1.5 py-0.5 rounded font-medium text-slate-500">
                  {r.tipo}
                </span>
              </div>
              <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-[#D4AF37] transition-colors" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
//  5. MODAL CONTACTAR ASESOR (Alumno)
// ═══════════════════════════════════════════════════════════════
interface ModalContactoProps {
  onClose: () => void;
  tesisId: number;
}

export function ModalContacto({ onClose, tesisId }: ModalContactoProps) {
  const [mensaje, setMensaje] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleEnviar = async () => {
    if (!mensaje.trim()) {
      setError("Escribe un mensaje");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await api.post(`/mensajes/tesis/${tesisId}`, { mensaje: mensaje.trim() });
      setSuccess(true);
      setTimeout(() => onClose(), 2000);
    } catch (err: any) {
      setError(err.response?.data?.message || "Error al enviar el mensaje");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div className="bg-white p-8 rounded-2xl w-full max-w-sm shadow-2xl text-center">
          <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <MessageSquare className="w-8 h-8 text-emerald-600" />
          </div>
          <h3 className="text-lg font-bold text-[#0B1D3A] mb-2">¡Mensaje enviado!</h3>
          <p className="text-sm text-slate-500">Tu asesor recibirá la notificación.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white p-6 rounded-2xl w-full max-w-md shadow-2xl relative animate-in fade-in zoom-in-95 duration-200">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-6">
          <div className="w-12 h-12 bg-[#0B1D3A] rounded-xl flex items-center justify-center mb-3">
            <MessageSquare className="w-6 h-6 text-[#D4AF37]" />
          </div>
          <h3 className="text-xl font-bold text-[#0B1D3A]">Contactar Asesor</h3>
          <p className="text-sm text-slate-500 mt-1">Envía un mensaje directo a tu asesor de tesis.</p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2">
            <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        <textarea
          value={mensaje}
          onChange={(e) => setMensaje(e.target.value)}
          placeholder="Escribe tu mensaje aquí..."
          rows={5}
          className="w-full border border-slate-200 p-3 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20 focus:border-[#0B1D3A] resize-none mb-4"
        />

        <button
          onClick={handleEnviar}
          disabled={loading}
          className="w-full bg-[#0B1D3A] hover:bg-[#0f2647] text-white py-3 rounded-xl font-bold disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Enviando...
            </>
          ) : (
            <>
              <MessageSquare className="w-4 h-4" />
              Enviar Mensaje
            </>
          )}
        </button>
      </div>
    </div>
  );
}