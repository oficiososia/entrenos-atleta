import "server-only";

import { createClient } from "@/lib/supabase/server";

import {
  VENTANA_DIAS,
  elegirMensaje,
  haceCuanto,
  inicialesDe,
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
 */
export async function leerNotaDelEntrenador(
  athleteId: string,
  coachId: string,
  sesionId: string | null,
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
    const elegido = elegirMensaje((mensajes.data ?? []) as MensajeDelEntrenador[], sesionId, ahora);
    if (!elegido) return null;

    if (perfil.error) console.error("[leerNotaDelEntrenador] nombre", perfil.error);
    const nombre = (perfil.data?.display_name as string | null | undefined)?.trim() || "Tu entrenador";

    return {
      nombre,
      iniciales: perfil.data?.display_name ? inicialesDe(nombre) : "",
      texto: elegido.body.trim(),
      cuando: haceCuanto(elegido.created_at, ahora),
    };
  } catch (e) {
    console.error("[leerNotaDelEntrenador]", e);
    return null;
  }
}
