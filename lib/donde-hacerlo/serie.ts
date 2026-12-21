/**
 * CÓMO SE HACE LA SERIE EN EL SITIO: con sus vueltas o sus idas y vueltas.
 *
 *  · CIRCUITO (el sitio empieza donde acaba: una pista, una vuelta al parque):
 *    «vueltas». Las series se encadenan dando vueltas; se dice cuántas.
 *  · SUBIDA: «subir y bajar». Cada serie se sube desde abajo y la bajada es la
 *    recuperación. Se acaba arriba: la vuelta a la calma sale de allí.
 *  · LLANO, varias series: «idas y vueltas». La primera de ida, la segunda de
 *    vuelta… y se recupera al dar la vuelta. Si la serie es más larga que el
 *    sitio, cada serie son varias pasadas.
 *  · LLANO, una sola: «seguido», de punta a punta.
 *
 * Y la línea de todo eso (`lineaDeLaSerie`), para el mapa, el perfil y el GPX:
 * la pasada por carretera repetida al derecho y al revés.
 *
 * PURO, con su test al lado.
 */
import { largoDe, recortarLinea, unirTrozos, type PuntoConAltura } from "./linea";
import type { SerieDeLaSesion } from "./sesion";

export type ModoDeLaSerie = "vueltas" | "subir-y-bajar" | "idas-y-vueltas" | "seguido";

export interface ComoHacerLaSerie {
  modo: ModoDeLaSerie;
  /** Lo que se usa del sitio en cada pasada (m). En un circuito, el circuito entero. */
  pasadaM: number;
  /** Pasadas por el sitio, contando las bajadas de una subida. */
  pasadas: number;
  /** En un circuito: vueltas que se dan (con un decimal). */
  vueltas: number | null;
  /** Lo que se recorre en el sitio (m). */
  recorridoM: number;
  /** Dónde se acaba, para empezar la vuelta a casa: en el punto de inicio o en la otra punta. */
  acabaEn: "inicio" | "otra-punta";
  /** En una línea, para el atleta. */
  texto: string;
}

export interface SitioParaLaSerie {
  largoM: number;
  /** Empieza donde acaba (a menos de `CIRCUITO_M`). */
  cerrado: boolean;
}

/** Un sitio cuyas puntas están a menos de esto es un circuito. Valor nuestro. */
export const CIRCUITO_M = 60;

const km = (m: number) => (m >= 1000 ? `${(Math.round(m / 100) / 10).toLocaleString("es-ES")} km` : `${Math.round(m / 10) * 10} m`);

export function comoHacerLaSerie(serie: Pick<SerieDeLaSesion, "repeticiones" | "largoM" | "pendiente">, sitio: SitioParaLaSerie): ComoHacerLaSerie {
  const reps = Math.max(1, serie.repeticiones);
  const largo = Math.max(1, serie.largoM);

  if (sitio.cerrado && sitio.largoM > 0) {
    const total = reps * largo;
    const vueltas = Math.round((total / sitio.largoM) * 10) / 10;
    const completas = Math.abs(vueltas - Math.round(vueltas)) < 0.05;
    return {
      modo: "vueltas",
      pasadaM: sitio.largoM,
      pasadas: Math.max(1, Math.ceil(vueltas - 1e-9)),
      vueltas,
      recorridoM: total,
      acabaEn: completas ? "inicio" : "otra-punta",
      texto: `${vueltas.toLocaleString("es-ES")} vueltas de ${km(sitio.largoM)}: ${reps > 1 ? `las ${reps} series encadenadas, recuperando sin parar` : "la serie de un tirón"}`,
    };
  }

  if (serie.pendiente.min > 0) {
    const pasada = Math.min(largo, sitio.largoM);
    return {
      modo: "subir-y-bajar",
      pasadaM: pasada,
      pasadas: reps * 2 - 1,
      vueltas: null,
      recorridoM: Math.round(pasada * (reps * 2 - 1)),
      acabaEn: "otra-punta",
      texto: reps > 1 ? `Sube ${reps} veces ${km(pasada)}; la bajada, suave, es la recuperación` : `Sube ${km(pasada)} de un tirón`,
    };
  }

  // Llano: si la serie no cabe en el sitio, cada serie son varias pasadas.
  const porSerie = Math.max(1, Math.ceil(largo / Math.max(1, sitio.largoM) - 1e-9));
  const pasada = largo / porSerie;
  const pasadas = reps * porSerie;
  if (pasadas === 1) {
    return { modo: "seguido", pasadaM: pasada, pasadas: 1, vueltas: null, recorridoM: Math.round(pasada), acabaEn: "otra-punta", texto: `De punta a punta: ${km(pasada)}` };
  }
  return {
    modo: "idas-y-vueltas",
    pasadaM: pasada,
    pasadas,
    vueltas: null,
    recorridoM: Math.round(pasada * pasadas),
    acabaEn: pasadas % 2 === 0 ? "inicio" : "otra-punta",
    texto:
      porSerie > 1
        ? `${reps} series de ${porSerie} pasadas de ${km(pasada)}, de ida y vuelta`
        : `${reps} idas y vueltas de ${km(pasada)}: una serie en cada sentido, y recuperas al dar la vuelta`,
  };
}

/**
 * La línea de la serie entera: la pasada (ya por carretera, de inicio a la otra
 * punta) repetida según el modo. En un circuito, vueltas hasta el total.
 */
export function lineaDeLaSerie<T extends PuntoConAltura>(pasada: readonly T[], como: Pick<ComoHacerLaSerie, "modo" | "pasadas" | "recorridoM">): T[] {
  if (pasada.length < 2) return [...pasada];
  if (como.modo === "vueltas") {
    const todo = unirTrozos(Array.from({ length: Math.max(1, como.pasadas) }, () => pasada));
    return recortarLinea(todo, 0, Math.min(largoDe(todo), como.recorridoM));
  }
  const alReves = [...pasada].reverse();
  return unirTrozos(Array.from({ length: Math.max(1, como.pasadas) }, (_, i) => (i % 2 === 0 ? pasada : alReves)));
}
