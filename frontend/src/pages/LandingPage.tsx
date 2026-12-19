import { useNavigate } from "react-router-dom";
import { 
  GraduationCap, ArrowRight, UserCircle, 
  ChevronDown, FileText, CheckCircle2, Award, Users, Moon
} from "lucide-react";
import { useState } from "react";
import AuthModal from "../components/AuthModal";
import LoginPage from "./LoginPage";
import RegistroAlumnoPage from "./RegistroAlumnoPage";
import RecuperarPasswordPage from "./RecuperarPasswordPage";

export default function LandingPage() {
  const navigate = useNavigate();
  const [showLogin, setShowLogin] = useState(false);
  const [showRegistro, setShowRegistro] = useState(false);
  const [showRecuperar, setShowRecuperar] = useState(false);
  return (
    <div className="min-h-screen bg-slate-50 font-sans">
      {/* NAVBAR */}
      <nav className="absolute top-0 w-full z-50 bg-[#0B1D3A]/90 backdrop-blur-md text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 border-r border-white/20 pr-4">
              <div className="bg-white p-1 rounded-full">
                <GraduationCap className="w-6 h-6 text-[#0B1D3A]" />
              </div>
              <div className="leading-tight hidden md:block">
                <p className="font-bold text-sm">UNAMBA</p>
                <p className="text-[10px] text-gray-300">Universidad Nacional</p>
              </div>
            </div>
            <div className="leading-tight">
              <p className="font-bold text-2xl tracking-tight">SIGTESIS</p>
              <p className="text-[10px] text-[#D4AF37] tracking-widest uppercase">Gestión de Tesis</p>
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-8 text-sm font-medium">
            <a href="#" className="text-[#D4AF37] border-b-2 border-[#D4AF37] pb-1">Inicio</a>
            <a href="#" className="hover:text-[#D4AF37] transition-colors">Nosotros</a>
            <a href="#" className="flex items-center gap-1 hover:text-[#D4AF37] transition-colors">Procesos <ChevronDown className="w-4 h-4" /></a>
            <a href="#" className="hover:text-[#D4AF37] transition-colors">Reglamentos</a>
            <a href="#" className="flex items-center gap-1 hover:text-[#D4AF37] transition-colors">Ayuda <ChevronDown className="w-4 h-4" /></a>
          </div>

          <div className="flex items-center gap-4">
            <button className="p-2 hover:bg-white/10 rounded-full transition-colors hidden sm:block">
              <Moon className="w-5 h-5" />
            </button>
            <button
            onClick={() => setShowLogin(true)}
            className="bg-[#D4AF37] hover:bg-yellow-500 text-[#0B1D3A] px-6 py-2.5 rounded-full font-bold text-sm flex items-center gap-2"
            >
            <UserCircle className="w-5 h-5" />
            Iniciar Sesión
            </button>
          </div>
        </div>
      </nav>

      {/* HERO SECTION */}
      <header className="relative h-[85vh] flex items-center">
        <div 
          className="absolute inset-0 bg-cover bg-center z-0" 
          style={{ backgroundImage: "url('https://images.unsplash.com/photo-1541339907198-e08756dedf3f?ixlib=rb-4.0.3&auto=format&fit=crop&w=1920&q=80')" }}
        ></div>
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B1D3A]/95 via-[#0B1D3A]/70 to-transparent z-10"></div>

        <div className="relative z-20 max-w-7xl mx-auto px-6 w-full text-white mt-16">
          <p className="tracking-[0.3em] text-[#D4AF37] font-semibold text-sm mb-4">UNAMBA • INVESTIGACIÓN • CONOCIMIENTO</p>
          <h1 className="text-6xl md:text-8xl font-black mb-2 tracking-tighter">SIGTESIS</h1>
          <h2 className="text-2xl md:text-4xl font-semibold mb-6">
            Sistema Integral de <span className="text-[#D4AF37]">Gestión de Tesis</span>
          </h2>
          <p className="text-lg md:text-xl text-gray-200 max-w-2xl mb-10 leading-relaxed">
            Gestiona, supervisa y realiza el seguimiento de los procesos de investigación y tesis en la Universidad Nacional Micaela Bastidas de Apurímac.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4">
            <button
            onClick={() => setShowLogin(true)}
            className="bg-[#D4AF37] hover:bg-yellow-500 text-[#0B1D3A] px-8 py-4 rounded-full font-bold text-lg flex items-center justify-center gap-2"
            >
            IR registrarme <ArrowRight className="w-5 h-5" />
            </button>
            
            <button className="border-2 border-white/50 hover:bg-white/10 px-8 py-4 rounded-full font-semibold text-lg flex items-center justify-center gap-2 transition-all">
              Conocer más
            </button>
          </div>
        </div>
      </header>

      {/* STATS BAR */}
      <div className="bg-[#0B1D3A] border-t border-white/10 relative z-20">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between text-white/70 text-sm gap-4">
          <div className="flex items-center gap-6">
            <span className="font-bold text-white text-lg tracking-widest">UNAMBA</span>
            <span className="hidden md:block">ESTUDIANTES</span>
            <span className="hidden md:flex items-center gap-2"><FileText className="w-4 h-4 text-[#D4AF37]"/> SEGUIMIENTO</span>
          </div>
          
          <div className="flex items-center gap-2 bg-[#152c4f] px-4 py-2 rounded-lg border border-white/5">
            <span className="text-[#D4AF37] text-2xl font-bold">+75</span>
            <span className="text-xs">Tesis Registradas</span>
          </div>

          <div className="hidden lg:flex items-center gap-6">
            <span>CONVENIOS</span>
            <span>REGLAMENTOS</span>
            <span className="flex items-center gap-2"><Award className="w-4 h-4 text-[#D4AF37]"/> REPOSITORIO</span>
          </div>
        </div>
      </div>

      {/* SECCIÓN DE NOTICIAS */}
      <main className="max-w-7xl mx-auto px-6 py-16">
        <div className="flex justify-between items-center mb-8">
          <h3 className="text-3xl font-bold text-[#0B1D3A]">Noticias y Comunicados</h3>
          <button className="border border-slate-300 text-slate-600 px-4 py-2 rounded-full text-sm font-semibold hover:bg-slate-100 transition-colors">
            VER TODAS <ArrowRight className="w-4 h-4 inline ml-1" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl overflow-hidden shadow-sm border border-slate-100 group">
            <div className="h-48 overflow-hidden">
              <img src="https://images.unsplash.com/photo-1523240795612-9a054b0db644?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80" alt="Estudiantes" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
            </div>
            <div className="p-6">
              <p className="text-xs text-[#D4AF37] font-bold mb-2">INVESTIGACIÓN</p>
              <h4 className="font-bold text-lg text-[#0B1D3A] leading-tight mb-2">Nuevas directivas para la presentación de proyectos de tesis 2026</h4>
              <p className="text-slate-500 text-sm line-clamp-2">Conoce los nuevos plazos y formatos aprobados por el consejo universitario para este semestre.</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl overflow-hidden shadow-sm border border-slate-100 group">
            <div className="h-48 overflow-hidden">
              <img src="https://images.unsplash.com/photo-1523050854058-8df90110c9f1?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80" alt="Graduada" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
            </div>
            <div className="p-6">
              <p className="text-xs text-blue-600 font-bold mb-2">SUSTENTACIONES</p>
              <h4 className="font-bold text-lg text-[#0B1D3A] leading-tight mb-2">Récord de sustentaciones exitosas en la Escuela de Ingeniería</h4>
              <p className="text-slate-500 text-sm line-clamp-2">Más de 20 tesistas lograron su título profesional durante la última semana de evaluaciones.</p>
            </div>
          </div>

          <div className="bg-[#0B1D3A] rounded-2xl p-6 text-white shadow-lg relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-[#D4AF37]/10 rounded-full blur-2xl"></div>
            <h4 className="font-bold text-lg mb-4">Proceso de Sustentación</h4>
            <div className="space-y-4">
              <div className="flex gap-3 items-start">
                <CheckCircle2 className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-sm">Requisitos</p>
                  <p className="text-xs text-gray-400">Verifica tus documentos en el sistema.</p>
                </div>
              </div>
              <div className="flex gap-3 items-start">
                <Users className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-sm">Designación de Jurado</p>
                  <p className="text-xs text-gray-400">Espera la resolución de tu escuela.</p>
                </div>
              </div>
              <div className="flex gap-3 items-start">
                <Award className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-sm">Sustentación Pública</p>
                  <p className="text-xs text-gray-400">Preséntate en la fecha programada.</p>
                </div>
              </div>
            </div>
            <button className="w-full mt-6 bg-white/10 hover:bg-white/20 border border-white/20 py-2 rounded-lg text-sm font-semibold transition-colors">
              Ver Reglamento Completo
            </button>
          </div>
        </div>
      </main>

    {/* Modal de Login sobre la Landing */}
        {/* Modal de Login sobre la Landing */}
    <AuthModal open={showLogin} onClose={() => setShowLogin(false)}>
      <LoginPage
        onClose={() => setShowLogin(false)}
        onOpenRegistro={() => { setShowLogin(false); setShowRegistro(true); }}
        onOpenRecuperar={() => { setShowLogin(false); setShowRecuperar(true); }}
      />
    </AuthModal>

    <AuthModal open={showRegistro} onClose={() => setShowRegistro(false)} maxWidth="max-w-3xl">
      <RegistroAlumnoPage onClose={() => setShowRegistro(false)} />
    </AuthModal>

    <AuthModal open={showRecuperar} onClose={() => setShowRecuperar(false)}>
      <RecuperarPasswordPage onClose={() => setShowRecuperar(false)} />
    </AuthModal>

    </div>
  );
}