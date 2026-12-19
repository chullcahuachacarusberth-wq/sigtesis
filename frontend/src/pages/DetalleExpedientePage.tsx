import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { ArrowLeft, FileText, Download, CheckCircle2, Clock, User, Loader2, ShieldCheck, History, MessageSquare, UserPlus, X } from "lucide-react";

export default function DetalleExpedientePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [observaciones, setObservaciones] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Estados para el Asesor
  const [seccion, setSeccion] = useState("Capítulo 1");
  const [descripcion, setDescripcion] = useState("");

  // Estados para Asignar Asesor
  const [showModal, setShowModal] = useState(false);
  const [docentes, setDocentes] = useState<any[]>([]);
  const [selectedDocente, setSelectedDocente] = useState("");

  const isCoordinador = user?.roles.includes("COORDINADOR") || user?.roles.includes("ADMIN") || user?.roles.includes("SUPERADMIN");
  const isAsesor = user?.roles.includes("ASESOR");

  const cargarDatos = () => {
    api.get(`/expedientes/${id}`).then((res) => setData(res.data));
    api.get(`/observaciones/expediente/${id}`).then((res) => setObservaciones(res.data)).finally(() => setLoading(false));
  };

  useEffect(() => { cargarDatos(); }, [id]);

  const handleCrearObservacion = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post("/observaciones", { expedienteId: id, usuarioId: user?.id, seccion, descripcion });
      alert("Observación registrada");
      setDescripcion("");
      cargarDatos();
    } catch (err: any) { alert("Error"); }
  };

  const handleAbrirModal = async () => {
    try {
      const res = await api.get("/asignaciones/docentes");
      setDocentes(res.data);
      setShowModal(true);
    } catch (err) { alert("Error al cargar docentes"); }
  };

  const handleAsignar = async () => {
    if (!selectedDocente) return alert("Selecciona un docente");
    try {
      await api.post(`/asignaciones/tesis/${data.id_tesis}/asesor`, { docenteId: parseInt(selectedDocente) });
      alert("Asesor asignado correctamente");
      setShowModal(false);
      cargarDatos(); // Recargar
    } catch (err) { alert("Error al asignar"); }
  };

  if (loading) return <div className="flex h-full items-center justify-center"><Loader2 className="w-10 h-10 animate-spin text-[#0B1D3A]" /></div>;
  if (!data) return <p className="p-8">No se encontró el expediente.</p>;

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-10">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-slate-500 hover:text-[#0B1D3A] font-medium">
        <ArrowLeft className="w-5 h-5" /> Volver
      </button>

      {isCoordinador && (
    <button onClick={() => navigate(`/sustentacion/${data.id}`)} className="bg-blue-600 text-white px-4 py-2 rounded-lg font-bold text-sm ml-auto">
        Gestionar Jurados y Sustentación
    </button>
    )}

    {isCoordinador && (
    <button onClick={() => navigate(`/sustentacion/${id}`)} className="bg-[#D4AF37] text-[#0B1D3A] px-4 py-2 rounded-lg font-bold text-sm">
        Gestionar Sustentación
    </button>
    )}

      {/* CABECERA */}
      <div className="bg-[#0B1D3A] rounded-3xl p-8 text-white relative overflow-hidden shadow-lg">
        <div className="relative z-10">
          <h1 className="text-3xl font-black mb-2">{data.codigo}</h1>
          <p className="text-xl font-semibold text-blue-100">{data.titulo}</p>
          <div className="flex gap-6 mt-6 text-sm text-gray-300 items-center">
            <span className="flex items-center gap-2"><User className="w-4 h-4 text-[#D4AF37]"/> Tesista: {data.tesista}</span>
            <span className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#D4AF37]"/> Asesor: {data.asesor}
            </span>
            {/* BOTÓN PARA ASIGNAR ASESOR (Solo Coordinador) */}
            {isCoordinador && data.asesor === "Sin asignar" && (
              <button onClick={handleAbrirModal} className="bg-[#D4AF37] text-[#0B1D3A] px-4 py-2 rounded-lg font-bold text-sm ml-auto flex items-center gap-2">
                <UserPlus className="w-4 h-4" /> Asignar Asesor
              </button>
            )}
          </div>
        </div>
      </div>

      {/* MODAL DE ASIGNACIÓN */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-2xl w-full max-w-md shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-lg text-[#0B1D3A]">Asignar Asesor de Tesis</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-red-500"><X className="w-5 h-5"/></button>
            </div>
            <select value={selectedDocente} onChange={(e) => setSelectedDocente(e.target.value)} className="w-full border p-3 rounded-lg mb-4">
              <option value="">Seleccione un docente...</option>
              {docentes.map(d => (
                <option key={d.docente_id} value={d.docente_id}>{d.nombre} ({d.categoria})</option>
              ))}
            </select>
            <button onClick={handleAsignar} className="w-full bg-[#0B1D3A] text-white py-3 rounded-lg font-bold">Guardar Asignación</button>
          </div>
        </div>
      )}

      {/* RESTO DEL CONTENIDO (Observaciones y Documentos) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          
          {/* Documentos */}
          <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
            <h3 className="font-bold text-[#0B1D3A] text-lg mb-4 flex items-center gap-2"><FileText className="w-5 h-5" /> Documentos</h3>
            {data.documentos?.map((doc: any) => (
              <div key={doc.id} className="flex justify-between items-center p-4 border border-slate-100 rounded-xl mb-2">
                <p className="font-semibold text-sm">{doc.nombre}</p>
                <button className="text-[#0B1D3A]"><Download className="w-5 h-5" /></button>
              </div>
            ))}
          </div>

          {/* Observaciones */}
          <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
            <h3 className="font-bold text-[#0B1D3A] text-lg mb-4 flex items-center gap-2"><MessageSquare className="w-5 h-5" /> Observaciones</h3>
            
            {isAsesor && (
              <form onSubmit={handleCrearObservacion} className="mb-6 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <select value={seccion} onChange={(e) => setSeccion(e.target.value)} className="border p-2 rounded-lg text-sm mb-2">
                  <option value="Capítulo 1">Capítulo 1</option>
                  <option value="Capítulo 2">Capítulo 2</option>
                  <option value="Metodología">Metodología</option>
                </select>
                <textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Escribe la observación aquí..." className="w-full border p-3 rounded-lg text-sm mb-3" rows={3} required />
                <button type="submit" className="bg-[#0B1D3A] text-white px-4 py-2 rounded-lg text-sm font-bold">Registrar</button>
              </form>
            )}

            {observaciones.map((obs) => (
              <div key={obs.id} className="p-4 border-l-4 border-[#D4AF37] bg-slate-50 rounded-r-xl mb-3">
                <div className="flex justify-between mb-1">
                  <span className="font-bold text-sm text-[#0B1D3A]">{obs.seccion}</span>
                  <span className="text-xs text-slate-500">{obs.fecha}</span>
                </div>
                <p className="text-sm text-slate-700">{obs.descripcion}</p>
                <p className="text-xs text-slate-400 mt-2">Por: {obs.autor}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Historial */}
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 h-fit">
          <h3 className="font-bold text-[#0B1D3A] mb-4 flex items-center gap-2"><History className="w-5 h-5" /> Historial</h3>
          {data.historial?.map((h: any, i: number) => (
            <div key={i} className="border-l-2 border-slate-100 pl-4 mb-4 relative">
              <div className="absolute -left-[5px] top-1 w-2 h-2 bg-[#D4AF37] rounded-full"></div>
              <p className="text-sm font-bold text-slate-800">{h.estadoNuevo.replace(/_/g, ' ')}</p>
              <p className="text-xs text-slate-500">{h.fecha}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}