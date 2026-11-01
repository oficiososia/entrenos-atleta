import { formatPace } from "@/lib/format";
import { ajustarRitmoCarrera } from "@/lib/meteo/ajuste-ritmo";
import type { ResultadoWbgt } from "@/lib/meteo/wbgt";
import type { AthleteAssignment } from "@/lib/athlete/queries";

/**
 * Ajuste de ritmo por calor para la sesión en foco de «Hoy» — MÓDULO PURO
 * (sin red, sin fecha, sin BD): la decisión de PEDIR el dato meteorológico y
 * la de DÓNDE (el sitio del tiempo de «Hoy») viven en `ajuste-calor-actions.ts`;
 * el pintado, en `ajuste-calor-banner.tsx`. Aquí solo se decide, con datos ya en la mano,
 * QUÉ enseñar — o si no hay nada que enseñar.
 *
 * NO reescribe `lib/meteo/ajuste-ritmo.ts`: lo llama. Ese fichero ya explica
 * el porqué del `k` y de por qué es un SUELO y no una media (Mantzios 2022
 * mide corredores de ÉLITE); aquí solo se traduce su salida a lo que puede
 * leer el atleta.
 */

export interface VistaAjusteCalor {
  /**
   * Los ritmos EN CIFRAS solo se dan cuando la sesión es continua.
   *
   * En una sesión con tramos —series, o simplemente calentamiento + fuerte +
   * vuelta a la calma— el ritmo medio sale de dividir la distancia total entre
   * el tiempo total, así que mezcla el trabajo con las recuperaciones. En unos
   * 8×400 ese promedio puede dar 4:30/km cuando el objetivo real de cada serie
   * es 3:30. Decirle al atleta «haz 4:44 en vez de 4:30» sería darle un número
   * que NUNCA pretendió hacer: no es una simplificación, es un objetivo falso.
   *
   * El PORCENTAJE, en cambio, es válido siempre: es relativo, y se aplica igual
   * a cualquier tramo. Por eso en las sesiones con tramos se enseña solo eso.
   */
  ritmos: { objetivoLabel: string; ajustadoLabel: string } | null;
  /** «29,8 °C» — con coma, como el resto de la app en español. */
  wbgtLabel: string;
  /** «4,3 %» — en PUNTOS porcentuales, no fracción (ver `ajuste-ritmo.ts`). */
  penalizacionLabel: string;
  /** El propio WBGT avisa de que puede errar más de 1 °C en aire seco. */
  confianzaBaja: boolean;
  /** Explicación en palabras de por qué la confianza es baja, si lo es. */
  motivoConfianza: string | null;
}

function formatoEs1Decimal(n: number): string {
  return (Math.round(n * 10) / 10).toString().replace(".", ",");
}

/**
 * Evalúa si hay algo que enseñar y, si lo hay, lo construye ya formateado
 * para pintar.
 *
 * Devuelve `null` en CUALQUIERA de estos casos (ninguno es un error, todos
 * son "hoy no toca avisar"):
 *   1. La disciplina no es carrera. `ajustarRitmoCarrera` es de Mantzios
 *      2022, medido en corredores — en ciclismo la curva es un ESCALÓN
 *      (`estimarEscalonCiclismo`/`ESCALON_CICLISMO_PEIFFER_ABBISS_2011`) y en
 *      natación no hay una sola publicación utilizable
 *      (`ajustarRitmoNatacion`). Aplicar aquí la fórmula de carrera sería
 *      inventarse una curva que la ciencia no respalda para esa disciplina.
 *
 *      Este mismo `if` cierra también la regla de "no tocar el objetivo si
 *      es por potencia o por pulso": en el modelo de zonas de este proyecto
 *      (`lib/zones` / `zones-queries.ts`) la disciplina "carrera" SIEMPRE
 *      resuelve a un umbral de RITMO (segundos/km) — el pulso y la potencia
 *      solo existen como umbral para natación y ciclismo respectivamente. No
 *      hay ninguna sesión de carrera "por pulso" que este `if` deje pasar por
 *      error.
 *   2. No hay ritmo objetivo (sesión sin distancia planificada, p. ej. "40
 *      min Z2" sin metros) — no hay nada que ajustar.
 *   3. El WBGT cae DENTRO del rango óptimo (7,5-15 °C): sin penalización no
 *      hay nada que contar, y forzarlo sería ruido en la mayoría de los días.
 */
export function evaluarAjusteCalor(input: {
  discipline: AthleteAssignment["discipline_code"];
  /** Ritmo objetivo de la sesión, en segundos por kilómetro. */
  ritmoObjetivoSKm: number | null;
  wbgt: ResultadoWbgt;
  /**
   * `true` solo si la sesión es de un tramo único. Con más de uno, el ritmo
   * medio no es el objetivo de nada — ver `VistaAjusteCalor.ritmos`.
   */
  esContinua: boolean;
}): VistaAjusteCalor | null {
  if (input.discipline !== "carrera") return null;

  const hayRitmo =
    input.ritmoObjetivoSKm != null &&
    Number.isFinite(input.ritmoObjetivoSKm) &&
    input.ritmoObjetivoSKm > 0;

  // SIN ritmo objetivo TAMBIÉN se avisa, y este es el caso NORMAL, no el raro:
  // el entrenador prescribe casi siempre por tiempo («52 min Z2»), sin metros,
  // así que `planned.distance_m` es 0 y no hay ritmo que ajustar. Si se
  // exigiera ritmo, el aviso de calor no aparecería casi nunca — que es
  // exactamente lo que pasaba antes de este cambio.
  //
  // Y el aviso sigue siendo útil sin cifras: lo que el atleta necesita saber es
  // que HOY, al mismo esfuerzo, va a ir un ~5% más lento. Eso no depende de que
  // haya un ritmo escrito en la ficha.
  //
  // El 1 es un relleno: `penalizacionPct` y `gradosFueraDeRango` no dependen
  // del ritmo (ver `ajustarRitmoCarrera`), y `ritmoAjustadoSKm` solo se lee
  // cuando `hayRitmo` es cierto.
  const ajuste = ajustarRitmoCarrera(
    hayRitmo ? (input.ritmoObjetivoSKm as number) : 1,
    input.wbgt.wbgtC,
  );

  // Dentro del rango óptimo: `gradosFueraDeRango` es 0 y no hay nada que decir.
  if (ajuste.gradosFueraDeRango <= 0) return null;

  return {
    // Cifras SOLO si hay ritmo escrito Y la sesión es de un tramo. Con
    // cualquiera de las dos cosas en falso, el porcentaje solo.
    ritmos:
      hayRitmo && input.esContinua
        ? {
            objetivoLabel: formatPace(input.ritmoObjetivoSKm as number, "km"),
            ajustadoLabel: formatPace(ajuste.ritmoAjustadoSKm, "km"),
          }
        : null,
    wbgtLabel: `${formatoEs1Decimal(input.wbgt.wbgtC)} °C`,
    penalizacionLabel: `${formatoEs1Decimal(ajuste.penalizacionPct)} %`,
    confianzaBaja: input.wbgt.confianza === "baja",
    motivoConfianza: input.wbgt.motivoConfianza,
  };
}

/**
 * Ritmo objetivo de la sesión, en segundos/km, a partir de lo YA planificado
 * (`planned.duration_s` / `planned.distance_m`, calculado por
 * `computePlannedTotals` en `lib/workouts/totals.ts`).
 *
 * Es el ritmo MEDIO de la sesión entera. Para un rodaje continuo (el caso de
 * referencia: 4:30/km → 4:44/km) ese promedio ES el objetivo. Para una sesión
 * con tramos NO lo es, y por eso el número en crudo no se le enseña nunca al
 * atleta: ver `esSesionContinua` y `VistaAjusteCalor.ritmos`.
 *
 * `null` cuando no hay distancia planificada (sesión solo por tiempo): sin
 * metros no hay ritmo que ajustar.
 */
export function ritmoObjetivoDeSesion(
  planned: { distance_m: number; duration_s: number } | null,
): number | null {
  if (!planned || planned.distance_m <= 0 || planned.duration_s <= 0) {
    return null;
  }
  return planned.duration_s / (planned.distance_m / 1000);
}

/**
 * ¿La sesión es de un solo tramo?
 *
 * Solo entonces el ritmo medio coincide con el objetivo y se pueden enseñar
 * cifras. Con dos tramos ya basta para que deje de coincidir —un calentamiento
 * suave delante de un rodaje ya tira la media hacia abajo—, así que el corte
 * está en uno y no en «no tiene series». Es deliberadamente conservador: el
 * coste de callarse una cifra es cero, y el de enseñar una falsa no.
 */
export function esSesionContinua(
  structure: { steps?: unknown[] | null } | null | undefined,
): boolean {
  return (structure?.steps?.length ?? 0) === 1;
}
