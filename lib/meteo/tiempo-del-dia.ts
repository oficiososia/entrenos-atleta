import "server-only";

import { enMadrid, obtenerPrevisionDeLaSemana, obtenerPrevisionDelDia } from "./prevision-del-dia";
import { resumenDelDia, type ResumenDelDia } from "./resumen-del-dia";
import { vistaDelTiempo, type VistaDelTiempo } from "./tiempo-de-la-sesion";

/**
 * EL TIEMPO EN UN SITIO, LISTO PARA PINTAR — junta la petición
 * (`prevision-del-dia.ts`) con la vista: la de un día por horas
 * (`tiempo-de-la-sesion.ts`), que piden la tarjeta
 * (`components/meteo/tiempo-de-la-sesion.tsx`, con la localidad guardada) y su
 * action (`components/meteo/tiempo-actions.ts`, con el GPS); y la de los siete
 * días resumidos (`resumen-del-dia.ts`), que piden «Próximos días» en «Hoy» y
 * la semana del calendario.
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

export type ResumenDeLosProximosDias = { estado: "ok"; dias: ResumenDelDia[] } | { estado: "error" };

/**
 * Hoy (Madrid) y los seis días siguientes, resumidos, en `lat`,`lon`: UNA
 * llamada a Open-Meteo. Nunca lanza; un fallo se loguea y vuelve `error`.
 */
export async function leerLosProximosDias(opciones: {
  lat: number;
  lon: number;
  ahora?: Date;
}): Promise<ResumenDeLosProximosDias> {
  const ahora = opciones.ahora ?? new Date();
  const hoy = enMadrid(ahora).fecha;
  try {
    const p = await obtenerPrevisionDeLaSemana(opciones.lat, opciones.lon, hoy);
    if (!p.ok) {
      console.error("[meteo.proximosDias]", hoy, p.error);
      return { estado: "error" };
    }
    const dias = p.dias
      .map((d) => resumenDelDia(d.fecha, d.franjas, d.fecha === hoy ? ahora.toISOString() : null))
      .filter((r): r is ResumenDelDia => r !== null);
    return { estado: "ok", dias };
  } catch (e) {
    console.error("[meteo.proximosDias] excepción", e);
    return { estado: "error" };
  }
}
