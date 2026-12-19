import { useState } from "react";
import { X, Send, BookOpen, Calendar, AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { api } from "../lib/api";

// ═══════════════════════════════════════════════════════════════
//  1. Modal para Agendar Reunión
// ═══════════════════════════════════════════════════════════════
export function ModalReunion({ onClose }: { onClose: () => void }) {
  const [fecha, setFecha] = useState("");
  const [motivo, setMotivo] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    setTimeout(() => {
      alert("Solicitud de reunión enviada al asesor.");
      setLoading(false);
      onClose();
    }, 1000);
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white p-6 rounded-2xl w-full max-w-md shadow-2xl relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-6">
          <div className="w-12 h-12 bg-[#0B1D3A] rounded-xl flex items-center justify-center mb-3">
            <Calendar className="w-6 h-6 text-[#D4AF37]" />
          </div>
          <h3 className="text-xl font-bold text-[#0B1D3A]">Agendar Reunión</h3>
          <p className="text-sm text-slate-500 mt-1">Solicita una reunión con tu asesor de tesis.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-sm font-bold text-slate-600">Fecha y Hora</label>
            <input
              type="datetime-local"
              required
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className="w-full border border-slate-300 p-3 rounded-xl mt-1 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
            />
          </div>
          <div>
            <label className="text-sm font-bold text-slate-600">Motivo (opcional)</label>
            <textarea
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              className="w-full border border-slate-300 p-3 rounded-xl mt-1 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] resize-none"
              rows={3}
              placeholder="Ej. Dudas sobre el marco teórico..."
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#0B1D3A] hover:bg-[#0f2647] text-white py-3 rounded-xl font-bold disabled:opacity-50 flex items-center justify-center gap-2 transition-colors"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Enviando...
              </>
            ) : (
              "Solicitar Reunión"
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
//  2. Modal para Consultar Recursos
// ═══════════════════════════════════════════════════════════════
export function ModalRecursos({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white p-6 rounded-2xl w-full max-w-md shadow-2xl relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-6">
          <div className="w-12 h-12 bg-[#0B1D3A] rounded-xl flex items-center justify-center mb-3">
            <BookOpen className="w-6 h-6 text-[#D4AF37]" />
          </div>
          <h3 className="text-xl font-bold text-[#0B1D3A]">Recursos Útiles</h3>
          <p className="text-sm text-slate-500 mt-1">Material de apoyo para tu investigación.</p>
        </div>

        <div className="space-y-2">
          <a
            href="https://www.apa.org"
            target="_blank"
            rel="noreferrer"
            className="block p-3 border border-slate-100 rounded-xl hover:bg-slate-50 hover:border-[#D4AF37]/30 transition-all"
          >
            <p className="font-bold text-sm text-[#0B1D3A]">Normas APA 7ma Edición</p>
            <p className="text-xs text-slate-500">Guía oficial para citas y referencias.</p>
          </a>
          <a
            href="https://repositorio.unamba.edu.pe"
            target="_blank"
            rel="noreferrer"
            className="block p-3 border border-slate-100 rounded-xl hover:bg-slate-50 hover:border-[#D4AF37]/30 transition-all"
          >
            <p className="font-bold text-sm text-[#0B1D3A]">Repositorio UNAMBA</p>
            <p className="text-xs text-slate-500">Consulta tesis anteriores.</p>
          </a>
          <a
            href="#"
            className="block p-3 border border-slate-100 rounded-xl hover:bg-slate-50 hover:border-[#D4AF37]/30 transition-all"
          >
            <p className="font-bold text-sm text-[#0B1D3A]">Guía de Elaboración de Tesis</p>
            <p className="text-xs text-slate-500">Reglamento y formatos de la universidad.</p>
          </a>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
//  3. Modal para Contactar Asesor (BLINDADO)
// ═══════════════════════════════════════════════════════════════
interface ModalContactoProps {
  onClose: () => void;
  tesisId: number;
  tieneAsesor?: boolean; // 🔥 NUEVO: indica si la tesis tiene asesor
}

export function ModalContacto({ onClose, tesisId, tieneAsesor = true }: ModalContactoProps) {
  const [mensaje, setMensaje] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        "Error al enviar el mensaje";
      setError(typeof msg === "string" ? msg : JSON.stringify(msg));
    } finally {
      setLoading(false);
    }
  };

  // 🔥 BLOQUEO: Si no tiene asesor, mostramos mensaje claro
  if (!tieneAsesor) {
    return (
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div className="bg-white p-8 rounded-2xl w-full max-w-md shadow-2xl relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="text-center">
            <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-8 h-8 text-amber-600" />
            </div>
            <h3 className="text-xl font-bold text-[#0B1D3A] mb-2">Aún no tienes asesor</h3>
            <p className="text-sm text-slate-500 mb-6">
              Para poder contactar a tu asesor, primero debes tener uno asignado.
              Solicita a tu coordinador que te asigne un asesor de tesis.
            </p>
            <button
              onClick={onClose}
              className="bg-[#0B1D3A] hover:bg-[#0f2647] text-white px-6 py-3 rounded-xl font-bold transition-colors"
            >
              Entendido
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 🔥 ÉXITO
  if (success) {
    return (
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div className="bg-white p-8 rounded-2xl w-full max-w-sm shadow-2xl text-center">
          <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-8 h-8 text-emerald-600" />
          </div>
          <h3 className="text-lg font-bold text-[#0B1D3A] mb-2">¡Mensaje enviado!</h3>
          <p className="text-sm text-slate-500">Tu asesor recibirá la notificación.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white p-6 rounded-2xl w-full max-w-md shadow-2xl relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-6">
          <div className="w-12 h-12 bg-[#0B1D3A] rounded-xl flex items-center justify-center mb-3">
            <Send className="w-6 h-6 text-[#D4AF37]" />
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-sm font-bold text-slate-600">Mensaje</label>
            <textarea
              required
              value={mensaje}
              onChange={(e) => setMensaje(e.target.value)}
              className="w-full border border-slate-300 p-3 rounded-xl mt-1 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] resize-none"
              rows={4}
              placeholder="Escribe tu consulta aquí..."
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#D4AF37] hover:bg-yellow-500 text-[#0B1D3A] py-3 rounded-xl font-bold flex justify-center items-center gap-2 disabled:opacity-50 transition-colors"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Enviando...
              </>
            ) : (
              <>
                <Send className="w-4 h-4" /> Enviar Mensaje
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}