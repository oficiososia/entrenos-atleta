/**
 * EL CIELO DE LA VISTA «EL TIEMPO» — de qué color es el fondo
 * (`components/meteo/vista-del-tiempo.tsx`, encargo 6 del 2-nov-2026: «fondo
 * según el cielo, como las apps del tiempo»). Dos ejes:
 *
 *   · el ESTADO, del icono que ya manda en la cabecera (`IconoDelTiempo`):
 *     despejado, nubes, cubierto, niebla, lluvia (y llovizna), nieve, tormenta;
 *   · el MOMENTO, del instante y la luz del día (`LuzDelDia`): amanecer y
 *     atardecer son la media hora a cada lado (`MARGEN_DEL_CREPUSCULO_MIN`);
 *     antes o después, noche; entre medias, día. Sin instante (otro día que no
 *     es hoy), día; sin luz, por el `deDia` del proveedor.
 *
 * Solo dice QUÉ cielo es; los colores son de la pantalla. PURO, con su test.
 */
import type { LuzDelDia } from "./luz-del-dia";
import type { IconoDelTiempo } from "./tiempo-de-la-sesion";

export type EstadoDelCielo = "despejado" | "nubes" | "cubierto" | "niebla" | "lluvia" | "nieve" | "tormenta";
export type MomentoDelDia = "amanecer" | "dia" | "atardecer" | "noche";

export interface Cielo {
  estado: EstadoDelCielo;
  momento: MomentoDelDia;
}

/** Media hora a cada lado del amanecer y del atardecer: el cielo de color. */
export const MARGEN_DEL_CREPUSCULO_MIN = 30;

const ESTADO: Record<IconoDelTiempo, EstadoDelCielo> = {
  sol: "despejado",
  luna: "despejado",
  "sol-nubes": "nubes",
  "luna-nubes": "nubes",
  nubes: "cubierto",
  niebla: "niebla",
  llovizna: "lluvia",
  lluvia: "lluvia",
  nieve: "nieve",
  tormenta: "tormenta",
};

export function momentoDelDia(ahoraIso: string | null, luz: LuzDelDia | null, deDia: boolean | null = null): MomentoDelDia {
  if (!ahoraIso) return "dia";
  if (!luz) return deDia === false ? "noche" : "dia";
  const t = Date.parse(ahoraIso);
  const margen = MARGEN_DEL_CREPUSCULO_MIN * 60_000;
  const am = Date.parse(luz.amanecerUtc);
  const at = Date.parse(luz.atardecerUtc);
  if (Math.abs(t - am) <= margen) return "amanecer";
  if (Math.abs(t - at) <= margen) return "atardecer";
  return t > am && t < at ? "dia" : "noche";
}

export function cieloDe(icono: IconoDelTiempo | null, momento: MomentoDelDia): Cielo {
  return { estado: icono ? ESTADO[icono] : "nubes", momento };
}
