import type { SupabaseClient } from "@supabase/supabase-js";

import { formatPower, formatTimePrecise } from "@/lib/actividades/format";
import { formatPaceValue } from "@/lib/format";

import type { Marca } from "./mejores-marcas";

/**
 * «TUS MEJORES DE ESTA SALIDA» (la ficha de la actividad, 23-dic-2026): las
 * mejores marcas de UNA actividad dichas en filas («5 s», «356 W»), y cuáles
 * de ellas son el RÉCORD del atleta.
 *
 * EL RÉCORD NO SE CALCULA AQUÍ. Sale de la copia guardada de los picos
 * (`athlete_picos`, una fila pequeña por atleta que mantiene Analítica:
 * `picos-persistidos.ts`). La ficha la LEE por su clave y nada más: no pide el
 * estado, no relanza el recálculo y no toca el histórico. Si la copia no
 * está, es de otra versión o falla la lectura, no hay récords y la sección
 * sale igual.
 *
 * Como la copia puede ser de antes de esta salida, una marca es récord si:
 *   · la copia dice que su mejor de siempre se hizo en ESTA actividad, o
 *   · la marca de hoy supera a la mejor guardada (la copia aún no la ha visto).
 * Y solo cuando la curva tiene de dónde comparar (`MINIMO_PARA_RECORD`
 * sesiones): con dos salidas todo sería «récord» y no diría nada.
 *
 * La curva de potencia guardada es la de CICLISMO y la de ritmo la de CARRERA
 * (`curva-de-potencia.ts`, `picos-de-carrera.ts`): fuera de su deporte no se
 * compara.
 */

export const MINIMO_PARA_RECORD = 5;

export interface RecordsGuardados {
  /** Duración (s) → el mejor de siempre en vatios y en qué actividad. */
  potencia: ReadonlyMap<number, { vatios: number; actividad: string | null }>;
  /** Distancia (m) → el mejor de siempre en segundos y en qué actividad. */
  ritmo: ReadonlyMap<number, { segundos: number; actividad: string | null }>;
}

const esObjeto = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const numero = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);
const texto = (x: unknown): string | null => (typeof x === "string" && x ? x : null);

/**
 * De `payload.porPeriodo.todo` (lo de siempre) a dos mapas. `null` si no
 * tiene la forma esperada. Una curva con pocas sesiones se da por vacía.
 */
export function recordsDeLoGuardado(todo: unknown): RecordsGuardados | null {
  if (!esObjeto(todo)) return null;
  const potencia = new Map<number, { vatios: number; actividad: string | null }>();
  const ritmo = new Map<number, { segundos: number; actividad: string | null }>();

  const curvaP = todo.potencia;
  if (esObjeto(curvaP) && Array.isArray(curvaP.puntos) && (numero(curvaP.conPotencia) ?? 0) >= MINIMO_PARA_RECORD) {
    for (const p of curvaP.puntos) {
      if (!esObjeto(p)) continue;
      const d = numero(p.duration_s);
      const w = numero(p.max_watts);
      if (d != null && w != null && w > 0) potencia.set(d, { vatios: w, actividad: texto(p.achieved_in_activity_id) });
    }
  }

  const curvaR = todo.ritmo;
  if (esObjeto(curvaR) && Array.isArray(curvaR.puntos) && (numero(curvaR.conRitmo) ?? 0) >= MINIMO_PARA_RECORD) {
    for (const p of curvaR.puntos) {
      if (!esObjeto(p)) continue;
      const d = numero(p.distancia_m);
      const s = numero(p.segundos);
      if (d != null && s != null && s > 0) ritmo.set(d, { segundos: s, actividad: texto(p.actividad_id) });
    }
  }

  if (potencia.size === 0 && ritmo.size === 0) return null;
  return { potencia, ritmo };
}

let avisado = false;

/**
 * La copia guardada de los picos del atleta, solo lo de siempre. UNA fila por
 * su clave primaria y, de su JSON, una rama. Nunca lanza: sin copia, `null`.
 */
export async function leerRecordsGuardados(supabase: unknown, athleteId: string): Promise<RecordsGuardados | null> {
  try {
    // La tabla no está en los tipos generados (como `actividad_clima`).
    const sb = supabase as SupabaseClient;
    const { data, error } = await sb.from("athlete_picos").select("todo:payload->porPeriodo->todo").eq("athlete_id", athleteId).maybeSingle();
    if (error) {
      if (!avisado) {
        console.warn("[ficha] athlete_picos:", error.message);
        avisado = true;
      }
      return null;
    }
    return recordsDeLoGuardado((data as { todo?: unknown } | null)?.todo);
  } catch {
    return null;
  }
}

export interface FilaDeMarca {
  clave: number;
  /** «5 s», «20 min», «10 km». */
  nombre: string;
  /** «356 W» o «19:42». */
  valor: string;
  /** El ritmo de una marca por distancia («3:56 /km»). */
  detalle: string | null;
  record: boolean;
}

export interface GrupoDeMarcas {
  id: "potencia" | "distancia";
  titulo: string;
  filas: FilaDeMarca[];
}

const NOMBRE_DE_DISTANCIA: Readonly<Record<number, string>> = { 400: "400 m", 1000: "1 km", 5000: "5 km", 10000: "10 km", 21097: "Media maratón", 42195: "Maratón" };
const NOMBRE_DE_DURACION: Readonly<Record<number, string>> = { 5: "5 s", 60: "1 min", 300: "5 min", 1200: "20 min", 3600: "60 min" };

/**
 * Las marcas de la actividad, en grupos de filas. `ids`: todos los nombres de
 * esta actividad (el fundido, el de intervals.icu y el de TrainingPeaks).
 */
export function marcasDeLaFicha(
  marcas: { distancia: readonly Marca[]; potencia: readonly Marca[] },
  { disciplina, ids, records }: { disciplina: string | null; ids: readonly (string | null | undefined)[]; records: RecordsGuardados | null },
): GrupoDeMarcas[] {
  const mia = new Set(ids.filter((x): x is string => !!x));
  const grupos: GrupoDeMarcas[] = [];

  if (marcas.potencia.length > 0) {
    const guardados = disciplina === "ciclismo" ? records?.potencia : undefined;
    grupos.push({
      id: "potencia",
      titulo: "Potencia",
      filas: marcas.potencia.map((m) => {
        const g = guardados?.get(m.clave);
        return {
          clave: m.clave,
          nombre: NOMBRE_DE_DURACION[m.clave] ?? `${m.clave} s`,
          valor: formatPower(m.valor),
          detalle: null,
          record: !!g && ((g.actividad != null && mia.has(g.actividad)) || m.valor > g.vatios),
        };
      }),
    });
  }

  if (marcas.distancia.length > 0) {
    const guardados = disciplina === "carrera" ? records?.ritmo : undefined;
    grupos.push({
      id: "distancia",
      titulo: "Por distancia",
      filas: marcas.distancia.map((m) => {
        const g = guardados?.get(m.clave);
        return {
          clave: m.clave,
          nombre: NOMBRE_DE_DISTANCIA[m.clave] ?? `${m.clave} m`,
          valor: formatTimePrecise(m.valor),
          detalle: `${formatPaceValue((m.valor * 1000) / m.clave)} /km`,
          record: !!g && ((g.actividad != null && mia.has(g.actividad)) || m.valor < g.segundos),
        };
      }),
    });
  }

  return grupos;
}
