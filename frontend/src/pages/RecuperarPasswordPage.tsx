import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { api } from "../lib/api";
import { ArrowLeft, Mail, KeyRound, Loader2 } from "lucide-react";
import InputPassword from "../components/InputPassword";

export default function RecuperarPasswordPage({ onClose }: { onClose?: () => void }) {
  const navigate = useNavigate();
  const [paso, setPaso] = useState<1 | 2>(1);
  const [identificador, setIdentificador] = useState("");
  const [codigo, setCodigo] = useState("");
  const [nuevaPassword, setNuevaPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [codigoEnviado, setCodigoEnviado] = useState("");

  const solicitarCodigo = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await api.post("/recuperacion/solicitar", { identificador });
      setCodigoEnviado(res.data.codigo);
      setPaso(2);
    } catch (err: any) {
      setError(err.response?.data?.message || "Error al solicitar código");
    } finally {
      setLoading(false);
    }
  };

  const cambiarPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await api.post("/recuperacion/cambiar", { identificador, codigo, nuevaPassword });
      alert("¡Contraseña actualizada! Ahora puedes iniciar sesión.");
      if (onClose) onClose();
      navigate("/login");
    } catch (err: any) {
      setError(err.response?.data?.message || "Error al cambiar contraseña");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8">
      <button
        onClick={() => onClose ? onClose() : navigate("/login")}
        className="flex items-center gap-2 text-slate-500 hover:text-[#0B1D3A] mb-6 text-sm font-medium"
      >
        <ArrowLeft className="w-4 h-4" /> Volver al login
      </button>

      <h1 className="text-2xl font-black text-[#0B1D3A] text-center mb-1">Recuperar Contraseña</h1>
      <p className="text-center text-slate-500 text-sm mb-6">
        {paso === 1 ? "Ingresa tu correo o celular" : "Ingresa el código que te enviamos"}
      </p>

      {error && (
        <div className="bg-red-50 text-red-600 p-3 rounded-lg mb-4 text-sm text-center">{error}</div>
      )}

      {paso === 1 ? (
        <form onSubmit={solicitarCodigo} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Correo o celular</label>
            <div className="relative">
              <Mail className="absolute left-3 top-3.5 w-5 h-5 text-slate-400" />
              <input
                type="text"
                required
                value={identificador}
                onChange={(e) => setIdentificador(e.target.value)}
                className="w-full pl-10 pr-3 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#D4AF37] outline-none"
                placeholder="usuario@unamba.edu.pe"
              />
            </div>
          </div>
          <button type="submit" disabled={loading} className="w-full bg-[#0B1D3A] hover:bg-[#152c4f] text-white py-3 rounded-lg font-bold">
            {loading ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : "Enviar código"}
          </button>
        </form>
      ) : (
        <form onSubmit={cambiarPassword} className="space-y-4">
          {codigoEnviado && (
            <div className="bg-blue-50 border border-blue-200 p-3 rounded-lg text-sm text-blue-700">
              <strong>Modo prueba:</strong> Tu código es <span className="font-mono font-bold">{codigoEnviado}</span>
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Código (6 dígitos)</label>
            <div className="relative">
              <KeyRound className="absolute left-3 top-3.5 w-5 h-5 text-slate-400" />
              <input
                type="text"
                required
                maxLength={6}
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                className="w-full pl-10 pr-3 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#D4AF37] outline-none font-mono"
                placeholder="000000"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Nueva contraseña</label>
            <InputPassword
              value={nuevaPassword}
              onChange={(e) => setNuevaPassword(e.target.value)}
              placeholder="Mínimo 8 caracteres"
            />
          </div>
          <button type="submit" disabled={loading} className="w-full bg-[#D4AF37] hover:bg-yellow-500 text-[#0B1D3A] py-3 rounded-lg font-bold">
            {loading ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : "Cambiar contraseña"}
          </button>
        </form>
      )}
    </div>
  );
}