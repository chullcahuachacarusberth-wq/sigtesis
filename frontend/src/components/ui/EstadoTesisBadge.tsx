const MAP: Record<string, { bg: string; text: string; dot: string }> = {
  BORRADOR: { bg: "bg-slate-100", text: "text-slate-700", dot: "bg-slate-400" },
  PRESENTADO: { bg: "bg-blue-100", text: "text-blue-700", dot: "bg-blue-500" },
  EN_EVALUACION: { bg: "bg-amber-100", text: "text-amber-700", dot: "bg-amber-500" },
  PLAN_APROBADO: { bg: "bg-emerald-100", text: "text-emerald-700", dot: "bg-emerald-500" },
  EN_EJECUCION: { bg: "bg-indigo-100", text: "text-indigo-700", dot: "bg-indigo-500" },
  INFORME_APROBADO: { bg: "bg-teal-100", text: "text-teal-700", dot: "bg-teal-500" },
  SUSTENTADO_APROBADO: { bg: "bg-green-100", text: "text-green-700", dot: "bg-green-500" },
  OBSERVADO: { bg: "bg-orange-100", text: "text-orange-700", dot: "bg-orange-500" },
};

export function EstadoTesisBadge({ estado }: { estado: string }) {
  const cls = MAP[estado] ?? { bg: "bg-slate-100", text: "text-slate-600", dot: "bg-slate-400" };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold ${cls.bg} ${cls.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cls.dot} animate-pulse`} />
      {estado.replace(/_/g, " ")}
    </span>
  );
}