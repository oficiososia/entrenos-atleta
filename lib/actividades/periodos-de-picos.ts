/**
 * LOS PERIODOS DE LAS CURVAS DE PICOS DEL ATLETA — qué días miran la curva de
 * potencia de bici y la de ritmo de carrera de /analitica. Tres, y no los ocho
 * del entrenador (`entrenos-online/lib/carga/periodo-picos.ts`), porque el
 * selector tiene que caber en un teléfono:
 *
 *   · «Histórico» (por defecto): todo lo que tiene, de todas las fuentes. Es
 *     la base que pidió el entrenador el 20-oct («mejor histórico, y luego si
 *     comparamos es otra cosa»).
 *   · «Temporada»: del corte de temporada (`temporadaDe`, el mismo corte que
 *     usa el entrenador) a hoy.
 *   · «90 días»: los últimos 90 días con hoy incluido.
 *
 * Los dos últimos se pintan ENCIMA del histórico: lo de ahora contra lo mejor.
 * Los nombres son los de la app del entrenador. Puro. Lo llaman
 * `cached-queries.ts` (`getPicosForAthlete`) y `components/analitica/picos-del-atleta.tsx`.
 */
import { temporadaDe } from "@/lib/importacion-tp/temporada";

export const PERIODOS_DE_PICOS = ["todo", "temporada", "90d"] as const;
export type PeriodoDePicos = (typeof PERIODOS_DE_PICOS)[number];

export interface RangoDePicos {
  periodo: PeriodoDePicos;
  /** `null` = sin límite. */
  desde: string | null;
  hasta: string;
}

function diasAntes(dia: string, n: number): string {
  const d = new Date(`${dia}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

/** Los días de un periodo, vistos desde `hoy` (`AAAA-MM-DD`). */
export function rangoDePicos(periodo: PeriodoDePicos, hoy: string): RangoDePicos {
  if (periodo === "temporada") return { periodo, desde: temporadaDe(hoy).inicio, hasta: hoy };
  if (periodo === "90d") return { periodo, desde: diasAntes(hoy, 89), hasta: hoy };
  return { periodo, desde: null, hasta: hoy };
}

/** El nombre corto (botón, lectura) y el largo (leyenda). */
export const NOMBRE_DE_PICOS: Readonly<Record<PeriodoDePicos, { corto: string; largo: string }>> = {
  todo: { corto: "Histórico", largo: "Mejor histórico" },
  temporada: { corto: "Temporada", largo: "Temporada actual" },
  "90d": { corto: "90 días", largo: "Últimos 90 días" },
};

/** El periodo de la URL (`?picos=`); lo que no se entienda, «Histórico». */
export function leerPeriodoDePicos(v: string | string[] | undefined): PeriodoDePicos {
  const x = Array.isArray(v) ? v[0] : v;
  return (PERIODOS_DE_PICOS as readonly string[]).includes(x ?? "") ? (x as PeriodoDePicos) : "todo";
}

const FECHA = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const fecha = (dia: string) => FECHA.format(new Date(`${dia}T00:00:00Z`)).replace(".", "");

/**
 * La leyenda con sus fechas reales: «Mejor histórico · 1 nov 2024 – 24 oct
 * 2026». En el histórico empieza en la primera sesión con dato (`primera`);
 * sin ninguna, solo el nombre.
 */
export function leyendaDePicos(r: RangoDePicos, primera: string | null): string {
  const desde = r.desde ?? primera;
  const nombre = NOMBRE_DE_PICOS[r.periodo].largo;
  return desde && desde <= r.hasta ? `${nombre} · ${fecha(desde)} – ${fecha(r.hasta)}` : nombre;
}
