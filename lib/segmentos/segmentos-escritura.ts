import "server-only";

import { trazaDeLaFila } from "@/lib/actividades/traza-resumida";
import { decodificarRuta } from "@/lib/rutas/forma-de-la-ruta";
import { createClient } from "@/lib/supabase/server";

import { cortarLinea, formaDelSegmento, lineaDeLaRuta, lineaDeLaTraza, type LineaConDistancia } from "./cortar";
import { deporteDeLaActividad } from "./detectar";
import { LIMITES_DE_SEGMENTO, type DeporteDeSegmento, type OrigenDeSegmento } from "./segmento";

/**
 * ESCRIBIR «MIS SEGMENTOS» (tabla `segmentos`): crear uno de una actividad del
 * atleta o de una ruta suya de «Mis rutas», renombrarlo, archivarlo y
 * borrarlo. La RLS hace que cada uno solo toque los suyos; el tope de 100 y la
 * versión los pone la base.
 *
 * AL CREAR, EL NAVEGADOR NO MANDA COORDENADAS: manda de dónde sale (una
 * actividad o una ruta) y entre qué dos distancias. La forma se corta aquí, de
 * lo guardado —la traza resumida de la actividad o los puntos de la ruta—
 * (`cortar.ts`), y se mide aquí.
 *
 * Los pasos NO se escriben aquí: después de crear, quien llama lanza la
 * búsqueda en sus salidas (`historico.ts`).
 *
 * Lo llaman las actions de `app/(app)/rutas/segmentos/actions.ts`, que validan
 * antes la entrada (zod) y la sesión (`requireAthlete`).
 */
export type Escritura<T = undefined> = { ok: true; datos: T } | { ok: false; motivo: string };

/** El error de la base, dicho al atleta. */
function motivoDe(error: { code?: string; message?: string }): string {
  if (error.code === "PGRST205" || error.code === "42P01") return "Aún no se pueden guardar segmentos.";
  if (error.code === "42501") return "Tu cuenta no está vinculada a ninguna ficha de atleta. Habla con tu entrenador.";
  if (error.message?.includes("Como mucho")) return `Como mucho ${LIMITES_DE_SEGMENTO.porAtleta} segmentos. Borra uno para guardar otro.`;
  return "No se ha podido guardar. Inténtalo en un momento.";
}

/** Lo común de un segmento nuevo: de quién es, entre qué dos distancias de su origen y cómo se llama. */
interface TrozoNuevo {
  athleteId: string;
  desdeM: number;
  hastaM: number;
  nombre: string;
}

export interface SegmentoDeActividad extends TrozoNuevo {
  /** La actividad de intervals.icu de la que sale (`i…`). */
  actividadId: string;
  /** `true`: es una subida que la app detectó en su perfil y el atleta guardó (`subidas.ts`). Nace como subida. */
  subidaDetectada?: boolean;
}

export interface SegmentoDeRuta extends TrozoNuevo {
  /** La ruta de «Mis rutas» de la que sale. */
  rutaId: string;
}

/** Corta la línea entre las dos distancias, la mide y la guarda. LA inserción: las dos puertas de entrada acaban aquí. */
async function insertar(
  s: TrozoNuevo,
  linea: LineaConDistancia,
  deporte: DeporteDeSegmento,
  origen: Extract<OrigenDeSegmento, "actividad" | "ruta" | "subida_detectada">,
  origenRef: string,
): Promise<Escritura<{ id: string }>> {
  const r = formaDelSegmento(cortarLinea(linea, s.desdeM, s.hastaM), origen === "subida_detectada" ? "subida" : undefined);
  if (!r.ok) {
    return {
      ok: false,
      motivo:
        r.motivo === "corto"
          ? `Demasiado corto: como poco ${LIMITES_DE_SEGMENTO.largoMinM} m.`
          : `Demasiado largo: como mucho ${LIMITES_DE_SEGMENTO.largoMaxM / 1000} km.`,
    };
  }
  const { forma } = r;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("segmentos")
    .insert({
      athlete_id: s.athleteId,
      nombre: s.nombre,
      deporte,
      tipo: forma.tipo,
      puntos: forma.puntos,
      alturas: forma.alturas,
      largo_m: forma.largoM,
      subida_m: forma.subidaM,
      pendiente_pct: forma.pendientePct,
      tolerancia_m: LIMITES_DE_SEGMENTO.toleranciaM,
      min_lat: forma.caja[0],
      min_lon: forma.caja[1],
      max_lat: forma.caja[2],
      max_lon: forma.caja[3],
      origen,
      origen_ref: origenRef,
    })
    .select("id")
    .single();
  if (error) {
    console.error("[segmentos] crear", error.message);
    return { ok: false, motivo: motivoDe(error) };
  }
  return { ok: true, datos: { id: data.id as string } };
}

export async function insertarSegmentoDeActividad(s: SegmentoDeActividad): Promise<Escritura<{ id: string }>> {
  const supabase = await createClient();
  const [t, a] = await Promise.all([
    supabase
      .from("actividad_trazas")
      .select("version, polilinea, canales, min_lat, min_lon, max_lat, max_lon")
      .eq("actividad_id", s.actividadId)
      .eq("athlete_id", s.athleteId)
      .maybeSingle(),
    supabase.from("intervals_activities").select("type, trainer").eq("id", s.actividadId).eq("athlete_id", s.athleteId).maybeSingle(),
  ]);
  if (t.error || a.error) {
    console.error("[segmentos] crear: origen", t.error?.message ?? a.error?.message);
    return { ok: false, motivo: "No se ha podido leer esa actividad. Inténtalo en un momento." };
  }
  const traza = t.data ? trazaDeLaFila(t.data) : null;
  const deporte = a.data ? deporteDeLaActividad({ tipo: a.data.type, rodillo: a.data.trainer }) : null;
  if (!traza || !deporte) return { ok: false, motivo: "Esa actividad no tiene un recorrido del que sacar un segmento." };
  return insertar(s, lineaDeLaTraza(traza), deporte, s.subidaDetectada ? "subida_detectada" : "actividad", s.actividadId);
}

/**
 * De una ruta suya de «Mis rutas». Una ruta EN LÍNEA RECTA entre pueblos no
 * vale: no es un camino y ninguna salida pasaría por él.
 */
export async function insertarSegmentoDeRuta(s: SegmentoDeRuta): Promise<Escritura<{ id: string }>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("athlete_routes")
    .select("deporte, puntos, alturas, en_linea_recta")
    .eq("id", s.rutaId)
    .eq("athlete_id", s.athleteId)
    .maybeSingle();
  if (error) {
    console.error("[segmentos] crear: ruta", error.message);
    return { ok: false, motivo: "No se ha podido leer esa ruta. Inténtalo en un momento." };
  }
  const deporte = data?.deporte === "bici" || data?.deporte === "carrera" ? data.deporte : null;
  const puntos = data?.puntos && !data.en_linea_recta ? decodificarRuta(data.puntos, (data.alturas as number[] | null) ?? null) : [];
  if (!deporte || puntos.length < 2) return { ok: false, motivo: "Esa ruta no tiene un recorrido del que sacar un segmento." };
  return insertar(s, lineaDeLaRuta(puntos), deporte, "ruta", s.rutaId);
}

export async function renombrarSegmento(athleteId: string, id: string, nombre: string): Promise<Escritura> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("segmentos").update({ nombre }).eq("id", id).eq("athlete_id", athleteId).select("id");
  if (error) {
    console.error("[segmentos] renombrar", error.message);
    return { ok: false, motivo: motivoDe(error) };
  }
  // Sin fila: no es suyo o ya no está. No se cuenta como hecho.
  if (!data || data.length === 0) return { ok: false, motivo: "Ese segmento ya no está." };
  return { ok: true, datos: undefined };
}

/**
 * Archiva el segmento (deja de medirse en las salidas nuevas y baja al final
 * de la lista; sus tiempos se quedan) o lo recupera. Al recuperarlo se vacía
 * `buscado_at`: lo que pasó por él mientras estuvo archivado no se midió, y
 * quien llama relanza la búsqueda en sus salidas.
 */
export async function archivarSegmento(athleteId: string, id: string, archivar: boolean, ahora: Date = new Date()): Promise<Escritura> {
  const supabase = await createClient();
  const cambio = archivar ? { archivado_at: ahora.toISOString() } : { archivado_at: null, buscado_at: null };
  const { data, error } = await supabase.from("segmentos").update(cambio).eq("id", id).eq("athlete_id", athleteId).select("id");
  if (error) {
    console.error("[segmentos] archivar", error.message);
    return { ok: false, motivo: motivoDe(error) };
  }
  if (!data || data.length === 0) return { ok: false, motivo: "Ese segmento ya no está." };
  return { ok: true, datos: undefined };
}

/** Borra el segmento y, con él (cascada), todos sus pasos. */
export async function borrarSegmento(athleteId: string, id: string): Promise<Escritura> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("segmentos").delete().eq("id", id).eq("athlete_id", athleteId).select("id");
  if (error) {
    console.error("[segmentos] borrar", error.message);
    return { ok: false, motivo: "No se ha podido borrar. Inténtalo en un momento." };
  }
  if (!data || data.length === 0) return { ok: false, motivo: "Ese segmento ya no está." };
  return { ok: true, datos: undefined };
}
