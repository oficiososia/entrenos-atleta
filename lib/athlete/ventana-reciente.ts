/**
 * ventana-reciente.ts — LA VENTANA DE «HOY» (27-dic-2026): las sesiones de la
 * semana pasada y esta, y las actividades desde cuatro semanas atrás. La leen
 * «Hoy» y quien tenga que saber si los datos están al día sin leer ya esos días
 * (Analítica, y el Calendario en otro mes): con la misma ventana, las tres
 * pantallas dicen lo mismo.
 */
import { unstable_rethrow } from "next/navigation";

import type { TramoConDatos } from "@/lib/actividades/hecho-del-dia";

import { sesionesDeLaVentana } from "./datos-de-la-forma";
import { SEMANAS_ANTERIORES } from "./lo-hecho";
import { fetchVentanaOrThrow, type VentanaDelAtleta } from "./queries";
import type { SesionDeLosDatos } from "./resumen-semanal";
import { lunesDe, sumarDias } from "./vista-del-calendario";

export function fetchVentanaRecienteOrThrow(athleteId: string, hoy: string): Promise<VentanaDelAtleta> {
  const lunes = lunesDe(hoy);
  return fetchVentanaOrThrow({
    athleteId,
    from: sumarDias(lunes, -7),
    to: sumarDias(lunes, 6),
    actividadesDesde: sumarDias(lunes, -7 * SEMANAS_ANTERIORES),
  });
}

/** Solo lo que pide `estadoDeLaForma`. No lanza: si falla, decide el PMC. */
export async function leerDatosDeLaForma(
  athleteId: string,
  hoy: string,
): Promise<{ tramo: TramoConDatos | null | undefined; sesiones: SesionDeLosDatos[] }> {
  try {
    const { tramo, asignaciones } = await fetchVentanaRecienteOrThrow(athleteId, hoy);
    return { tramo, sesiones: sesionesDeLaVentana(asignaciones) };
  } catch (e) {
    unstable_rethrow(e);
    console.error("[forma] ventana", e);
    return { tramo: undefined, sesiones: [] };
  }
}
