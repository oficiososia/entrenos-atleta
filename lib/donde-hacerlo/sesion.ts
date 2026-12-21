/**
 * «DÓNDE HACERLO» (encargo del 21-dic-2026) — de la sesión a sus TRES PARTES:
 * el calentamiento, la serie y la vuelta a la calma. Es lo que decide la ruta:
 * el calentamiento es el camino de casa al sitio, la serie se hace en el sitio
 * y la vuelta a la calma es el camino de vuelta.
 *
 * El corte se hace en los pasos de PRIMER NIVEL de la estructura: todo lo que
 * va antes del primer paso con series (un intervalo de Z3 para arriba, suelto o
 * dentro de un `repeat`) es calentamiento; todo lo que va después del último,
 * vuelta a la calma; y lo de en medio, el bloque de la serie.
 *
 * DE MINUTOS A METROS. En carrera, con el ritmo medio de la zona del atleta
 * (`metrosEnZona`, con su guardia contra las zonas en W/kg). Si falta, con un
 * ritmo típico de la zona, y se marca `estimado` para que la pantalla lo diga
 * («≈»). En bici las zonas van en vatios y la potencia no da velocidad sin
 * pendiente ni viento: siempre con una velocidad típica, siempre `estimado`.
 * Los números típicos son NUESTROS, no de literatura: sirven para elegir un
 * sitio a una distancia razonable, no para prescribir.
 *
 * PURO, con su test al lado. Vale en el cliente (`tieneSeries` decide si sale
 * el botón).
 */
import { metrosEnZona, ventanaDePendiente, type Exigencia } from "@/lib/rutas/exigencia";
import type { Step, WorkoutStructure } from "@/lib/workouts/structure";
import type { ZoneRange } from "@/lib/zones";

export type DeporteDondeHacerlo = "carrera" | "bici";

const ZONA_DE_SERIE = /^Z[3-8]$/i;

/** Ritmo típico de cada zona en carrera (s/km), cuando el atleta no tiene el suyo. Valores nuestros. */
export const RITMO_TIPICO_S_KM: Readonly<Record<string, number>> = { Z1: 400, Z2: 350, Z3: 315, Z4: 290, Z5: 270, Z6: 255, Z7: 245, Z8: 240 };

/** Velocidad típica de cada zona en bici, en llano (km/h). Valores nuestros. */
export const VELOCIDAD_BICI_KMH: Readonly<Record<string, number>> = { Z1: 22, Z2: 26, Z3: 30, Z4: 33, Z5: 35, Z6: 37, Z7: 39, Z8: 40 };

/** En cuesta se va más despacio: en bici, una velocidad fija; a pie, el ritmo por este factor. */
export const VELOCIDAD_BICI_SUBIDA_KMH = 14;
export const FACTOR_RITMO_SUBIDA = 1.25;

const zonaDe = (s: Step): string | null => s.target?.zone?.toUpperCase().match(/Z[1-8]/)?.[0] ?? null;

function esPasoDeSerie(s: Step): boolean {
  if (s.type === "repeat") return (s.children ?? []).some(esPasoDeSerie);
  return s.type === "interval" && ZONA_DE_SERIE.test(zonaDe(s) ?? "");
}

/** ¿Tiene series que hacer en la calle y está por hacer? Decide si sale el botón «Dónde hacerlo». */
export function tieneSeries(sesion: { discipline_code: string | null; structure: WorkoutStructure | null; status?: string }): boolean {
  if (sesion.discipline_code !== "carrera" && sesion.discipline_code !== "ciclismo") return false;
  if (sesion.status && sesion.status !== "planned") return false;
  return (sesion.structure?.steps ?? []).some(esPasoDeSerie);
}

/** Metros en `segundos` a la zona dada; `estimado` si no sale del ritmo del atleta. */
export function metrosDe(
  segundos: number,
  zona: string,
  deporte: DeporteDondeHacerlo,
  zonas: readonly ZoneRange[],
  enSubida = false,
): { metros: number; estimado: boolean } {
  const z = zona.toUpperCase();
  if (deporte === "bici") {
    const kmh = enSubida ? VELOCIDAD_BICI_SUBIDA_KMH : (VELOCIDAD_BICI_KMH[z] ?? VELOCIDAD_BICI_KMH.Z2);
    return { metros: Math.round((segundos * kmh) / 3.6), estimado: true };
  }
  const delAtleta = metrosEnZona(segundos, z, zonas);
  if (delAtleta != null) return { metros: enSubida ? Math.round(delAtleta / FACTOR_RITMO_SUBIDA) : delAtleta, estimado: false };
  const ritmo = (RITMO_TIPICO_S_KM[z] ?? RITMO_TIPICO_S_KM.Z2) * (enSubida ? FACTOR_RITMO_SUBIDA : 1);
  return { metros: Math.round((segundos / ritmo) * 1000), estimado: true };
}

/** Segundos en `metros` a la zona dada (la cuenta al revés). */
function segundosDe(metros: number, zona: string, deporte: DeporteDondeHacerlo, zonas: readonly ZoneRange[]): number {
  const en1000s = metrosDe(1000, zona, deporte, zonas).metros;
  return en1000s > 0 ? Math.round((metros / en1000s) * 1000) : 0;
}

/** El calentamiento o la vuelta a la calma: cuánto dura, cuánto mide y en qué zona. */
export interface ParteSuave {
  segundos: number;
  metros: number;
  /** La zona en la que más tiempo se pasa. */
  zona: string;
  estimado: boolean;
}

export interface SerieDeLaSesion extends Exigencia {
  /** Lo que se recupera entre series; `null` si no se dice. */
  recuperacion: { segundos: number | null; metros: number | null } | null;
  /** Los metros de la serie salen de una velocidad típica, no del atleta. */
  estimado: boolean;
}

export interface PartesDeLaSesion {
  deporte: DeporteDondeHacerlo;
  calentamiento: ParteSuave | null;
  serie: SerieDeLaSesion;
  vueltaALaCalma: ParteSuave | null;
}

function parteSuave(pasos: readonly Step[], deporte: DeporteDondeHacerlo, zonas: readonly ZoneRange[]): ParteSuave | null {
  const porZona = new Map<string, number>();
  let segundos = 0;
  let metros = 0;
  let estimado = false;
  const sumar = (lista: readonly Step[], veces: number) => {
    for (const s of lista) {
      if (s.type === "repeat") {
        sumar(s.children ?? [], veces * (s.reps ?? 1));
        continue;
      }
      const zona = zonaDe(s) ?? "Z1";
      let seg: number;
      let m: number;
      if (s.distance_m != null) {
        m = s.distance_m;
        seg = segundosDe(m, zona, deporte, zonas);
      } else if (s.duration_s != null) {
        seg = s.duration_s;
        const r = metrosDe(seg, zona, deporte, zonas);
        m = r.metros;
        estimado ||= r.estimado;
      } else continue;
      segundos += seg * veces;
      metros += m * veces;
      porZona.set(zona, (porZona.get(zona) ?? 0) + seg * veces);
    }
  };
  sumar(pasos, 1);
  if (segundos <= 0 && metros <= 0) return null;
  const zona = [...porZona].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? "Z1";
  return { segundos, metros, zona, estimado };
}

interface Candidata {
  paso: Step;
  repeticiones: number;
  recuperacion: Step | null;
}

/** Los intervalos de serie del bloque, con sus repeticiones heredadas y el descanso que los sigue. */
function candidatas(pasos: readonly Step[], reps: number, out: Candidata[]): void {
  pasos.forEach((s, i) => {
    if (s.type === "repeat") {
      candidatas(s.children ?? [], reps * (s.reps ?? 1), out);
      return;
    }
    if (s.type !== "interval" || !ZONA_DE_SERIE.test(zonaDe(s) ?? "")) return;
    const sig = pasos[i + 1];
    const recuperacion = sig && (sig.type === "rest" || (sig.type === "interval" && !ZONA_DE_SERIE.test(zonaDe(sig) ?? ""))) ? sig : null;
    out.push({ paso: s, repeticiones: reps * (s.reps ?? 1), recuperacion });
  });
}

function etiquetaDe(c: Candidata, largoM: number, zona: string): string {
  const d = c.paso.duration_s;
  const cuanto =
    c.paso.distance_m != null || d == null
      ? largoM >= 1000 && largoM % 100 === 0
        ? `${(largoM / 1000).toLocaleString("es-ES")} km`
        : `${largoM} m`
      : d % 60 === 0
        ? `${d / 60}'`
        : `${Math.floor(d / 60)}'${String(d % 60).padStart(2, "0")}"`;
  return `${c.repeticiones > 1 ? `${c.repeticiones}×` : ""}${cuanto} en ${zona}`;
}

/**
 * Las tres partes de la sesión; `null` si no tiene series. `zonas`: las de
 * RITMO del atleta en carrera; en bici, vacías.
 */
export function partesDeLaSesion(estructura: WorkoutStructure | null, deporte: DeporteDondeHacerlo, zonas: readonly ZoneRange[]): PartesDeLaSesion | null {
  const pasos = estructura?.steps ?? [];
  const primero = pasos.findIndex(esPasoDeSerie);
  if (primero < 0) return null;
  const ultimo = pasos.length - 1 - [...pasos].reverse().findIndex(esPasoDeSerie);

  const lista: Candidata[] = [];
  candidatas(pasos.slice(primero, ultimo + 1), 1, lista);

  // La serie que manda es la más larga: si cabe la más exigente, caben las demás (como `exigenciaPrincipal`).
  let mejor: SerieDeLaSesion | null = null;
  for (const c of lista) {
    const zona = zonaDe(c.paso)!;
    const pendiente = ventanaDePendiente(c.paso.target?.modifier);
    let largoM: number;
    let estimado = false;
    let origen: Exigencia["origen"];
    if (c.paso.distance_m != null) {
      largoM = c.paso.distance_m;
      origen = "distancia";
    } else if (c.paso.duration_s != null) {
      const r = metrosDe(c.paso.duration_s, zona, deporte, zonas, pendiente.min > 0);
      largoM = r.metros;
      estimado = r.estimado;
      origen = "tiempo";
    } else continue;
    if (largoM <= 0 || (mejor && mejor.largoM >= largoM)) continue;
    mejor = {
      etiqueta: etiquetaDe(c, largoM, zona),
      zona,
      repeticiones: c.repeticiones,
      largoM,
      pendiente,
      origen,
      estimado,
      recuperacion: c.recuperacion ? { segundos: c.recuperacion.duration_s ?? null, metros: c.recuperacion.distance_m ?? null } : null,
    };
  }
  if (!mejor) return null;

  return {
    deporte,
    calentamiento: parteSuave(pasos.slice(0, primero), deporte, zonas),
    serie: mejor,
    vueltaALaCalma: parteSuave(pasos.slice(ultimo + 1), deporte, zonas),
  };
}

/** Lo que va a `tramosDeLaZona` (la búsqueda de «Dónde entrenar»): la serie sin lo nuestro. */
export function exigenciaDe(serie: SerieDeLaSesion): Exigencia {
  const { etiqueta, zona, repeticiones, largoM, pendiente, origen } = serie;
  return { etiqueta, zona, repeticiones, largoM: Math.max(1, Math.round(largoM)), pendiente, origen };
}
