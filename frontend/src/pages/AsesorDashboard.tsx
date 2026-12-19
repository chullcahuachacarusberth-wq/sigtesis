import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import {
  FileText, Users, MessageSquare, Loader2, AlertTriangle,
  Eye, Download, RefreshCw, ShieldCheck, Inbox, Send, CheckCircle2
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { ModalDocumentos } from "../components/ModalesGestion";

interface TesisAsignada {
  tesis_id: number;
  id_expediente?: number;
  codigo: string;
  titulo: string;
  estado: string;
  alumno: string;
  rutapdf?: string;
}

interface Mensaje {
  id: number;
  tesis_id: number;          // ← NUEVO: necesario para responder
  asunto?: string;
  contenido: string;
  leido: boolean;
  creada_en: string;
  tesis_codigo?: string;
  remitente: string;
}

// ─── Helper: normaliza cualquier respuesta a array ────────────────────
const toArray = <T,>(data: unknown): T[] => {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === "object" && Array.isArray((data as any).items))
    return (data as any).items as T[];
  return [];
};

// ─── Toast inline (reemplaza alert) ───────────────────────────────────
function Toast({ msg, type, onClose }: {
  msg: string; type: "success" | "error"; onClose: () => void;
}) {
  useEffect(() => {
    const t = setTimeout(onClose, 3000);
    return () => clearTimeout(t);
  }, [onClose]);
  return (
    <div className={`fixed bottom-6 right-6 z-[100] text-white px-5 py-3 rounded-xl
      shadow-2xl flex items-center gap-3 animate-[slideUp_.25s_ease]
      ${type === "success" ? "bg-emerald-600" : "bg-red-600"}`}>
      {type === "success" ? <CheckCircle2 className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
      <span className="text-sm font-medium">{msg}</span>
      <button onClick={onClose} className="ml-2 text-white/70 hover:text-white">×</button>
    </div>
  );
}

export default function AsesorDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [tesis, setTesis] = useState<TesisAsignada[]>([]);
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTesis, setSelectedTesis] = useState<number | null>(null);
  const [respondiendo, setRespondiendo] = useState<number | null>(null);
  const [respuesta, setRespuesta] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const cargar = async () => {
    setLoading(true);
    setError(null);
    try {
      const [rTesis, rMsg] = await Promise.allSettled([
        api.get("/asesor/tesis"),
        api.get("/mensajes/asesor"),
      ]);

      setTesis(rTesis.status === "fulfilled" ? toArray<TesisAsignada>(rTesis.value.data) : []);
      setMensajes(rMsg.status === "fulfilled" ? toArray<Mensaje>(rMsg.value.data) : []);

      if (rTesis.status === "rejected" && rMsg.status === "rejected") {
        setError("No se pudieron cargar los datos");
      }
    } catch {
      setError("Error de conexión");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { cargar(); }, []);

  // ─── FIX: ahora recibe tesis_id del mensaje ────────────────────────
  const responder = async (msg: Mensaje) => {
    if (!respuesta.trim()) {
      setToast({ msg: "Escribe un mensaje antes de enviar", type: "error" });
      return;
    }
    if (!msg.tesis_id) {
      setToast({ msg: "Este mensaje no tiene tesis asociada (dato incompleto)", type: "error" });
      return;
    }

    setSaving(true);
    try {
      await api.post(`/mensajes/tesis/${msg.tesis_id}`, {
        mensaje: respuesta.trim(),
        asunto: `Re: ${msg.asunto || "Consulta sobre tu tesis"}`,
      });

      // Marcar el original como leído
      try { await api.post(`/mensajes/${msg.id}/leer`); } catch { /* no crítico */ }

      setRespondiendo(null);
      setRespuesta("");
      setToast({ msg: "✅ Respuesta enviada al tesista", type: "success" });
      cargar();
    } catch (err: any) {
      setToast({
        msg: err.response?.data?.error || "Error al enviar la respuesta",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const marcarLeido = async (msg: Mensaje) => {
    if (msg.leido) return;
    try {
      await api.post(`/mensajes/${msg.id}/leer`);
      setMensajes(prev => prev.map(m => m.id === msg.id ? { ...m, leido: true } : m));
    } catch { /* silencioso */ }
  };

  const noLeidos = mensajes.filter(m => !m.leido).length;

  if (loading)
    return (
      <div className="flex h-full items-center justify-center gap-3">
        <Loader2 className="w-10 h-10 animate-spin text-[#0B1D3A]" />
        <span className="text-slate-500 text-sm">Cargando panel del asesor...</span>
      </div>
    );

  if (error)
    return (
      <div className="p-12 text-center">
        <AlertTriangle className="w-14 h-14 text-red-400 mx-auto mb-4" />
        <h3 className="text-lg font-bold text-slate-700 mb-2">{error}</h3>
        <button onClick={cargar}
          className="bg-[#0B1D3A] text-white px-5 py-2.5 rounded-xl inline-flex items-center gap-2">
          <RefreshCw className="w-4 h-4" /> Reintentar
        </button>
      </div>
    );

  return (
    <div className="max-w-7xl mx-auto space-y-6">

      {/* Banner */}
      <div className="bg-gradient-to-br from-[#0B1D3A] to-[#1a3a5c] rounded-3xl p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-56 h-56 bg-[#D4AF37]/10 rounded-full -translate-y-1/2 translate-x-1/3" />
        <div className="relative z-10">
          <p className="text-[#D4AF37] font-bold tracking-widest text-xs uppercase mb-2">
            Panel de Asesoramiento
          </p>
          <h1 className="text-3xl font-bold mb-2">
            Bienvenido, {user?.nombres} {user?.apellidos} 👋
          </h1>
          <p className="text-gray-300 text-sm max-w-2xl">
            Revisa los avances de tus tesistas, descarga sus documentos y atiende sus mensajes.
          </p>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Tesis Asesoradas", value: tesis.length, icon: FileText, color: "text-[#0B1D3A]" },
          { label: "Mensajes Recibidos", value: mensajes.length, icon: MessageSquare, color: "text-blue-600" },
          { label: "Sin Leer", value: noLeidos, icon: Inbox, color: "text-[#D4AF37]" },
        ].map((k, i) => (
          <div key={i} className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm">
            <k.icon className={`w-5 h-5 ${k.color} mb-2`} />
            <p className="text-2xl font-bold text-[#0B1D3A]">{k.value}</p>
            <p className="text-[10px] text-slate-500 font-semibold uppercase">{k.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* ─── Mis Tesistas Asignados ─── */}
        <div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6">
          <h2 className="text-lg font-bold text-[#0B1D3A] mb-4 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5" /> Mis Tesistas Asignados
            <span className="text-xs font-normal text-slate-400">({tesis.length})</span>
          </h2>

          {tesis.length === 0 ? (
            <div className="text-center py-10">
              <Users className="w-10 h-10 text-slate-200 mx-auto mb-2" />
              <p className="text-sm text-slate-400">No tienes tesis asignadas actualmente.</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
              {tesis.map(t => (
                <div key={t.tesis_id}
                  className="p-4 border border-slate-100 rounded-2xl hover:border-[#D4AF37]/50 hover:shadow-md transition-all">
                  <div className="flex justify-between items-start gap-2 mb-2">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] text-[#0B1D3A] font-bold">{t.codigo}</p>
                      <p className="text-sm font-semibold text-slate-800 line-clamp-2">{t.titulo}</p>
                    </div>
                    <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-yellow-100 text-yellow-700">
                      {(t.estado || "BORRADOR").replace(/_/g, " ")}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mb-3">👤 {t.alumno}</p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => navigate(`/expedientes/${t.id_expediente || t.tesis_id}`)}
                      className="flex-1 text-xs font-bold text-[#0B1D3A] border border-slate-200 rounded-xl py-2 hover:bg-slate-50 flex items-center justify-center gap-1">
                      <Eye className="w-3.5 h-3.5" /> Ver Expediente
                    </button>
                    <button
                      onClick={() => setSelectedTesis(t.tesis_id)}
                      className="flex-1 text-xs font-bold text-white bg-[#0B1D3A] rounded-xl py-2 hover:bg-[#0f2647] flex items-center justify-center gap-1">
                      <Download className="w-3.5 h-3.5" /> Documentos
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ─── Mensajes de Alumnos ─── */}
        <div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-bold text-[#0B1D3A] flex items-center gap-2">
              <MessageSquare className="w-5 h-5" /> Mensajes de Alumnos
            </h2>
            {noLeidos > 0 && (
              <span className="bg-red-500 text-white text-[10px] font-bold px-2.5 py-1 rounded-full">
                {noLeidos} sin leer
              </span>
            )}
          </div>

          {mensajes.length === 0 ? (
            <div className="text-center py-10">
              <MessageSquare className="w-10 h-10 text-slate-200 mx-auto mb-2" />
              <p className="text-sm text-slate-400">No hay mensajes nuevos.</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
              {mensajes.map(m => (
                <div key={m.id}
                  onClick={() => marcarLeido(m)}
                  className={`p-4 rounded-2xl border transition-colors cursor-pointer ${
                    m.leido ? "border-slate-100 bg-white" : "border-[#D4AF37]/30 bg-[#D4AF37]/5"
                  }`}>
                  <div className="flex justify-between items-start gap-2 mb-1">
                    <p className="text-sm font-bold text-[#0B1D3A]">
                      {m.remitente}
                      {!m.leido && <span className="ml-2 inline-block w-2 h-2 bg-[#D4AF37] rounded-full animate-pulse" />}
                    </p>
                    <span className="text-[10px] text-slate-400 shrink-0">{m.creada_en}</span>
                  </div>
                  {m.asunto && (
                    <p className="text-xs font-semibold text-slate-600 mb-1">{m.asunto}</p>
                  )}
                  <p className="text-sm text-slate-700 line-clamp-3">{m.contenido}</p>
                  {m.tesis_codigo && (
                    <p className="text-[10px] text-slate-400 mt-1">📄 {m.tesis_codigo}</p>
                  )}

                  {/* Respuesta inline — FIX: pasa el mensaje completo */}
                  {respondiendo === m.id ? (
                    <div className="mt-3 flex gap-2" onClick={e => e.stopPropagation()}>
                      <input
                        value={respuesta}
                        onChange={e => setRespuesta(e.target.value)}
                        onKeyDown={e => e.key === "Enter" && !saving && responder(m)}
                        placeholder="Escribe tu respuesta..."
                        className="flex-1 text-sm border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20"
                        autoFocus
                      />
                      <button
                        onClick={() => responder(m)}
                        disabled={saving}
                        className="bg-[#0B1D3A] text-white px-3 rounded-xl hover:bg-[#0f2647] disabled:opacity-50">
                        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={(e) => { e.stopPropagation(); setRespondiendo(m.id); setRespuesta(""); }}
                      className="mt-2 text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1">
                      <Send className="w-3.5 h-3.5" /> Responder
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modal documentos */}
      {selectedTesis && (
        <ModalDocumentos tesisId={selectedTesis} onClose={() => setSelectedTesis(null)} />
      )}

      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}