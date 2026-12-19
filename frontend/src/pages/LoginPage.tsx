import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Mail, Loader2 } from "lucide-react";
import { authService } from "../services/authService";
import { useAuth } from "../lib/auth";
import InputPassword from "../components/InputPassword";

interface LoginPageProps {
  onClose?: () => void;
  onOpenRegistro?: () => void;
  onOpenRecuperar?: () => void;
}

export default function LoginPage({ onClose, onOpenRegistro, onOpenRecuperar }: LoginPageProps) {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await authService.login(email, password);
      const user = useAuth.getState().user;

      if (user?.roles.includes("SUPERADMIN") || user?.roles.includes("ADMIN")) {
        navigate("/admin");
      } else if (user?.roles.includes("COORDINADOR")) {
        navigate("/coordinador");
      } else if (user?.roles.includes("ASESOR")) {
        navigate("/asesor");
      } else {
        navigate("/dashboard");
      }
    } catch (err: any) {
      setError(err.message || "Error al conectar con el servidor");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8">
      <div className="text-center mb-6">
        <h1 className="text-3xl font-black text-[#0B1D3A]">SIGTESIS</h1>
        <p className="text-[#D4AF37] font-semibold text-sm tracking-widest uppercase mt-1">
          Gestión de Tesis
        </p>
      </div>

      {error && (
        <div className="bg-red-50 text-red-500 p-3 rounded-lg mb-4 text-sm text-center">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Correo</label>
          <div className="relative">
            <Mail className="absolute left-3 top-3.5 w-5 h-5 text-slate-400" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full pl-10 pr-3 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#D4AF37] outline-none"
              placeholder="admin@unamba.edu.pe"
              required
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Contraseña</label>
          <InputPassword
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            required
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-[#0B1D3A] hover:bg-[#152c4f] text-white py-3 rounded-lg font-bold transition-all shadow-lg flex justify-center items-center gap-2 disabled:opacity-50"
        >
          {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Iniciar Sesión"}
        </button>
      </form>

      <div className="text-center mt-4 space-y-2">
        <div>
          <button
            type="button"
            onClick={() => { onClose?.(); onOpenRegistro?.(); }}
            className="text-sm text-[#0B1D3A] hover:underline font-semibold"
          >
            ¿No tienes cuenta? Regístrate aquí
          </button>
        </div>
        <div>
          <button
            type="button"
            onClick={() => { onClose?.(); onOpenRecuperar?.(); }}
            className="text-sm text-slate-500 hover:underline"
          >
            ¿Olvidaste tu contraseña?
          </button>
        </div>
      </div>
    </div>
  );
}