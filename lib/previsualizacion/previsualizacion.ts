/**
 * previsualizacion.ts — Lo que la PREVISUALIZACIÓN de una sesión cuenta según
 * su disciplina. PURO: lo prueba `previsualizacion.test.ts` y lo pinta
 * `components/previsualizacion/`.
 *
 * Todo sale de lo que ya llega al atleta (`AthleteAssignment`): la estructura
 * (`workouts.structure`), sus bloques leídos y los ejercicios de fuerza. No se
 * inventan vatios ni ritmos: en la estructura hay ZONA y, a veces, un % del
 * umbral (`target.pct_low/high` con su `metric`). Eso es lo que se enseña.
 *
 *  · natación: piscina, metros totales, largos y metros por zona;
 *  · bici: perfil por zonas, minutos por zona y su % de potencia;
 *  · carrera: perfil por zonas, minutos por zona y su % de ritmo;
 *  · fuerza: ejercicios con series × reps y carga;
 *  · transición: no hay disciplina «transición» en la base (solo natación,
 *    ciclismo, carrera y gimnasio). Un encadenado es una bici SEGUIDA de una
 *    carrera el mismo día: `tramosDeTransicion` los junta en tramos.
 */

import type { Step, Target, WorkoutStructure } from "@/lib/workouts/structure";

export type TipoDePrevisualizacion = "natacion" | "bici" | "carrera" | "fuerza" | "ninguna";

export function tipoDePrevisualizacion(s: {
  discipline_code: "natacion" | "ciclismo" | "carrera" | null;
  strength: readonly unknown[];
}): TipoDePrevisualizacion {
  if (s.strength.length > 0) return "fuerza";
  if (s.discipline_code === "natacion") return "natacion";
  if (s.discipline_code === "ciclismo") return "bici";
  if (s.discipline_code === "carrera") return "carrera";
  return "ninguna";
}

/* -------------------------------------------------------------------------- */
/* Totales por zona                                                           */
/* -------------------------------------------------------------------------- */

export interface TotalDeZona {
  zona: string;
  /** Metros o segundos, según `unidad`. */
  cantidad: number;
  /** % del umbral visto en sus objetivos («95–100 %»), o null. */
  rango: string | null;
}

export interface TotalesPorZona {
  /** `m` si todo se mide en metros, `s` si todo en tiempo; `null` si mezcla (no se suma). */
  unidad: "m" | "s" | null;
  zonas: TotalDeZona[];
  /** Suma de todo lo que lleva zona, en `unidad`. */
  total: number;
}

function zonaDe(t: Target | undefined): string | null {
  const z = t?.zone?.toUpperCase().match(/Z[1-8]/)?.[0];
  return z ?? null;
}

interface Hoja {
  zona: string;
  metros: number | null;
  segundos: number | null;
  objetivo: Target | undefined;
}

function hojas(steps: readonly Step[], veces: number, out: Hoja[]): void {
  for (const s of steps) {
    if (s.type === "repeat") {
      hojas(s.children ?? [], veces * (s.reps ?? 1), out);
      continue;
    }
    const objetivo = s.type === "ramp" ? (s.ramp_to ?? s.ramp_from) : s.target;
    const zona = zonaDe(objetivo);
    // Un descanso sin zona no es entrenar en ninguna: no suma.
    if (!zona) continue;
    for (let i = 0; i < veces; i++) {
      out.push({ zona, metros: s.distance_m ?? null, segundos: s.duration_s ?? null, objetivo });
    }
  }
}

function rangoDeTexto(min: number | null, max: number | null): string | null {
  if (min == null || max == null) return null;
  const r = (n: number) => String(Math.round(n));
  return min === max ? `${r(min)} %` : `${r(min)}–${r(max)} %`;
}

export function totalesPorZona(structure: WorkoutStructure | null | undefined): TotalesPorZona {
  const lista: Hoja[] = [];
  hojas(structure?.steps ?? [], 1, lista);
  const conMetros = lista.every((h) => h.metros != null);
  const conTiempo = lista.every((h) => h.segundos != null);
  const unidad: TotalesPorZona["unidad"] = lista.length === 0 ? null : conMetros ? "m" : conTiempo ? "s" : null;

  const porZona = new Map<string, { cantidad: number; min: number | null; max: number | null }>();
  for (const h of lista) {
    const z = porZona.get(h.zona) ?? { cantidad: 0, min: null, max: null };
    z.cantidad += unidad === "m" ? (h.metros ?? 0) : unidad === "s" ? (h.segundos ?? 0) : 0;
    const lo = h.objetivo?.pct_low ?? h.objetivo?.pct_high;
    const hi = h.objetivo?.pct_high ?? h.objetivo?.pct_low;
    if (lo != null && hi != null) {
      z.min = z.min == null ? lo : Math.min(z.min, lo);
      z.max = z.max == null ? hi : Math.max(z.max, hi);
    }
    porZona.set(h.zona, z);
  }
  const zonas = [...porZona]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([zona, v]) => ({ zona, cantidad: v.cantidad, rango: rangoDeTexto(v.min, v.max) }));
  return { unidad, zonas, total: zonas.reduce((s, z) => s + z.cantidad, 0) };
}

/* -------------------------------------------------------------------------- */
/* Formato                                                                    */
/* -------------------------------------------------------------------------- */

/** 2400 → «2.400 m». */
export function metros(m: number): string {
  return `${Math.round(m).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")} m`;
}

/** 2160 → «36′», 4800 → «1 h 20», 3600 → «1 h». */
export function minutos(s: number): string {
  const total = Math.round(s / 60);
  if (total < 60) return `${total}′`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, "0")}`;
}

export function cantidadDeZona(cantidad: number, unidad: TotalesPorZona["unidad"]): string | null {
  if (unidad === "m") return metros(cantidad);
  if (unidad === "s") return minutos(cantidad);
  return null;
}

/** Largos de piscina; null sin piscina o si no sale entero. */
export function largos(totalM: number, piscinaM: number | null | undefined): number | null {
  if (!piscinaM || piscinaM <= 0 || totalM <= 0) return null;
  const n = totalM / piscinaM;
  return Number.isInteger(n) ? n : null;
}

/** «de potencia» en bici, «de ritmo» en carrera: a qué se refiere el %. */
export function metricaDelPorcentaje(tipo: TipoDePrevisualizacion): string | null {
  if (tipo === "bici") return "FTP";
  if (tipo === "carrera") return "ritmo umbral";
  return null;
}

/* -------------------------------------------------------------------------- */
/* Transición (encadenado)                                                    */
/* -------------------------------------------------------------------------- */

export interface SesionDelDia {
  id: string;
  scheduled_time: string | null;
  discipline_code: "natacion" | "ciclismo" | "carrera" | null;
  title: string;
  planned: { duration_s?: number | null; distance_m?: number | null } | null;
}

export interface TramoDeTransicion<S extends SesionDelDia = SesionDelDia> {
  sesion: S;
  deporte: "natacion" | "ciclismo" | "carrera";
  /** Peso del tramo en la barra (segundos planificados; 1 si no hay). */
  peso: number;
  duracion: string | null;
}

/**
 * Los tramos de un encadenado del día: las sesiones de resistencia, en su orden
 * (hora y, sin hora, como vienen), si entre ellas hay una bici seguida de una
 * carrera. `null` si el día no tiene encadenado.
 */
export function tramosDeTransicion<S extends SesionDelDia>(sesiones: readonly S[]): TramoDeTransicion<S>[] | null {
  const deResistencia = sesiones
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => s.discipline_code != null)
    .sort((a, b) => {
      const ta = a.s.scheduled_time;
      const tb = b.s.scheduled_time;
      if (ta && tb && ta !== tb) return ta < tb ? -1 : 1;
      return a.i - b.i;
    })
    .map(({ s }) => s);
  const hayEncadenado = deResistencia.some(
    (s, i) => s.discipline_code === "ciclismo" && deResistencia[i + 1]?.discipline_code === "carrera",
  );
  if (!hayEncadenado) return null;
  return deResistencia.map((sesion) => {
    const d = sesion.planned?.duration_s ?? null;
    return {
      sesion,
      deporte: sesion.discipline_code!,
      peso: d && d > 0 ? d : 1,
      duracion: d && d > 0 ? minutos(d) : null,
    };
  });
}
