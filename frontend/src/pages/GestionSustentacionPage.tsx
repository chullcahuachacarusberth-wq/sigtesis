import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { ArrowLeft, UserPlus, Calendar, CheckCircle, Save, Loader2 } from "lucide-react";

export default function GestionSustentacionPage() {
  const { tesisId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const [docentes, setDocentes] = useState<any[]>([]);
  const [jurados, setJurados] = useState<any[]>([]);
  const [programacion, setProgramacion] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Estados para Jurados
  const [presidente, setPresidente] = useState("");
  const [secretario, setSecretario] = useState("");
  const [vocal, setVocal] = useState("");

  // Estados para Programación
  const [fechaHora, setFechaHora] = useState("");
  const [modalidad, setModalidad] = useState("PRESENCIAL");
  const [enlace, setEnlace] = useState("");

  const isCoordinador = user?.roles.includes("COORDINADOR") || user?.roles.includes("ADMIN");

  const cargarDatos = async () => {
    try {
      const [resDocentes, resJurados, resProg] = await Promise.all([
        api.get(`/sustentacion/docentes-disponibles/${tesisId}`),
        api.get(`/sustentacion/jurados/${tesisId}`),
        api.get(`/sustentacion/programacion/${tesisId}`)
      ]);
      setDocentes(resDocentes.data);
      setJurados(resJurados.data);
      setProgramacion(resProg.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { cargarDatos(); }, [tesisId]);

  const handleAsignarJurados = async () => {
    if (!presidente || !secretario || !vocal) return alert("Selecciona a los 3 jurados");
    try {
      await api.post(`/sustentacion/jurados/${tesisId}`, [
        { docenteId: presidente, funcion: "PRESIDENTE" },
        { docenteId: secretario, funcion: "SECRETARIO" },
        { docenteId: vocal, funcion: "VOCAL" }
      ]);
      alert("Jurados asignados correctamente");
      cargarDatos();
    } catch (err) { alert("Error al asignar jurados"); }
  };

  const handleProgramar = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post(`/sustentacion/programar/${tesisId}`, { fechaHora, modalidad, enlace });
      alert("Sustentación programada");
      cargarDatos();
    } catch (err) { alert("Error al programar"); }
  };

  if (loading) return <div className="flex h-full items-center justify-center"><Loader2 className="w-10 h-10 animate-spin text-[#0B1D3A]" /></div>;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-slate-500 hover:text-[#0B1D3A]">
        <ArrowLeft className="w-5 h-5" /> Volver
      </button>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* PANEL DE JURADOS */}
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
          <h2 className="text-lg font-bold text-[#0B1D3A] mb-4 flex items-center gap-2">
            <UserPlus className="w-5 h-5" /> Asignación de Jurados
          </h2>

          {/* Lista actual de jurados */}
          <div className="space-y-2 mb-6">
            {jurados.map((j) => (
              <div key={j.integrante_id} className="flex justify-between items-center p-3 bg-slate-50 rounded-lg text-sm">
                <span className="font-semibold text-slate-800">{j.nombre}</span>
                <span className="bg-[#0B1D3A] text-white text-[10px] px-2 py-1 rounded-full uppercase">{j.funcion}</span>
              </div>
            ))}
            {jurados.length === 0 && <p className="text-sm text-slate-500">No hay jurados asignados.</p>}
          </div>

          {/* Formulario para asignar */}
          {isCoordinador && jurados.length === 0 && (
            <div className="space-y-3">
              <select value={presidente} onChange={(e) => setPresidente(e.target.value)} className="w-full border p-2 rounded-lg text-sm">
                <option value="">Seleccionar Presidente</option>
                {docentes.map(d => <option key={d.docente_id} value={d.docente_id}>{d.nombre}</option>)}
              </select>
              <select value={secretario} onChange={(e) => setSecretario(e.target.value)} className="w-full border p-2 rounded-lg text-sm">
                <option value="">Seleccionar Secretario</option>
                {docentes.map(d => <option key={d.docente_id} value={d.docente_id}>{d.nombre}</option>)}
              </select>
              <select value={vocal} onChange={(e) => setVocal(e.target.value)} className="w-full border p-2 rounded-lg text-sm">
                <option value="">Seleccionar Vocal</option>
                {docentes.map(d => <option key={d.docente_id} value={d.docente_id}>{d.nombre}</option>)}
              </select>
              <button onClick={handleAsignarJurados} className="w-full bg-[#0B1D3A] text-white py-2 rounded-lg font-bold text-sm">
                Guardar Jurados
              </button>
            </div>
          )}
        </div>

        {/* PANEL DE PROGRAMACIÓN */}
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
          <h2 className="text-lg font-bold text-[#0B1D3A] mb-4 flex items-center gap-2">
            <Calendar className="w-5 h-5" /> Programación de Sustentación
          </h2>

          {/* Programación actual */}
          {programacion.length > 0 ? (
            <div className="bg-green-50 p-4 rounded-xl border border-green-200">
              <p className="text-sm font-bold text-green-800 flex items-center gap-2"><CheckCircle className="w-4 h-4"/> Sustentación Programada</p>
              <p className="text-sm text-slate-700 mt-2">Fecha: {new Date(programacion[0].fecha_hora).toLocaleString()}</p>
              <p className="text-sm text-slate-700">Modalidad: {programacion[0].modalidad}</p>
              {programacion[0].enlace && <a href={programacion[0].enlace} target="_blank" rel="noreferrer" className="text-sm text-blue-600 underline">Ver enlace</a>}
            </div>
          ) : (
            <form onSubmit={handleProgramar} className="space-y-3">
              <input type="datetime-local" value={fechaHora} onChange={(e) => setFechaHora(e.target.value)} className="w-full border p-2 rounded-lg text-sm" required />
              <select value={modalidad} onChange={(e) => setModalidad(e.target.value)} className="w-full border p-2 rounded-lg text-sm">
                <option value="PRESENCIAL">Presencial</option>
                <option value="VIRTUAL">Virtual</option>
                <option value="MIXTA">Mixta</option>
              </select>
              {modalidad !== "PRESENCIAL" && (
                <input type="text" placeholder="Enlace de la reunión (Zoom, Meet)" value={enlace} onChange={(e) => setEnlace(e.target.value)} className="w-full border p-2 rounded-lg text-sm" />
              )}
              <button type="submit" className="w-full bg-[#D4AF37] text-[#0B1D3A] py-2 rounded-lg font-bold text-sm">
                Programar Sustentación
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}