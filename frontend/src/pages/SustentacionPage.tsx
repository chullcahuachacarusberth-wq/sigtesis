import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { ArrowLeft, UserPlus, Calendar, Save, Loader2, CheckCircle, FileText } from "lucide-react";

export default function SustentacionPage() {
  const { tesisId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const [docentes, setDocentes] = useState<any[]>([]);
  const [jurados, setJurados] = useState<any[]>([]);
  const [programacion, setProgramacion] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [presidente, setPresidente] = useState("");
  const [secretario, setSecretario] = useState("");
  const [vocal, setVocal] = useState("");

  const [fechaHora, setFechaHora] = useState("");
  const [modalidad, setModalidad] = useState("PRESENCIAL");
  const [enlace, setEnlace] = useState("");

  const isCoordinador = user?.roles.includes("COORDINADOR") || user?.roles.includes("ADMIN");

  const cargarDatos = async () => {
    try {
      const [resDoc, resJur, resProg] = await Promise.all([
        api.get(`/sustentacion/docentes/${tesisId}`),
        api.get(`/sustentacion/jurados/${tesisId}`),
        api.get(`/sustentacion/programacion/${tesisId}`)
      ]);
      setDocentes(resDoc.data);
      setJurados(resJur.data);
      setProgramacion(resProg.data);
    } catch (err) { console.error(err); } 
    finally { setLoading(false); }
  };

  useEffect(() => { cargarDatos(); }, [tesisId]);

  const handleAsignar = async () => {
    if (!presidente || !secretario || !vocal) return alert("Selecciona los 3 jurados");
    try {
      await api.post(`/sustentacion/jurados/${tesisId}`, [
        { docenteId: presidente, funcion: "PRESIDENTE" },
        { docenteId: secretario, funcion: "SECRETARIO" },
        { docenteId: vocal, funcion: "VOCAL" }
      ]);
      alert("Jurados asignados"); cargarDatos();
    } catch (err) { alert("Error"); }
  };

  const handleProgramar = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post(`/sustentacion/programar/${tesisId}`, { fechaHora, modalidad, enlace });
      alert("Sustentación programada"); cargarDatos();
    } catch (err) { alert("Error"); }
  };

  if (loading) return <div className="flex h-full items-center justify-center"><Loader2 className="w-10 h-10 animate-spin text-[#0B1D3A]" /></div>;

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-10">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-slate-500 hover:text-[#0B1D3A]">
        <ArrowLeft className="w-5 h-5" /> Volver al Expediente
      </button>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* BLOQUE 1: JURADOS */}
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
          <h2 className="text-lg font-bold text-[#0B1D3A] mb-4 flex items-center gap-2"><UserPlus className="w-5 h-5" /> Jurados</h2>
          <div className="space-y-2 mb-4">
            {jurados.map((j) => (
              <div key={j.integrante_id} className="flex justify-between items-center p-2 bg-slate-50 rounded-lg text-sm">
                <span>{j.nombre}</span>
                <span className="bg-[#0B1D3A] text-white text-[10px] px-2 py-1 rounded-full">{j.funcion}</span>
              </div>
            ))}
            {jurados.length === 0 && <p className="text-sm text-slate-500">Sin jurados asignados.</p>}
          </div>
          {isCoordinador && jurados.length === 0 && (
            <div className="space-y-2">
              <select value={presidente} onChange={(e) => setPresidente(e.target.value)} className="w-full border p-2 rounded-lg text-sm">
                <option value="">Presidente</option>
                {docentes.map(d => <option key={d.docente_id} value={d.docente_id}>{d.nombre}</option>)}
              </select>
              <select value={secretario} onChange={(e) => setSecretario(e.target.value)} className="w-full border p-2 rounded-lg text-sm">
                <option value="">Secretario</option>
                {docentes.map(d => <option key={d.docente_id} value={d.docente_id}>{d.nombre}</option>)}
              </select>
              <select value={vocal} onChange={(e) => setVocal(e.target.value)} className="w-full border p-2 rounded-lg text-sm">
                <option value="">Vocal</option>
                {docentes.map(d => <option key={d.docente_id} value={d.docente_id}>{d.nombre}</option>)}
              </select>
              <button onClick={handleAsignar} className="w-full bg-[#0B1D3A] text-white py-2 rounded-lg font-bold">Guardar Jurados</button>
            </div>
          )}
        </div>

        {/* BLOQUE 2: PROGRAMACIÓN */}
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
          <h2 className="text-lg font-bold text-[#0B1D3A] mb-4 flex items-center gap-2"><Calendar className="w-5 h-5" /> Programación</h2>
          {programacion.length > 0 ? (
            <div className="bg-green-50 p-4 rounded-xl border border-green-200">
              <p className="text-sm font-bold text-green-800 flex items-center gap-2"><CheckCircle className="w-4 h-4"/> Programada</p>
              <p className="text-sm mt-2">Fecha: {new Date(programacion[0].fecha_hora).toLocaleString()}</p>
              <p className="text-sm">Modalidad: {programacion[0].modalidad}</p>
            </div>
          ) : (
            <form onSubmit={handleProgramar} className="space-y-2">
              <input type="datetime-local" value={fechaHora} onChange={(e) => setFechaHora(e.target.value)} className="w-full border p-2 rounded-lg text-sm" required />
              <select value={modalidad} onChange={(e) => setModalidad(e.target.value)} className="w-full border p-2 rounded-lg text-sm">
                <option value="PRESENCIAL">Presencial</option>
                <option value="VIRTUAL">Virtual</option>
              </select>
              <button type="submit" className="w-full bg-[#D4AF37] text-[#0B1D3A] py-2 rounded-lg font-bold">Programar</button>
            </form>
          )}
        </div>
      </div>

      {/* BLOQUE 3: CALIFICACIONES Y ACTA */}
      {programacion.length > 0 && (
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
          <h2 className="text-lg font-bold text-[#0B1D3A] mb-4 flex items-center gap-2"><FileText className="w-5 h-5" /> Calificaciones y Acta</h2>
          <p className="text-sm text-slate-500">Los jurados asignados pueden ingresar sus notas desde aquí (Próximamente).</p>
        </div>
      )}
    </div>
  );
}