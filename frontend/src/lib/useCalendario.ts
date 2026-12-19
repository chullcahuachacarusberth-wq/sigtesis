import { useMemo } from "react";

export function useCalendario() {
  const hoy = new Date();
  const mes = hoy.getMonth();
  const anio = hoy.getFullYear();

  const dias = useMemo(() => {
    const primerDia = new Date(anio, mes, 1).getDay();
    const diasEnMes = new Date(anio, mes + 1, 0).getDate();
    const offset = primerDia === 0 ? 6 : primerDia - 1; // Lunes = 0

    const celdas: (number | null)[] = Array(offset).fill(null);
    for (let i = 1; i <= diasEnMes; i++) celdas.push(i);
    return celdas;
  }, [mes, anio]);

  const nombreMes = hoy.toLocaleDateString("es-PE", { month: "long", year: "numeric" });
  const diasSemana = ["L", "M", "M", "J", "V", "S", "D"];

  return { dias, nombreMes, diasSemana, hoy };
}