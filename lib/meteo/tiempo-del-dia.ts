import "server-only";

import { enMadrid, obtenerPrevisionDelDia } from "./prevision-del-dia";
import { vistaDelTiempo, type VistaDelTiempo } from "./tiempo-de-la-sesion";

/**
 * EL TIEMPO DE UN DÍA EN UN SITIO, LISTO PARA PINTAR — junta la petición
 * (`prevision-del-dia.ts`) con la vista (`tiempo-de-la-sesion.ts`). Lo llaman
 * la tarjeta (`components/meteo/tiempo-de-la-sesion.tsx`, con la localidad
 * guardada) y su action (`components/meteo/tiempo-actions.ts`, con el GPS).
 *
 * «Hoy» es el de MADRID (`enMadrid`), no el del reloj del servidor (UTC en
 * Vercel): entre las 0 y la 1/2 de la madrugada serían días distintos, y las
 * horas que «quedan» se cuentan sobre el instante real.
 *
 * Si Open-Meteo falla, el error se loguea y la vista dice `error`: nunca se
 * lanza (no puede tumbar «Hoy») ni se hace pasar por «seco».
 */
export async function leerTiempoDelDia(opciones: {
  fecha: string;
  lat: number;
  lon: number;
  /** «en Alcobendas» · «donde estás». */
  sitio: string;
  ahora?: Date;
}): Promise<VistaDelTiempo> {
  const ahora = opciones.ahora ?? new Date();
  const hoy = enMadrid(ahora).fecha;
  try {
    const p = await obtenerPrevisionDelDia(opciones.lat, opciones.lon, opciones.fecha, hoy);
    if (!p.ok) {
      console.error("[meteo.tiempoDelDia]", opciones.fecha, p.error);
      return { estado: "error" };
    }
    return vistaDelTiempo(p.franjas, {
      ahoraIso: opciones.fecha === hoy ? ahora.toISOString() : null,
      sitio: opciones.sitio,
    });
  } catch (e) {
    console.error("[meteo.tiempoDelDia] excepción", e);
    return { estado: "error" };
  }
}
