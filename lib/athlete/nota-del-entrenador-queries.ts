import "server-only";

import { createClient } from "@/lib/supabase/server";
import { nombreLegibleDelEntrenador, nombreDelEntrenador } from "@/lib/athlete/nombre-del-entrenador";

import {
  VENTANA_DIAS,
  elegirMensaje,
  haceCuanto,
  inicialesDe,
  mensajesDeLasSesiones,
  type MensajeDelEntrenador,
  type NotaDelEntrenador,
} from "./nota-del-entrenador";

/**
 * Lee la «Nota del entrenador» de Hoy: los mensajes del entrenador de los
 * últimos días (qué se elige, en `nota-del-entrenador.ts`) y su nombre.
 *
 * Nunca tumba la pantalla: si algo falla, no hay nota (y queda en el log). Es
 * un acompañante del entreno, no el entreno.
 *
 * El nombre sale de `profiles.display_name`, legible para el atleta por la
 * policy `profiles_coach_visible_to_athlete` (comprobada en la BD el
 * 28-oct-2026). Si no llega, «Tu entrenador» — y el avatar sin iniciales.
 *
 * `sesionId` puede llegar como PROMESA: «Hoy» lanza esta lectura al empezar,
 * en paralelo con su carga, y la sesión en foco solo se sabe después; solo
 * hace falta para ELEGIR el mensaje, no para leerlo (14-nov-2026, carga).
 */
export async function leerNotaDelEntrenador(
  athleteId: string,
  coachId: string,
  sesionId: string | null | Promise<string | null>,
  ahora: Date = new Date(),
): Promise<NotaDelEntrenador | null> {
  try {
    const supabase = await createClient();
    const desde = new Date(ahora.getTime() - VENTANA_DIAS * 86_400_000).toISOString();

    const [mensajes, perfil] = await Promise.all([
      supabase
        .from("coach_athlete_messages")
        .select("body, created_at, assignment_id")
        .eq("athlete_id", athleteId)
        .eq("sender_role", "coach")
        .gte("created_at", desde)
        .order("created_at", { ascending: false })
        .limit(20),
      coachId
        ? supabase.from("profiles").select("display_name").eq("id", coachId).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ]);

    if (mensajes.error) {
      console.error("[leerNotaDelEntrenador] mensajes", mensajes.error);
      return null;
    }
    const elegido = elegirMensaje((mensajes.data ?? []) as MensajeDelEntrenador[], await sesionId, ahora);
    if (!elegido) return null;

    if (perfil.error) console.error("[leerNotaDelEntrenador] nombre", perfil.error);
    const nombre = nombreDelEntrenador(perfil.data?.display_name as string | null | undefined);

    return {
      nombre,
      iniciales: nombreLegibleDelEntrenador(perfil.data?.display_name as string | null | undefined) ? inicialesDe(nombre) : "",
      texto: elegido.body.trim(),
      cuando: haceCuanto(elegido.created_at, ahora),
    };
  } catch (e) {
    console.error("[leerNotaDelEntrenador]", e);
    return null;
  }
}

/**
 * Las notas del entrenador de las sesiones de un día (el detalle,
 * `app/(app)/calendario/dia/[date]/page.tsx`): solo los mensajes ANCLADOS a
 * cada sesión (`mensajesDeLasSesiones`). Como la de Hoy, nunca tumba la
 * pantalla: si algo falla, no hay notas.
 */
export async function leerNotasDeLasSesiones(
  athleteId: string,
  coachId: string,
  sesionIds: readonly string[],
  ahora: Date = new Date(),
): Promise<Map<string, NotaDelEntrenador>> {
  const out = new Map<string, NotaDelEntrenador>();
  if (sesionIds.length === 0) return out;
  try {
    const supabase = await createClient();
    const [mensajes, perfil] = await Promise.all([
      supabase
        .from("coach_athlete_messages")
        .select("body, created_at, assignment_id")
        .eq("athlete_id", athleteId)
        .eq("sender_role", "coach")
        .in("assignment_id", [...sesionIds])
        .order("created_at", { ascending: false })
        .limit(50),
      coachId
        ? supabase.from("profiles").select("display_name").eq("id", coachId).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ]);
    if (mensajes.error) {
      console.error("[leerNotasDeLasSesiones] mensajes", mensajes.error);
      return out;
    }
    if (perfil.error) console.error("[leerNotasDeLasSesiones] nombre", perfil.error);
    const nombre = nombreDelEntrenador(perfil.data?.display_name as string | null | undefined);
    const iniciales = nombreLegibleDelEntrenador(perfil.data?.display_name as string | null | undefined) ? inicialesDe(nombre) : "";
    for (const [id, m] of mensajesDeLasSesiones((mensajes.data ?? []) as MensajeDelEntrenador[], sesionIds)) {
      out.set(id, { nombre, iniciales, texto: m.body.trim(), cuando: haceCuanto(m.created_at, ahora) });
    }
  } catch (e) {
    console.error("[leerNotasDeLasSesiones]", e);
  }
  return out;
}

/**
 * El nombre LEGIBLE de su entrenador (`profiles.display_name`, con la misma
 * policy que la nota), o `null` si no llega o no parece un nombre. Lo firma el
 * informe de carrera (`app/informe-carrera/[id]`, `contexto.entrenador` de `datosDelInformePersonal`):
 * el nombre sale de los datos, nunca de una constante. Nunca lanza.
 */
export async function leerNombreDelEntrenador(coachId: string | null | undefined): Promise<string | null> {
  if (!coachId) return null;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("profiles").select("display_name").eq("id", coachId).maybeSingle();
    if (error) console.error("[leerNombreDelEntrenador]", error);
    return nombreLegibleDelEntrenador(data?.display_name as string | null | undefined);
  } catch (e) {
    console.error("[leerNombreDelEntrenador]", e);
    return null;
  }
}
