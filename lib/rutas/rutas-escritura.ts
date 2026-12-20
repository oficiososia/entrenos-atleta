import "server-only";

import { createClient } from "@/lib/supabase/server";

import { codificarRuta, medidaDeLaRuta, simplificarRuta } from "./forma-de-la-ruta";
import type { PuntoDeRuta } from "./gpx";
import { MAX_RUTAS, type OrigenDeRuta } from "./mis-rutas";
import type { DeporteDeRuta } from "./paso-por-la-ruta";
import { consultarBrouter } from "./brouter-consulta";
import { enLineaRecta, puntosDeBrouter, urlDePueblos, type PuebloDePaso } from "./pueblos";
import { urlDelTrazado, type PuntoDePaso } from "./trazar";

/**
 * ESCRIBIR «MIS RUTAS» (tabla `athlete_routes`): trazar una ruta por sus
 * pueblos con BRouter (`trazarPorPueblos`, UNA llamada; si falla, en línea
 * recta), guardarla (`insertarRuta`: vuelve a simplificar y a MEDIR en el
 * servidor, no se fía del largo que diga el navegador), renombrarla y
 * borrarla. La RLS hace que cada uno solo toque las suyas; el tope de 50 lo
 * pone la base.
 *
 * Lo llaman las actions de `app/(app)/rutas/actions.ts`, que validan antes la
 * entrada (zod) y la sesión (`requireAthlete`).
 */
export type Escritura<T = undefined> = { ok: true; datos: T } | { ok: false; motivo: string };

/** El error de la base, dicho al atleta. */
function motivoDe(error: { code?: string; message?: string }): string {
  if (error.code === "PGRST205" || error.code === "42P01") return "Aún no se pueden guardar rutas.";
  if (error.code === "42501") return "Tu cuenta no está vinculada a ninguna ficha de atleta. Habla con tu entrenador.";
  if (error.message?.includes("Como mucho")) return `Como mucho ${MAX_RUTAS} rutas. Borra una para guardar otra.`;
  return "No se ha podido guardar. Inténtalo en un momento.";
}

/** La ruta por carretera entre los pueblos (BRouter) o, si no responde, en línea recta. */
export async function trazarPorPueblos(
  pueblos: readonly PuebloDePaso[],
  deporte: DeporteDeRuta,
): Promise<{ puntos: PuntoDeRuta[]; enLineaRecta: boolean }> {
  try {
    const puntos = puntosDeBrouter(await consultarBrouter(urlDePueblos(pueblos, deporte)));
    if (puntos) return { puntos, enLineaRecta: false };
    console.warn("[rutas] BRouter no trajo ruta entre los pueblos; va en línea recta");
  } catch (e) {
    console.warn("[rutas] BRouter falló; va en línea recta", e instanceof Error ? e.message : e);
  }
  return { puntos: enLineaRecta(pueblos), enLineaRecta: true };
}

/**
 * El recorrido por carretera (o camino) entre los puntos tocados en el mapa, con BRouter, en UNA llamada. Aquí no hay
 * línea recta de reserva: el atleta está dibujando y un trazado inventado se mandaría al reloj. Si BRouter no responde
 * o no encuentra camino, se dice.
 */
const REINTENTO_MS = 800;

export async function trazarRecorrido(puntos: readonly PuntoDePaso[], deporte: DeporteDeRuta): Promise<Escritura<PuntoDeRuta[]>> {
  const url = urlDelTrazado(puntos, deporte);
  try {
    let respuesta;
    try {
      respuesta = await consultarBrouter(url);
    } catch (e) {
      // La instancia pública corta a veces una ruta con su vigilante o pide esperar: UN reintento, sin caché.
      if (!/watchdog|retry later/i.test(e instanceof Error ? e.message : String(e))) throw e;
      await new Promise((r) => setTimeout(r, REINTENTO_MS));
      respuesta = await consultarBrouter(url, { sinCache: true });
    }
    const trazado = puntosDeBrouter(respuesta);
    if (trazado) return { ok: true, datos: trazado };
    return { ok: false, motivo: "No hay camino entre esos puntos. Prueba a mover el último." };
  } catch (e) {
    const texto = e instanceof Error ? e.message : String(e);
    console.warn("[rutas] trazar", texto);
    // «target island detected», «position not mapped»: un punto lejos de cualquier vía.
    if (/island|not mapped|no track found/i.test(texto)) return { ok: false, motivo: "Algún punto cae lejos de una carretera o camino. Acércalo a uno." };
    return { ok: false, motivo: "El servicio de rutas no responde. Inténtalo en un momento." };
  }
}

export interface RutaNueva {
  athleteId: string;
  nombre: string;
  deporte: DeporteDeRuta;
  origen: OrigenDeRuta;
  puntos: readonly PuntoDeRuta[];
  pueblos: readonly PuebloDePaso[] | null;
  enLineaRecta: boolean;
  /** Solo en una `trazada`: los puntos tocados en el mapa, para volver a trazarla. */
  puntosDePaso?: ReadonlyArray<{ lat: number; lon: number }> | null;
}

/**
 * ¿La base aún no sabe de rutas trazadas? (sin la migración 20261220100000: el CHECK de `origen` la rechaza, 23514,
 * o falta la columna `puntos_de_paso`, PGRST204 / 42703). Entonces se guarda como la línea que es, igual que un GPX,
 * y solo se pierde poder volver a trazarla desde sus puntos.
 */
export function esBaseSinTrazadas(error: { code?: string; message?: string }): boolean {
  return error.code === "23514" || error.code === "PGRST204" || error.code === "42703";
}

export async function insertarRuta(r: RutaNueva): Promise<Escritura<{ id: string }>> {
  const puntos = simplificarRuta(r.puntos);
  const medida = medidaDeLaRuta(puntos);
  if (!medida) return { ok: false, motivo: "La ruta es demasiado corta." };
  const { polilinea, alturas } = codificarRuta(puntos);
  const supabase = await createClient();
  const fila = {
    athlete_id: r.athleteId,
    nombre: r.nombre,
    deporte: r.deporte,
    origen: r.origen,
    puntos: polilinea,
    alturas,
    largo_m: medida.largoM,
    subida_m: medida.subidaM,
    pueblos: r.pueblos ? r.pueblos.map(({ nombre, lat, lon }) => ({ nombre, lat, lon })) : null,
    en_linea_recta: r.enLineaRecta,
  };
  const trazada = r.origen === "trazada" && r.puntosDePaso ? { ...fila, puntos_de_paso: r.puntosDePaso.map(({ lat, lon }) => ({ lat, lon })) } : fila;
  let { data, error } = await supabase.from("athlete_routes").insert(trazada).select("id").single();
  if (error && r.origen === "trazada" && esBaseSinTrazadas(error)) {
    console.warn("[rutas] la base aún no tiene rutas trazadas: se guarda como gpx", error.code);
    ({ data, error } = await supabase.from("athlete_routes").insert({ ...fila, origen: "gpx" }).select("id").single());
  }
  if (error || !data) {
    console.error("[rutas] guardar", error);
    return { ok: false, motivo: error ? motivoDe(error) : "No se ha podido guardar. Inténtalo en un momento." };
  }
  return { ok: true, datos: { id: data.id } };
}

export async function renombrarRuta(id: string, nombre: string): Promise<Escritura> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("athlete_routes").update({ nombre }).eq("id", id).select("id");
  if (error) {
    console.error("[rutas] renombrar", error);
    return { ok: false, motivo: motivoDe(error) };
  }
  // Sin fila: no es suya o ya no está. No se cuenta como hecho.
  if (!data || data.length === 0) return { ok: false, motivo: "Esa ruta ya no está." };
  return { ok: true, datos: undefined };
}

export async function borrarRuta(id: string): Promise<Escritura> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("athlete_routes").delete().eq("id", id).select("id");
  if (error) {
    console.error("[rutas] borrar", error);
    return { ok: false, motivo: "No se ha podido borrar. Inténtalo en un momento." };
  }
  if (!data || data.length === 0) return { ok: false, motivo: "Esa ruta ya no está." };
  return { ok: true, datos: undefined };
}
