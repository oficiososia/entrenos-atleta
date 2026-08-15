import { distanciaHaversineM, type Punto } from "@/lib/geo";

import type { Exigencia } from "../exigencia";
import type { TramoEncontrado } from "./buscar";
import madridCentro from "./__zonas__/madrid-centro.json";

/**
 * Tramos PRECALCULADOS por zona.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * Por qué precalculado y no en vivo
 * ─────────────────────────────────────────────────────────────────────────
 *
 * Coser los tramos exige traerse la red viaria entera de Overpass, y eso no
 * aguanta una petición web. Medido el 2026-08-14 contra tres servidores con la
 * consulta de 3 km sobre Madrid: `overpass-api.de` devolvió 504 dos veces,
 * `kumi.systems` 504 en 67 y 80 s, y `private.coffee` respondió con 10,4 MB en
 * 35 s… y a la siguiente, 504.
 *
 * Y adelgazar la consulta no salva nada, porque **el tiempo lo pone la carga
 * del servidor, no el tamaño**: 741 KB tardaron 27 s y 1,35 MB tardaron 18 s
 * en el mismo sitio.
 *
 * Así que el trabajo caro se hace UNA VEZ, offline, con reintentos y sin prisa
 * (`scripts/precalcular-tramos.ts`), y aquí solo se lee. La consulta pasa de
 * medio minuto —cuando funcionaba— a microsegundos.
 *
 * El fichero por zona sigue el patrón que ya usan el censo de Madrid y las
 * pistas de atletismo: generado, commiteado, sin migración ni infraestructura.
 * Cuando haya muchos atletas en muchas ciudades, esto se muda a Supabase; el
 * pipeline que lo genera no cambia.
 */

export type TramoGuardado = {
  id: string;
  nombre: string | null;
  largoM: number;
  /** Desnivel positivo acumulado por km. Es lo que distingue llano de tobogán. */
  desnivelPorKm: number;
  pendienteMediaPct: number;
  sinuosidad: number;
  superficie: string | null;
  /** Trazado en [lat, lon], adelgazado para que el fichero no engorde. */
  coords: Array<[number, number]>;
};

export type ZonaTramos = {
  clave: string;
  centro: Punto;
  radioM: number;
  calculadoEn: string;
  tramos: TramoGuardado[];
};

/**
 * Las zonas que hay calculadas. Añadir una es generar su fichero con
 * `scripts/precalcular-tramos.ts` e importarlo aquí — no hay descubrimiento
 * dinámico porque el empaquetador necesita imports estáticos.
 */
const ZONAS: ZonaTramos[] = [madridCentro as ZonaTramos];

/**
 * La zona que cubre al atleta, o `null` si no hay ninguna calculada cerca.
 *
 * Se exige estar DENTRO del radio de la zona, no cerca: los tramos de una zona
 * calculada a 20 km no le sirven a nadie, y devolverlos sería peor que no
 * devolver nada.
 */
export function zonaQueCubre(atleta: Punto): ZonaTramos | null {
  let mejor: { zona: ZonaTramos; d: number } | null = null;

  for (const zona of ZONAS) {
    const d = distanciaHaversineM(atleta, zona.centro);
    if (d > zona.radioM) continue;
    if (mejor === null || d < mejor.d) mejor = { zona, d };
  }

  return mejor?.zona ?? null;
}

const LLANO_MAX_M_KM = 15;

/**
 * Pide solo los tres números que necesita, no un tipo entero: así vale igual
 * para lo guardado y para lo que se le devuelve a la pantalla, que difieren en
 * campos que aquí no pintan.
 */
function evaluar(
  tramo: { largoM: number; desnivelPorKm: number; pendienteMediaPct: number },
  exigencia: Exigencia,
): { sirve: boolean; motivo: string | null } {
  if (tramo.largoM < exigencia.largoM) {
    return { sirve: false, motivo: `Se queda corto: faltan ${exigencia.largoM - tramo.largoM} m` };
  }

  // Llano se juzga por desnivel ACUMULADO, no por la pendiente entre las
  // puntas: 19 de los 94 tramos largos de Madrid pasaban ese filtro siendo
  // sube-y-baja con los extremos a la misma cota.
  if (exigencia.pendiente.min < 0) {
    return tramo.desnivelPorKm <= LLANO_MAX_M_KM
      ? { sirve: true, motivo: null }
      : { sirve: false, motivo: `Sube y baja: ${tramo.desnivelPorKm} m por km` };
  }

  const media = tramo.pendienteMediaPct;
  if (media < exigencia.pendiente.min) return { sirve: false, motivo: `Sube solo al ${media}%` };
  if (media > exigencia.pendiente.max) return { sirve: false, motivo: `Demasiado dura: ${media}%` };
  return { sirve: true, motivo: null };
}

export type ResultadoZona =
  | { estado: "ok"; tramos: TramoEncontrado[] }
  | { estado: "sin-zona" };

/** Cuántos se enseñan. Más de una docena no se recorre en un móvil. */
const TOPE = 12;

export function tramosDeZona(atleta: Punto, exigencia: Exigencia): ResultadoZona {
  const zona = zonaQueCubre(atleta);
  // `sin-zona` NO es «no hay tramos»: es «por aquí todavía no hemos mirado».
  // La pantalla tiene que poder decir la diferencia.
  if (zona === null) return { estado: "sin-zona" };

  const tramos: TramoEncontrado[] = zona.tramos.map((t) => {
    const coords = t.coords.map(([lat, lon]) => ({ lat, lon }));
    const base: TramoEncontrado = {
      id: t.id,
      nombre: t.nombre,
      largoM: t.largoM,
      distanciaM: Math.min(
        distanciaHaversineM(atleta, coords[0]),
        distanciaHaversineM(atleta, coords[coords.length - 1]),
      ),
      desnivelPorKm: t.desnivelPorKm,
      pendienteMediaPct: t.pendienteMediaPct,
      sinuosidad: t.sinuosidad,
      superficie: t.superficie,
      coords,
      sirve: false,
      motivo: null,
    };
    return {
      ...base,
      ...evaluar(
        { largoM: t.largoM, desnivelPorKm: t.desnivelPorKm, pendienteMediaPct: t.pendienteMediaPct },
        exigencia,
      ),
    };
  });

  const ordenados = tramos.sort(
    (a, b) => Number(b.sirve) - Number(a.sirve) || a.distanciaM - b.distanciaM,
  );

  return { estado: "ok", tramos: ordenados.slice(0, TOPE) };
}
