/**
 * EL CONSEJO DE RITMO EN CRISTIANO — la línea de la ficha de una sesión de
 * CARRERA en la vista «El tiempo» (encargo 6, 2-nov-2026; ejemplo literal del
 * usuario: «hoy puedes ir más lento: en lugar de a 5:00, a 5:08, por la
 * temperatura a estas horas»). Nada de WBGT ni de porcentajes: el consejo
 * práctico.
 *
 * UN CONCEPTO, UN SITIO: la regla NO es nueva. Es el ajuste de ritmo por calor
 * de «Hoy» tal cual —`evaluarAjusteCalor` (`components/hoy/ajuste-calor.ts`),
 * que llama a `ajustarRitmoCarrera` con `PARAMETROS_AJUSTE_CALOR_POR_DEFECTO`
 * (`ajuste-ritmo.ts`)—, con sus mismos umbrales y su misma prudencia: cifras
 * SOLO si la sesión tiene ritmo objetivo y es de un tramo; si no, la frase sin
 * cifras; dentro del rango óptimo, nada. Lo único propio de aquí es DE QUÉ
 * HORAS es la temperatura: las de la mejor hora de la sesión (`mejor-hora.ts`),
 * con el WBGT más alto de la ventana, como allí. (Importa de `components/hoy`
 * porque el ajuste vive ahí desde antes; es puro.)
 *
 * PURO, con su test al lado.
 */
import { evaluarAjusteCalor } from "@/components/hoy/ajuste-calor";

import type { MejorHora } from "./mejor-hora";
import type { FranjaHoraria } from "./prevision-del-dia";

export interface SesionParaConsejo {
  esCarrera: boolean;
  /** s/km; `null` = la sesión va por tiempo (`ritmoObjetivoDeSesion`). */
  ritmoObjetivoSKm: number | null;
  /** De un solo tramo (`esSesionContinua`). */
  esContinua: boolean;
}

const sinUnidad = (ritmo: string) => ritmo.replace(/\s*\/km$/, "");

export function consejoDeRitmo(
  franjas: readonly FranjaHoraria[],
  mejor: MejorHora,
  sesion: SesionParaConsejo,
  esHoy: boolean,
): string | null {
  if (!sesion.esCarrera || !mejor.desdeUtc || !mejor.hastaUtc) return null;
  const desde = Date.parse(mejor.desdeUtc);
  const hasta = Date.parse(mejor.hastaUtc);
  const ventana = franjas.filter((f) => {
    const t = Date.parse(f.inicioUtc);
    return t >= desde && t < hasta && f.wbgt != null;
  });
  if (ventana.length === 0) return null;
  const peor = ventana.reduce((a, f) => (f.wbgt!.c > a.wbgt!.c ? f : a));
  const confianzaBaja = ventana.some((f) => f.wbgt!.confianzaBaja);
  const ajuste = evaluarAjusteCalor({
    discipline: "carrera",
    ritmoObjetivoSKm: sesion.ritmoObjetivoSKm,
    wbgt: { wbgtC: peor.wbgt!.c, metodo: "liljegren", confianza: confianzaBaja ? "baja" : "alta", motivoConfianza: null },
    esContinua: sesion.esContinua,
  });
  if (!ajuste) return null;
  const quien = esHoy ? "Hoy puedes" : "Puedes";
  return ajuste.ritmos
    ? `${quien} ir más lento: en lugar de a ${sinUnidad(ajuste.ritmos.objetivoLabel)}, a ${sinUnidad(ajuste.ritmos.ajustadoLabel)}, por la temperatura a esas horas.`
    : `${quien} ir algo más lento de lo que marca tu plan, por la temperatura a esas horas.`;
}
