/**
 * EL MAPA DE «MIS RUTAS» (`/rutas/mapa`): todas las salidas del atleta con
 * GPS dibujadas a la vez —una línea fina y medio transparente por salida, que
 * se satura donde pasa muchas veces— y, encima, sus rutas guardadas. Aquí las
 * cuentas, sin pantalla ni base:
 *
 *   · `salidasDelMapa`: de las actividades ya fundidas (`leerActividades`: la
 *     misma sesión por intervals.icu y por TrainingPeaks sale UNA vez) a lo
 *     que viaja al navegador: su id, su deporte, su día y su línea ALIGERADA.
 *     La línea sale de su traza resumida (`actividad_trazas`); si no la tiene,
 *     de la traza simplificada de su .FIT de TrainingPeaks.
 *   · `aligerar`: la polilínea guardada sirve para medir (un vértice cada
 *     10 s, ~2,8 KB por salida de 2 h); para verlas todas basta mucho menos.
 *   · `encuadreHabitual`: dónde abrir el mapa. Una carrera fuera un fin de
 *     semana no tiene que alejar el mapa hasta que su zona de siempre no se
 *     vea: se encuadran las salidas más cercanas a la del medio.
 *   · `filtroDelMapa`: los chips de deporte (cada uno enciende y apaga el
 *     suyo) y de periodo, como la expresión que MapLibre aplica sin volver a
 *     cargar nada.
 *
 * Lo usan `lib/rutas/trazas-queries.ts` (servidor) y
 * `components/rutas/mapa-de-mis-entrenos.tsx`.
 *
 * PURO, con su test al lado.
 */
import type { FilterSpecification } from "maplibre-gl";

import { sportToDiscipline } from "@/lib/actividades/discipline";
import type { Actividad } from "@/lib/actividades/fusion";
import { codificarPolilinea, decodificarPolilinea, simplificar, simplificarHasta } from "@/lib/actividades/traza";
import { sumarDias } from "@/lib/athlete/vista-del-calendario";
import { cajaDe, unirCajas, type CajaDelMapa } from "@/lib/mapa/geometria";

import type { DeporteDeRuta } from "./paso-por-la-ruta";

/** Valores nuestros. */
export const MAPA_DE_TRAZAS = {
  /** Lo que una línea puede apartarse de su recorrido en el mapa de todas (m): 2-3 px con la calle a la vista. */
  toleranciaM: 10,
  /** Y como mucho estos puntos por línea. */
  puntosMaximos: 400,
  /** Se abre encuadrando esta parte de las salidas, las más cercanas a la del medio. */
  cercanas: 0.9,
} as const;

export type DeporteEnElMapa = "ciclismo" | "carrera" | "otro";

/** Una salida en el mapa. Claves cortas: viajan cientos al navegador. */
export interface SalidaEnElMapa {
  /** El id de la actividad (`/actividades/[id]`). */
  id: string;
  d: DeporteEnElMapa;
  /** Su día, `AAAA-MM-DD` (hora local). */
  f: string;
  /** Su línea aligerada (polilínea, precisión 5). */
  p: string;
}

/** Una ruta guardada en el mapa. */
export interface RutaEnElMapa {
  id: string;
  nombre: string;
  d: Exclude<DeporteEnElMapa, "otro">;
  largoM: number;
  subidaM: number;
  p: string;
}

export const DEPORTE_DE_LA_RUTA: Record<DeporteDeRuta, RutaEnElMapa["d"]> = { bici: "ciclismo", carrera: "carrera" };

/** La polilínea con menos puntos; `null` si no es una línea. */
export function aligerar(
  polilinea: string,
  toleranciaM: number = MAPA_DE_TRAZAS.toleranciaM,
  maximo: number = MAPA_DE_TRAZAS.puntosMaximos,
): string | null {
  const puntos = decodificarPolilinea(polilinea);
  if (puntos.length < 2) return null;
  const ligera = simplificar(puntos, toleranciaM);
  return codificarPolilinea(ligera.length > maximo ? simplificarHasta(ligera, maximo) : ligera);
}

type ActividadDelMapa = Pick<Actividad, "id" | "intervals_id" | "trainingpeaks_id" | "sport_type" | "start_date_local">;

/** Una línea guardada, con el id de su fuente (`i…` de intervals.icu o `tp-…` de TrainingPeaks). */
export interface LineaDeUnaFuente {
  actividad_id: string;
  polilinea: string | null;
}

/**
 * La línea de cada fuente, por su id. De una sesión de TrainingPeaks puede
 * haber DOS: la del detalle de su fichero (solo el dibujo) y su traza resumida
 * (`actividad_trazas`, desde que se reimportan los .FIT). Manda la resumida:
 * así una salida no se pinta dos veces.
 */
export function lineasPorFuente(delDetalleDeTp: readonly LineaDeUnaFuente[], resumidas: readonly LineaDeUnaFuente[]): Map<string, string> {
  const lineas = new Map<string, string>();
  for (const f of [...delDetalleDeTp, ...resumidas]) if (f.polilinea) lineas.set(f.actividad_id, f.polilinea);
  return lineas;
}

/**
 * Las salidas con línea, de la más antigua a la más reciente (la última se
 * pinta encima). `trazas` va por el id de la FUENTE (`i…` o `tp-…`): la de
 * intervals.icu manda sobre la de TrainingPeaks de la misma sesión. Un mundo
 * virtual no es un recorrido aunque tuviera línea.
 */
export function salidasDelMapa(actividades: readonly ActividadDelMapa[], trazas: ReadonlyMap<string, string>): SalidaEnElMapa[] {
  const out: SalidaEnElMapa[] = [];
  for (const a of actividades) {
    if (/^Virtual/.test(a.sport_type ?? "")) continue;
    const cruda = (a.intervals_id && trazas.get(a.intervals_id)) || (a.trainingpeaks_id && trazas.get(a.trainingpeaks_id)) || null;
    const p = cruda ? aligerar(cruda) : null;
    if (!p) continue;
    const disciplina = sportToDiscipline(a.sport_type);
    out.push({
      id: a.id,
      d: disciplina === "ciclismo" || disciplina === "carrera" ? disciplina : "otro",
      f: a.start_date_local.slice(0, 10),
      p,
    });
  }
  return out.sort((x, y) => x.f.localeCompare(y.f));
}

const mediana = (v: number[]) => {
  const o = [...v].sort((a, b) => a - b);
  const m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
};

/**
 * La caja de las cajas más cercanas a la del medio (`fraccion` de ellas, al
 * menos una); `null` sin ninguna. La distancia es en grados, con la longitud
 * encogida por la latitud: basta para ordenar.
 */
export function encuadreHabitual(cajas: readonly CajaDelMapa[], fraccion: number = MAPA_DE_TRAZAS.cercanas): CajaDelMapa | null {
  if (cajas.length === 0) return null;
  const centros = cajas.map((c) => [(c[0][0] + c[1][0]) / 2, (c[0][1] + c[1][1]) / 2] as const);
  const lng = mediana(centros.map((c) => c[0]));
  const lat = mediana(centros.map((c) => c[1]));
  const k = Math.cos((lat * Math.PI) / 180);
  const cuantas = Math.max(1, Math.ceil(cajas.length * fraccion));
  const cerca = cajas
    .map((c, i) => ({ c, lejos: Math.hypot((centros[i][0] - lng) * k, centros[i][1] - lat) }))
    .sort((a, b) => a.lejos - b.lejos)
    .slice(0, cuantas)
    .map((x) => x.c);
  return unirCajas(cerca);
}

/** La caja de una polilínea; `null` si no tiene puntos. */
export function cajaDeLaPolilinea(polilinea: string): CajaDelMapa | null {
  return cajaDe(decodificarPolilinea(polilinea));
}

export type PeriodoDelMapa = "3m" | "12m" | "todo";
export const PERIODOS_DEL_MAPA: ReadonlyArray<{ id: PeriodoDelMapa; etiqueta: string; dias: number | null }> = [
  { id: "3m", etiqueta: "3 meses", dias: 91 },
  { id: "12m", etiqueta: "12 meses", dias: 365 },
  { id: "todo", etiqueta: "Todo", dias: null },
];

/** El primer día que entra en el periodo (`AAAA-MM-DD`); `null` = desde siempre. */
export function desdeDelPeriodo(hoy: string, periodo: PeriodoDelMapa): string | null {
  const dias = PERIODOS_DEL_MAPA.find((p) => p.id === periodo)?.dias ?? null;
  return dias == null ? null : sumarDias(hoy, -dias);
}

/**
 * ¿Entra esta salida con estos chips? La misma regla que `filtroDelMapa`, para
 * contar. `deportes` son los que se ven; `null` = todos.
 */
export function entraEnElMapa(s: Pick<SalidaEnElMapa, "d" | "f">, deportes: readonly DeporteEnElMapa[] | null, desde: string | null): boolean {
  return (deportes == null || deportes.includes(s.d)) && (desde == null || s.f >= desde);
}

/** Los chips como expresión de MapLibre sobre las propiedades `d` y `f`; `null` = todo. */
export function filtroDelMapa(deportes: readonly DeporteEnElMapa[] | null, desde: string | null): FilterSpecification | null {
  const reglas: unknown[] = [];
  if (deportes != null) reglas.push(["in", ["get", "d"], ["literal", [...deportes]]]);
  if (desde != null) reglas.push([">=", ["get", "f"], desde]);
  if (reglas.length === 0) return null;
  return (reglas.length === 1 ? reglas[0] : ["all", ...reglas]) as FilterSpecification;
}

/** Cuanto más salidas, más fina la tinta: pocas tienen que verse, muchas no pueden tapar el mapa. */
export function opacidadDelCalor(salidas: number): number {
  if (salidas <= 25) return 0.55;
  if (salidas <= 120) return 0.4;
  if (salidas <= 400) return 0.28;
  return 0.2;
}

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** «2026-10-12» → «12-oct-26»: la fecha de una salida tocada en el mapa (como en la tabla de tiempos). */
export function fechaCortaDelMapa(f: string): string {
  const [a, m, d] = f.split("-").map(Number);
  if (!a || !m || !d) return f;
  return `${d}-${MESES_CORTOS[m - 1]}-${String(a).slice(2)}`;
}

/** Un segmento en el mapa de «Mis rutas»: su línea (polilínea, precisión 5). */
export interface SegmentoEnElMapa {
  id: string;
  nombre: string;
  deporte: "bici" | "carrera";
  largoM: number;
  p: string;
}
