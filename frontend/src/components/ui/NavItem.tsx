import { NavLink } from "react-router-dom";
import type { LucideIcon } from "lucide-react";

interface NavItemProps {
  to: string;
  icon: LucideIcon;
  label: string;
  badge?: number;
  collapsed?: boolean;
  end?: boolean;
}

export function NavItem({ to, icon: Icon, label, badge, collapsed, end }: NavItemProps) {
  // 🔒 Normalizar badge a número primitivo
  const badgeNum = typeof badge === "number" && Number.isFinite(badge) ? badge : 0;

  return (
    <NavLink
      to={to}
      end={end}
      title={collapsed ? label : undefined}
      className={({ isActive }) =>
        [
          "group relative flex items-center gap-3 rounded-xl transition-all duration-200",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]",
          collapsed ? "justify-center px-3 py-3" : "px-4 py-3",
          isActive
            ? "bg-[#D4AF37] text-[#0B1D3A] font-bold shadow-lg"
            : "text-gray-300 hover:bg-white/10 hover:text-white",
        ].join(" ")
      }
    >
      <Icon className="w-5 h-5 shrink-0" />
      {!collapsed && <span className="text-sm truncate">{label}</span>}
      {!collapsed && badgeNum > 0 && (
        <span className="ml-auto bg-red-500 text-white text-[10px] font-bold min-w-[20px] h-5 px-1.5 flex items-center justify-center rounded-full border-2 border-[#0B1D3A]">
          {badgeNum > 99 ? "99+" : String(badgeNum)}
        </span>
      )}
      {collapsed && badgeNum > 0 && (
        <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full animate-pulse" />
      )}
    </NavLink>
  );
}

export function NavSection({ title, collapsed }: { title: string; collapsed?: boolean }) {
  if (collapsed) return <div className="my-3 border-t border-white/10" />;
  return (
    <p className="px-4 pt-4 pb-1 text-[10px] font-bold uppercase tracking-widest text-gray-500">
      {title}
    </p>
  );
}