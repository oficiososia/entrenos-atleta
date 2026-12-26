/**
 * `POST /api/avisos/leido` — el atleta ha tocado en «Avisos» el comentario de
 * su entrenador en una sesión (o «Leer todo»): se marca leído DONDE VIVE, para
 * que el globo del chat deje de contarlo. Cuerpo: `{ sesiones: [uuid, …] }`.
 *
 * Marca el hilo de cada sesión con la función de siempre
 * (`athlete_mark_thread_read`, que comprueba que el atleta es quien llama y
 * solo toca los mensajes de su entrenador en ESA sesión). Los mensajes
 * sueltos del chat no se tocan: esos se leen en el chat.
 *
 * Es una ruta y no una acción de servidor porque se llama justo al salir de la
 * pantalla (el toque abre la sesión): el navegador la manda con `keepalive` y
 * llega aunque la página ya se haya ido.
 */
import { NextResponse } from "next/server";

import { getCurrentAthlete } from "@/lib/auth";
import { esDeLaApp, sesionesAMarcar } from "@/lib/avisos/marcar";
import { createClient } from "@/lib/supabase/server";

const SIN_CACHE = { "Cache-Control": "no-store" };

export async function POST(request: Request): Promise<Response> {
  if (!esDeLaApp(request.headers)) return NextResponse.json({ error: "No permitido." }, { status: 403, headers: SIN_CACHE });
  const athlete = await getCurrentAthlete();
  if (!athlete) return NextResponse.json({ error: "Sin sesión." }, { status: 401, headers: SIN_CACHE });

  const sesiones = sesionesAMarcar(await request.json().catch(() => null));
  if (sesiones.length === 0) return NextResponse.json({ marcados: 0 }, { headers: SIN_CACHE });

  const supabase = await createClient();
  const resultados = await Promise.all(
    sesiones.map((id) => supabase.rpc("athlete_mark_thread_read", { p_athlete_id: athlete.id, p_assignment_id: id })),
  );
  let marcados = 0;
  let fallos = 0;
  for (const r of resultados) {
    if (r.error) {
      fallos++;
      console.error("[avisos] marcar leído", r.error.message);
    } else marcados += Number(r.data ?? 0);
  }
  // Si falla, el aviso sigue leído en este dispositivo y el chat lo contará hasta que se abra.
  return NextResponse.json({ marcados, fallos }, { status: fallos === sesiones.length ? 502 : 200, headers: SIN_CACHE });
}
