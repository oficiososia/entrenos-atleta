import "server-only";

import { comparativa, MAX_COMPARADOS, type Comparativa } from "./comparativa";
import type { LuzDelDia } from "./luz-del-dia";
import {
  enMadrid,
  obtenerPrevisionDeLaSemana,
  obtenerPrevisionDeVariosSitios,
  obtenerPrevisionDelDia,
  type FranjaHoraria,
} from "./prevision-del-dia";
import { franjaDeAhora, resumenDelDia, type ResumenDelDia } from "./resumen-del-dia";
import { iconoDe, vistaDelTiempo, type IconoDelTiempo, type VistaDelTiempo } from "./tiempo-de-la-sesion";

/**
 * EL TIEMPO EN UN SITIO, LISTO PARA PINTAR — junta la petición
 * (`prevision-del-dia.ts`) con la vista: la de un día por horas
 * (`tiempo-de-la-sesion.ts`), que piden la tarjeta
 * (`components/meteo/tiempo-de-la-sesion.tsx`, con la localidad guardada) y su
 * action (`components/meteo/tiempo-actions.ts`, con el GPS); y la de los siete
 * días resumidos (`resumen-del-dia.ts`), que piden «Próximos días» en «Hoy»,
 * la cabecera de «Hoy» (con la temperatura de ahora) y la semana del
 * calendario; y la vista completa (`/tiempo/[fecha]`, por `vista-del-tiempo.ts`),
 * con los siete días enteros —franjas y luz de cada uno— para cambiar de día
 * en el cliente sin volver al servidor. Todo de la MISMA petición de 7 días.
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
  /** «En Alcobendas» · «Donde estás» (`textoDelSitio`). */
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
      luz: p.luz,
    });
  } catch (e) {
    console.error("[meteo.tiempoDelDia] excepción", e);
    return { estado: "error" };
  }
}

/** El tiempo de AHORA: la franja de la hora actual de Madrid. */
export interface TiempoDeAhora {
  temperaturaC: number;
  icono: IconoDelTiempo | null;
}

export type ResumenDeLosProximosDias =
  | { estado: "ok"; dias: ResumenDelDia[]; ahora: TiempoDeAhora | null }
  | { estado: "error" };

/** Un día entero de la previsión: sus franjas (24; 23 o 25 al cambiar la hora) y su luz. */
export interface DiaCompleto {
  fecha: string;
  franjas: FranjaHoraria[];
  luz: LuzDelDia | null;
  /** El instante de ahora si el día es hoy (lo que ya pasó no se propone); si no, `null`. */
  ahoraIso: string | null;
}

export type TiempoCompleto =
  | {
      estado: "ok";
      hoy: string;
      /** Los siete días, resumidos (el selector). */
      dias: ResumenDelDia[];
      /** Los siete días enteros, en el mismo orden. */
      completos: DiaCompleto[];
    }
  | { estado: "error" };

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
  const c = await leerElTiempoCompleto({ ...opciones, ahora });
  if (c.estado === "error") return c;
  const f = franjaDeAhora(c.completos[0]?.franjas ?? [], ahora.toISOString());
  return {
    estado: "ok",
    dias: c.dias,
    ahora: f ? { temperaturaC: f.temperaturaC, icono: iconoDe(f.codigoTiempo, f.deDia) } : null,
  };
}

/**
 * Los siete días, resumidos y enteros (franjas y luz de cada uno), en
 * `lat`,`lon`: UNA llamada a Open-Meteo. Nunca lanza; un fallo se loguea y
 * vuelve `error`.
 */
export async function leerElTiempoCompleto(opciones: {
  lat: number;
  lon: number;
  ahora?: Date;
}): Promise<TiempoCompleto> {
  const ahora = opciones.ahora ?? new Date();
  const hoy = enMadrid(ahora).fecha;
  try {
    const p = await obtenerPrevisionDeLaSemana(opciones.lat, opciones.lon, hoy);
    if (!p.ok) {
      console.error("[meteo.tiempoCompleto]", hoy, p.error);
      return { estado: "error" };
    }
    const completos = p.dias
      .filter((d) => d.franjas.length > 0)
      .map((d): DiaCompleto => ({ ...d, ahoraIso: d.fecha === hoy ? ahora.toISOString() : null }));
    const dias = completos
      .map((d) => resumenDelDia(d.fecha, d.franjas, d.ahoraIso))
      .filter((r): r is ResumenDelDia => r !== null);
    return { estado: "ok", hoy, dias, completos };
  } catch (e) {
    console.error("[meteo.tiempoCompleto] excepción", e);
    return { estado: "error" };
  }
}

/**
 * La comparativa de 2 a `MAX_COMPARADOS` sitios en el día `fecha`: UNA llamada
 * a Open-Meteo para todos (`obtenerPrevisionDeVariosSitios`). Nunca lanza; un
 * fallo se loguea y vuelve `error`.
 */
export async function leerComparativa(opciones: {
  sitios: ReadonlyArray<{ nombre: string; lat: number; lon: number }>;
  fecha: string;
  ahora?: Date;
}): Promise<{ estado: "ok"; comparativa: Comparativa } | { estado: "error" }> {
  const ahora = opciones.ahora ?? new Date();
  const hoy = enMadrid(ahora).fecha;
  const sitios = opciones.sitios.slice(0, MAX_COMPARADOS);
  try {
    const p = await obtenerPrevisionDeVariosSitios(sitios, opciones.fecha, hoy);
    if (!p.ok) {
      console.error("[meteo.comparativa]", opciones.fecha, p.error);
      return { estado: "error" };
    }
    return {
      estado: "ok",
      comparativa: comparativa(
        sitios.map((s, i) => ({ nombre: s.nombre, franjas: p.sitios[i].franjas })),
        opciones.fecha === hoy ? ahora.toISOString() : null,
      ),
    };
  } catch (e) {
    console.error("[meteo.comparativa] excepción", e);
    return { estado: "error" };
  }
}
