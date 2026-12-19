import { useEffect, useRef, useState, useCallback } from "react";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { api } from "../lib/api";
import {
  Home, FolderGit2, TrendingUp, BookOpen, Calendar, MessageSquare,
  User, LogOut, Bell, Search, ChevronDown, UserPlus, ShieldCheck,
  PanelLeftClose, PanelLeftOpen, Menu, X, Settings, FileText,
  Users as UsersIcon, Command, AlertTriangle, Loader2
} from "lucide-react";
import { NavItem, NavSection } from "./ui/NavItem";
import { useSidebar } from "../lib/useSidebar";
import { useNotificaciones } from "../lib/useNotificaciones";


//  HELPERS DE SEGURIDAD (evitan React error #31)
const safeNum = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const safeArr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

const safeStr = (v: unknown): string =>
  typeof v === "string" ? v : v == null ? "" : String(v);

// ═══════════════════════════════════════════════════════════════
//  COMPONENTE PRINCIPAL
// ═══════════════════════════════════════════════════════════════
export default function SidebarLayout() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const location = useLocation();
  const { collapsed, toggle, mobileOpen, setMobileOpen } = useSidebar();
  const { noLeidas: rawNoLeidas, items: rawItems, refresh } = useNotificaciones();

  // 🔒 Normalización defensiva — SIEMPRE primitivos
  const noLeidas = safeNum(rawNoLeidas);
  const items = safeArr<{
    id: number; titulo?: string; mensaje?: string;
    creada_en?: string; leida?: boolean;
  }>(rawItems);

  const [openPerfil, setOpenPerfil] = useState(false);
  const [openNotif, setOpenNotif] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [marcandoId, setMarcandoId] = useState<number | null>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const perfilRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // ─── Roles con guardas seguras ───────────────────────
  const roles = safeArr<string>(user?.roles);
  const isSuperAdmin = roles.includes("SUPERADMIN") || roles.includes("ADMIN");
  const isCoordinador = roles.includes("COORDINADOR") && !isSuperAdmin;
  const isAsesor = roles.includes("ASESOR") && !isSuperAdmin && !isCoordinador;
  const isAlumno = roles.includes("ESTUDIANTE") && !isSuperAdmin && !isCoordinador && !isAsesor;

  const rolLabel = isSuperAdmin ? "Administrador del Sistema"
    : isCoordinador ? "Coordinador de Escuela"
    : isAsesor ? "Asesor de Tesis"
    : isAlumno ? "Estudiante UNAMBA" : "Usuario";

  const rolColor = isSuperAdmin ? "bg-purple-500" : isCoordinador ? "bg-[#D4AF37]"
    : isAsesor ? "bg-blue-500" : "bg-emerald-500";

  // ─── Cerrar dropdowns al click fuera ────────────────
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setOpenNotif(false);
      if (perfilRef.current && !perfilRef.current.contains(e.target as Node)) setOpenPerfil(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  // ─── Atajos de teclado ──────────────────────────────
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === "Escape") {
        setOpenPerfil(false);
        setOpenNotif(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setMobileOpen]);

  // Cerrar menú móvil al navegar
  useEffect(() => { setMobileOpen(false); }, [location.pathname, setMobileOpen]);

  // ─── Acciones ───────────────────────────────────────
  const handleLogout = () => { logout(); nav("/"); };

  const marcarLeida = useCallback(async (id: number) => {
    setMarcandoId(id);
    try {
      await api.post(`/notificaciones/${id}/leer`);
      refresh();
    } catch (err) {
      console.warn("No se pudo marcar leída:", err);
    } finally {
      setMarcandoId(null);
    }
  }, [refresh]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    // Redirige a la vista de búsqueda con el término
    nav(`/recursos?q=${encodeURIComponent(searchQuery.trim())}`);
    setSearchQuery("");
    searchRef.current?.blur();
  };

  if (!user) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <Loader2 className="w-12 h-12 animate-spin text-[#0B1D3A]" />
      </div>
    );
  }

  const initials = `${(safeStr(user.nombres)[0] ?? "")}${(safeStr(user.apellidos)[0] ?? "")}`.toUpperCase() || "U";

  // ─── Sidebar (compartido desktop + móvil) ──────────
  const sidebar = (
    <aside
      className={[
        "bg-[#0B1D3A] text-white flex flex-col relative z-20 shrink-0",
        "transition-all duration-300 ease-in-out",
        collapsed ? "w-20" : "w-64",
        "lg:static fixed inset-y-0 left-0",
        mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
      ].join(" ")}
    >
      {/* Logo */}
      <div className={`h-20 flex items-center border-b border-white/10 z-10 ${collapsed ? "justify-center px-2" : "px-6"}`}>
        <div className="h-11 w-11 shrink-0 rounded-full bg-white p-1 flex items-center justify-center overflow-hidden">
          <img
            src="/logo-unamba.png"
            alt="UNAMBA"
            className="h-full w-full object-contain"
            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
          />
        </div>
        {!collapsed && (
          <div className="ml-3 leading-tight overflow-hidden">
            <p className="font-bold text-sm tracking-wide whitespace-nowrap">UNAMBA</p>
            <p className="text-[10px] text-gray-400 whitespace-nowrap">Micaela Bastidas</p>
          </div>
        )}
      </div>

      {/* Menú */}
      <nav className="flex-1 py-4 px-3 space-y-1 z-10 overflow-y-auto overflow-x-hidden custom-scrollbar">
        {isAlumno && (
          <>
            <NavSection title="Mi Tesis" collapsed={collapsed} />
            <NavItem to="/dashboard" icon={Home} label="Inicio" collapsed={collapsed} end />
            <NavItem to="/tesis" icon={FolderGit2} label="Mi Proyecto" collapsed={collapsed} />
            <NavItem to="/avance" icon={TrendingUp} label="Avance" collapsed={collapsed} />
          </>
        )}

        {isCoordinador && (
          <>
            <NavSection title="Gestión" collapsed={collapsed} />
            <NavItem to="/coordinador" icon={ShieldCheck} label="Panel Coordinador" collapsed={collapsed} />
            <NavItem to="/coordinador/sustentaciones" icon={Calendar} label="Sustentaciones" collapsed={collapsed} />
          </>
        )}

        {isAsesor && (
          <>
            <NavSection title="Mis Asignaciones" collapsed={collapsed} />
            <NavItem to="/asesor" icon={FileText} label="Tesis Asesoradas" collapsed={collapsed} />
            <NavItem to="/asesor/revisiones" icon={TrendingUp} label="Revisiones" collapsed={collapsed} />
          </>
        )}

        {isSuperAdmin && (
          <>
            <NavSection title="Administración" collapsed={collapsed} />
            <NavItem to="/admin" icon={ShieldCheck} label="Panel General" collapsed={collapsed} />
            <NavItem to="/admin/usuarios" icon={UsersIcon} label="Usuarios" collapsed={collapsed} />
            <NavItem to="/personal/crear" icon={UserPlus} label="Crear Personal" collapsed={collapsed} />
            <NavItem to="/admin/auditoria" icon={AlertTriangle} label="Auditoría" collapsed={collapsed} />
          </>
        )}

        <NavSection title="General" collapsed={collapsed} />
        <NavItem to="/recursos" icon={BookOpen} label="Recursos" collapsed={collapsed} />
        <NavItem to="/calendario" icon={Calendar} label="Calendario" collapsed={collapsed} />
        <NavItem
          to="/mensajes"
          icon={MessageSquare}
          label="Mensajes"
          badge={noLeidas > 0 ? noLeidas : undefined}
          collapsed={collapsed}
        />
        <NavItem to="/perfil" icon={User} label="Perfil" collapsed={collapsed} />
      </nav>

      {/* Fondo decorativo (solo expandido) */}
      {!collapsed && (
        <div className="absolute bottom-24 left-0 w-full h-40 opacity-25 z-0 pointer-events-none">
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B1D3A] via-[#0B1D3A]/40 to-transparent" />
        </div>
      )}

      {/* Footer */}
      <div className="p-4 z-10 space-y-2">
        {!collapsed && (
          <p className="text-[#D4AF37] italic font-serif text-sm text-center mb-2">
            Construyendo<br />tu futuro profesional
          </p>
        )}
        <button
          onClick={() => setConfirmLogout(true)}
          className={`w-full flex items-center gap-2 rounded-xl border border-white/20 hover:bg-red-500/20 hover:border-red-400/40 hover:text-red-300 transition-all ${collapsed ? "justify-center px-3 py-3" : "justify-center px-4 py-3"}`}
          title="Cerrar sesión"
        >
          <LogOut className="w-5 h-5" />
          {!collapsed && <span className="text-sm font-medium">Cerrar Sesión</span>}
        </button>
        <button
          onClick={toggle}
          className="hidden lg:flex w-full items-center justify-center gap-2 py-2 rounded-xl text-gray-400 hover:bg-white/5 hover:text-white transition-all text-xs"
          aria-label={collapsed ? "Expandir menú" : "Colapsar menú"}
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          {!collapsed && <span>Colapsar</span>}
        </button>
      </div>
    </aside>
  );

  return (
    <div className="flex h-screen bg-[#F8FAFC] font-sans overflow-hidden">
      {/* Skip link para accesibilidad */}
      <a href="#main-content"
         className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 bg-[#0B1D3A] text-white px-4 py-2 rounded-lg text-sm">
        Saltar al contenido principal
      </a>

      {/* Overlay móvil */}
      {mobileOpen && (
        <div className="fixed inset-0 bg-black/50 z-10 lg:hidden" onClick={() => setMobileOpen(false)} />
      )}

      {sidebar}

      {/* Contenido */}
      <main id="main-content" className="flex-1 flex flex-col h-full overflow-hidden min-w-0">
        {/* Topbar */}
        <header className="h-20 bg-white border-b border-slate-100 flex items-center justify-between px-4 md:px-8 shrink-0 gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg hover:bg-slate-100 text-slate-600"
              aria-label="Abrir menú"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-lg md:text-2xl font-bold text-[#0B1D3A] flex items-center gap-2 truncate">
                Hola, {safeStr(user.nombres) || "Usuario"} 👋
              </h2>
              <div className="flex items-center gap-2">
                <span className={`inline-block w-1.5 h-1.5 rounded-full ${rolColor}`} />
                <p className="text-xs md:text-sm text-slate-500 truncate">{rolLabel}</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 md:gap-4">
            {/* Búsqueda con atajo */}
            <form onSubmit={handleSearch}
                  className={`relative hidden md:block transition-all ${searchFocused ? "w-80" : "w-64"}`}>
              <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                ref={searchRef}
                type="text"
                placeholder="Buscar..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                className="w-full pl-11 pr-16 py-2.5 bg-slate-100 border border-transparent rounded-full text-sm focus:bg-white focus:border-[#0B1D3A]/20 focus:ring-2 focus:ring-[#D4AF37]/30 outline-none transition-all"
              />
              <kbd className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 bg-white border border-slate-200 rounded px-1.5 py-0.5 flex items-center gap-0.5 pointer-events-none">
                <Command className="w-2.5 h-2.5" />K
              </kbd>
            </form>

            {/* Notificaciones */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => { setOpenNotif(v => !v); refresh(); }}
                className="relative p-2 text-slate-500 hover:bg-slate-100 rounded-full transition-colors"
                aria-label={`Notificaciones (${noLeidas} sin leer)`}
                aria-expanded={openNotif}
              >
                <Bell className="w-6 h-6" />
                {noLeidas > 0 && (
                  <span className="absolute top-0.5 right-0.5 bg-red-500 text-white text-[10px] font-bold min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full border-2 border-white">
                    {noLeidas > 9 ? "9+" : String(noLeidas)}
                  </span>
                )}
              </button>

              {openNotif && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-2xl border border-slate-100 z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
                  <div className="px-4 py-3 border-b border-slate-100 flex justify-between items-center">
                    <h3 className="font-bold text-[#0B1D3A] text-sm">Notificaciones</h3>
                    <span className="text-[10px] bg-slate-100 px-2 py-0.5 rounded-full text-slate-600">
                      {noLeidas} nuevas
                    </span>
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {items.length === 0 ? (
                      <p className="text-center text-sm text-slate-400 py-8">Sin notificaciones</p>
                    ) : items.map((n, i) => (
                      <div
                        key={n.id ?? i}
                        onClick={() => n.id && marcarLeida(n.id)}
                        className={`px-4 py-3 border-b border-slate-50 hover:bg-slate-50 cursor-pointer transition-colors ${
                          !n.leida ? "bg-blue-50/40" : ""
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold text-[#0B1D3A]">
                            {safeStr(n.titulo) || "Notificación"}
                          </p>
                          {marcandoId === n.id && (
                            <Loader2 className="w-3 h-3 animate-spin text-slate-400 shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 line-clamp-2">
                          {safeStr(n.mensaje)}
                        </p>
                        {n.creada_en && (
                          <p className="text-[9px] text-slate-400 mt-1">{safeStr(n.creada_en)}</p>
                        )}
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={() => { setOpenNotif(false); nav("/mensajes"); }}
                    className="w-full py-2.5 text-xs font-semibold text-blue-600 hover:bg-blue-50 transition-colors"
                  >
                    Ver todas las notificaciones
                  </button>
                </div>
              )}
            </div>

            {/* Perfil con dropdown */}
            <div className="relative" ref={perfilRef}>
              <button
                onClick={() => setOpenPerfil(v => !v)}
                className="flex items-center gap-2 border-l border-slate-200 pl-2 md:pl-4 pr-1 py-1 rounded-full hover:bg-slate-50 transition-colors"
                aria-expanded={openPerfil}
                aria-haspopup="menu"
              >
                <div className="w-9 h-9 md:w-10 md:h-10 rounded-full bg-gradient-to-br from-[#0B1D3A] to-[#1a3a5c] text-white flex items-center justify-center text-sm font-bold border-2 border-[#D4AF37]">
                  {initials}
                </div>
                <ChevronDown className={`hidden md:block w-4 h-4 text-slate-500 transition-transform ${openPerfil ? "rotate-180" : ""}`} />
              </button>

              {openPerfil && (
                <div role="menu" className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-2xl border border-slate-100 py-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="px-4 py-3 border-b border-slate-100">
                    <p className="font-bold text-[#0B1D3A] text-sm truncate">
                      {safeStr(user.nombres)} {safeStr(user.apellidos)}
                    </p>
                    <p className="text-xs text-slate-500 truncate">{safeStr(user.email)}</p>
                    <span className={`inline-block mt-1.5 text-[10px] font-bold text-white px-2 py-0.5 rounded-full ${rolColor}`}>
                      {rolLabel}
                    </span>
                  </div>
                  <button role="menuitem" onClick={() => { nav("/perfil"); setOpenPerfil(false); }}
                          className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50">
                    <User className="w-4 h-4 text-slate-400" /> Mi Perfil
                  </button>
                  <button role="menuitem" onClick={() => { nav("/configuracion"); setOpenPerfil(false); }}
                          className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50">
                    <Settings className="w-4 h-4 text-slate-400" /> Configuración
                  </button>
                  <div className="my-1 border-t border-slate-100" />
                  <button role="menuitem" onClick={() => { setOpenPerfil(false); setConfirmLogout(true); }}
                          className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50">
                    <LogOut className="w-4 h-4" /> Cerrar Sesión
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Página */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8">
          <Outlet />
        </div>
      </main>

      {/* Modal confirmación logout */}
      {confirmLogout && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
             onClick={() => setConfirmLogout(false)}>
          <div onClick={e => e.stopPropagation()}
               className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl">
            <div className="w-14 h-14 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <LogOut className="w-7 h-7 text-red-600" />
            </div>
            <h3 className="text-lg font-bold text-[#0B1D3A] text-center mb-2">¿Cerrar sesión?</h3>
            <p className="text-sm text-slate-500 text-center mb-6">
              Deberás autenticarte nuevamente para continuar gestionando tu información.
            </p>
            <div className="flex gap-3">
              <button onClick={() => setConfirmLogout(false)}
                      className="flex-1 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50">
                Cancelar
              </button>
              <button onClick={handleLogout}
                      className="flex-1 py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700">
                Sí, cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}