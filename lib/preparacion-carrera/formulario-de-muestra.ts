/**
 * EL FORMULARIO PÚBLICO, DE MUESTRA: para MIRARLO en local sin la base ni el
 * secreto (el proxy da 404 a todo `/preparar/*` sin `PREPARAR_CARRERA_DB_SECRET`).
 * `/formulario-de-muestra/<clave>` pinta EXACTAMENTE la página de
 * `/preparar/<entrenador>/<clave>` (`pagina-del-formulario.tsx`) con un
 * entrenador inventado y una acción que no envía nada.
 *
 * Solo con `PREPARAR_DE_MUESTRA=1` y NUNCA en producción de Vercel
 * (`VERCEL_ENV=production`; `muestraEncendida`, que también mira el proxy para
 * dar un 404 de verdad): si no, `null` y la página da 404. El mismo
 * criterio que `animadores-de-muestra.ts` (`ANIMAR_DE_MUESTRA`). Puro.
 */
import { CONTACTO_DATOS } from "@/lib/legal/titular";

import { CAMPO_HOTEL, hotelDelCampo } from "./formulario";
import { muestraEncendida } from "./interruptor";

export interface FormularioDeMuestra {
  /** La hora firmada necesita un secreto: el de la muestra no abre nada. */
  secreto: string;
  responsable: string;
  contacto: string;
}

export function formularioDeMuestra(env: Record<string, string | undefined> = process.env): FormularioDeMuestra | null {
  if (!muestraEncendida(env)) return null;
  return { secreto: "muestra-sin-base-no-abre-nada-0000", responsable: "Lucía Ejemplo", contacto: CONTACTO_DATOS };
}

/** Lo que contesta la acción de la muestra: nunca envía. */
export const ERROR_DE_LA_MUESTRA = "Es una muestra: no se envía nada.";

/**
 * Lo que contesta la muestra al enviar: no envía nada, pero dice lo que IRÍA de «mi
 * hotel» (solo el punto redondeado, nunca un texto), para comprobarlo a ojo.
 */
export function loQueEnviariaLaMuestra(f: { get(n: string): FormDataEntryValue | null }): string {
  const h = hotelDelCampo(f.get(CAMPO_HOTEL));
  if (h === null) return `${ERROR_DE_LA_MUESTRA} Sin alojamiento.`;
  if (h === "no_vale") return `${ERROR_DE_LA_MUESTRA} El alojamiento no es un punto: no iría.`;
  return `${ERROR_DE_LA_MUESTRA} Del alojamiento iría solo el punto ${h.lat}, ${h.lon} (ni nombre ni dirección).`;
}
