import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { ArrowLeft, Save, Loader2, BookOpen } from "lucide-react";

export default function RegistrarProyectoPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  
  const [formData, setFormData] = useState({
    titulo: "",
    resumen: "",
    escuelaId: 1 // Por defecto Ingeniería Informática (lo cambiaremos luego a dinámico)
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      await api.post("/tesis", formData);
      // Si todo sale bien, redirigimos al dashboard
      navigate("/dashboard");
    } catch (err: any) {
      setError(err.response?.data?.message || "Error al registrar el proyecto. Verifica los datos.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto">
      <button 
        onClick={() => navigate("/dashboard")}
        className="flex items-center gap-2 text-slate-500 hover:text-[#0B1D3A] font-medium mb-6 transition-colors"
      >
        <ArrowLeft className="w-5 h-5" /> Volver al Dashboard
      </button>

      <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="bg-[#0B1D3A] p-8 text-white">
          <div className="flex items-center gap-4 mb-2">
            <div className="bg-[#D4AF37] p-3 rounded-xl">
              <BookOpen className="w-6 h-6 text-[#0B1D3A]" />
            </div>
            <h1 className="text-2xl font-bold">Registrar Nuevo Proyecto de Tesis</h1>
          </div>
          <p className="text-blue-200 ml-16">Completa la información básica para iniciar tu expediente.</p>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-6">
          {error && (
            <div className="bg-red-50 text-red-600 p-4 rounded-xl text-sm border border-red-100">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">Título de la Tesis</label>
            <input
              type="text"
              required
              placeholder="Ej. Implementación de un sistema de gestión académica..."
              className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#D4AF37] outline-none transition-all"
              value={formData.titulo}
              onChange={(e) => setFormData({ ...formData, titulo: e.target.value })}
            />
            <p className="text-xs text-slate-400 mt-1">Debe tener mínimo 10 caracteres.</p>
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">Resumen del Proyecto</label>
            <textarea
              required
              rows={5}
              placeholder="Describe brevemente el problema, los objetivos y la metodología a utilizar..."
              className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#D4AF37] outline-none transition-all resize-none"
              value={formData.resumen}
              onChange={(e) => setFormData({ ...formData, resumen: e.target.value })}
            />
          </div>

          <div className="pt-4 border-t border-slate-100 flex justify-end gap-4">
            <button
              type="button"
              onClick={() => navigate("/dashboard")}
              className="px-6 py-3 text-slate-600 font-semibold hover:bg-slate-50 rounded-xl transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="bg-[#0B1D3A] hover:bg-[#152c4f] text-white px-8 py-3 rounded-xl font-bold flex items-center gap-2 transition-all shadow-md disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
              Guardar Proyecto
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}