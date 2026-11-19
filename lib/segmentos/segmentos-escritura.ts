import "server-only";

import { trazaDeLaFila } from "@/lib/actividades/traza-resumida";
import { createClient } from "@/lib/supabase/server";

import { cortarLinea, formaDelSegmento, lineaDeLaTraza } from "./cortar";
import { deporteDeLaActividad } from "./detectar";
import { LIMITES_DE_SEGMENTO } from "./segmento";

/**
 * ESCRIBIR «MIS SEGMENTOS» (tabla `segmentos`): crear uno de una actividad del
 * atleta, renombrarlo y borrarlo. La RLS hace que cada uno solo toque los
 * suyos; el tope de 100 y la versión los pone la base.
 *
 * AL CREAR, EL NAVEGADOR NO MANDA COORDENADAS: manda de qué actividad sale y
 * entre qué dos distancias. La forma se corta aquí, de la traza resumida
 * guardada de esa actividad (`cortar.ts`), y se mide aquí.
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

export interface SegmentoNuevo {
  athleteId: string;
  /** La actividad de intervals.icu de la que sale (`i…`). */
  actividadId: string;
  desdeM: number;
  hastaM: number;
  nombre: string;
}

export async function insertarSegmentoDeActividad(s: SegmentoNuevo): Promise<Escritura<{ id: string }>> {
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

  const r = formaDelSegmento(cortarLinea(lineaDeLaTraza(traza), s.desdeM, s.hastaM));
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
      origen: "actividad",
      origen_ref: s.actividadId,
    })
    .select("id")
    .single();
  if (error) {
    console.error("[segmentos] crear", error.message);
    return { ok: false, motivo: motivoDe(error) };
  }
  return { ok: true, datos: { id: data.id as string } };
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
