import type { RegistroClimaActividad } from "./weather-capture";

/**
 * Traducción de un WBGT (°C) a la banda de estrés térmico que se enseña en
 * pantalla — y SOLO eso: no decide nada, no recomienda nada, no cancela nada.
 *
 * MÓDULO PURO A PROPÓSITO (mandato del encargo): sin JSX, sin tokens de
 * color, sin "use client". `components/strava/activity-weather.tsx` es quien
 * traduce `BandaWbgt` a un tono de `<Badge>` — aquí solo vive la clasificación
 * y el texto, así que se puede testear sin montar nada.
 *
 * ═══════════════════════════════════════════════════════════════════════
 * DE DÓNDE SALEN LOS CORTES: ACSM 1996, NO EL ACSM VIGENTE
 * ═══════════════════════════════════════════════════════════════════════
 * <10 · 10-18 · 18-23 · 23-28 · >28 °C WBGT es la tabla de banderas de calor
 * para carreras de ruta que publicó el ACSM en 1996 (todavía la que citan
 * USATF y la mayoría de guías de carrera). El ACSM VIGENTE (2023) usa otra
 * tabla distinta — por eso `CITA_BANDAS_WBGT` nombra el año explícitamente:
 * decir solo "ACSM" sin más sería citar mal la fuente.
 *
 * ═══════════════════════════════════════════════════════════════════════
 * POR QUÉ NINGÚN TEXTO DE AQUÍ PUEDE SONAR A CONSEJO
 * ═══════════════════════════════════════════════════════════════════════
 * Decisión del entrenador: esta pantalla describe una actividad YA HECHA, no
 * aconseja sobre una futura. "Cancela", "no salgas" o cualquier equivalente
 * está prohibido en las descripciones de abajo — el tono es "esto es lo que
 * te tocó" / "esto explica por qué costó más", nunca "deberías haber
 * parado". Si se añade una banda nueva o se retoca el texto, ese límite se
 * mantiene.
 */

export type BandaWbgt = "bajo" | "moderado" | "alto" | "muy-alto" | "extremo";

export interface InfoBandaWbgt {
  banda: BandaWbgt;
  /** Corto, para un badge: "Bajo", "Alto"... */
  etiqueta: string;
  /** Frase completa, en pasado, describiendo — nunca aconsejando. */
  descripcion: string;
}

export const CITA_BANDAS_WBGT =
  "Bandas ACSM (1996) para carreras de ruta — el ACSM vigente de 2023 usa otra tabla distinta.";

const BANDAS: ReadonlyArray<{ techo: number | null; info: InfoBandaWbgt }> = [
  {
    techo: 10,
    info: {
      banda: "bajo",
      etiqueta: "Bajo",
      descripcion: "Estrés térmico bajo: el calor apenas pesó en el esfuerzo.",
    },
  },
  {
    techo: 18,
    info: {
      banda: "moderado",
      etiqueta: "Moderado",
      descripcion: "Estrés térmico moderado: condiciones templadas para el esfuerzo.",
    },
  },
  {
    techo: 23,
    info: {
      banda: "alto",
      etiqueta: "Alto",
      descripcion:
        "Estrés térmico alto: es habitual que el mismo ritmo costara más de lo normal.",
    },
  },
  {
    techo: 28,
    info: {
      banda: "muy-alto",
      etiqueta: "Muy alto",
      descripcion:
        "Estrés térmico muy alto: explica bien que el esfuerzo se sintiera más duro de lo normal.",
    },
  },
  {
    // Última banda, sin techo — ver el bucle de abajo.
    techo: null,
    info: {
      banda: "extremo",
      etiqueta: "Extremo",
      descripcion:
        "Estrés térmico extremo, la categoría más alta de la escala: el calor fue el factor dominante de la sesión.",
    },
  },
];

/**
 * Clasifica un WBGT (°C) en su banda. Los cortes son de borde EXCLUSIVO por
 * arriba (10 cae en "moderado", no en "bajo") — mismo criterio que el resto
 * de tablas de zona del proyecto (ver `lib/strava/zones.ts`).
 */
export function bandaWbgt(wbgtC: number): InfoBandaWbgt {
  for (const { techo, info } of BANDAS) {
    if (techo === null || wbgtC < techo) return info;
  }
  // Inalcanzable: la última entrada de BANDAS siempre tiene techo `null`.
  return BANDAS[BANDAS.length - 1].info;
}

/**
 * Guarda de tipo para el jsonb crudo que llega de `strava_activities.weather`.
 *
 * Hace falta porque `database.types.ts` TODAVÍA no conoce esa columna (ver la
 * nota grande en `weather-capture.ts`), así que el valor llega a esta pantalla
 * como `unknown`, no como `RegistroClimaActividad`. No revalida cada campo
 * numérico uno a uno — confía en que `capturarClimaDeActividad` nunca escribió
 * otra cosa ahí — pero sí descarta `null`/`undefined` (el caso normal: rodillo,
 * piscina, actividad anterior a la captura) y cualquier forma que ni de lejos
 * sea un `RegistroClimaActividad`, antes de que el resto de la pantalla la dé
 * por buena.
 */
export function comoRegistroClima(valor: unknown): RegistroClimaActividad | null {
  if (valor === null || valor === undefined) return null;
  if (typeof valor !== "object") return null;

  const v = valor as Record<string, unknown>;
  if (v.version !== 1) return null;
  if (typeof v.condicion !== "object" || v.condicion === null) return null;
  if (typeof v.wbgt !== "object" || v.wbgt === null) return null;
  if (typeof (v.wbgt as Record<string, unknown>).wbgtC !== "number") return null;

  return valor as RegistroClimaActividad;
}
