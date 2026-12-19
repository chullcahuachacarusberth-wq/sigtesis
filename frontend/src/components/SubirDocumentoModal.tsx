import { useState } from "react";
import { api } from "../lib/api";
import { UploadCloud, X, Loader2 } from "lucide-react";

interface Props {
  tesisId: number;
  onClose: () => void;
  onSuccess: () => void;
}

export default function SubirDocumentoModal({ tesisId, onClose, onSuccess }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleUpload = async () => {
    if (!file) return setError("Selecciona un archivo PDF.");
    setLoading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      await api.post(`/documentos/tesis/${tesisId}/plan`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      onSuccess();
    } catch (err: any) {
      setError(err.response?.data?.message || "Error al subir el archivo");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-bold text-lg text-[#0B1D3A]">Subir Plan de Tesis</h3>
          <button onClick={onClose} className="p-1 hover:bg-slate-100 rounded-lg"><X className="w-5 h-5" /></button>
        </div>
        
        {error && <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm mb-4">{error}</div>}

        <div className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center hover:bg-slate-50 transition-colors cursor-pointer relative">
          <input type="file" accept=".pdf" onChange={(e) => setFile(e.target.files?.[0] || null)} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
          <UploadCloud className="w-10 h-10 text-slate-400 mx-auto mb-2" />
          <p className="text-sm text-slate-600 font-medium">{file ? file.name : "Haz clic para seleccionar tu PDF"}</p>
          <p className="text-xs text-slate-400 mt-1">Solo archivos PDF (Máx. 10MB)</p>
        </div>

        <button 
          onClick={handleUpload} 
          disabled={loading || !file}
          className="w-full mt-6 bg-[#0B1D3A] text-white py-3 rounded-xl font-bold flex justify-center items-center gap-2 disabled:opacity-50 hover:bg-[#152c4f] transition-colors"
        >
          {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Subir Documento"}
        </button>
      </div>
    </div>
  );
}