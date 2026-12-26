import { NextResponse } from "next/server";

import { traerMisActividades } from "@/lib/intervals-icu/traer-al-momento-actions";
import { peticionDeLaApp } from "@/lib/preparacion-carrera/chat-modelo";

/**
 * POST /api/actividades/traer — lo entrenado estos días, pedido en segundo
 * plano al abrir «Hoy» (`components/hoy/traer-al-abrir.tsx`).
 *
 * Es la MISMA `traerMisActividades(false)` que antes se llamaba como server
 * action: la misma sesión (el JWT del atleta, validado contra Auth), el mismo
 * límite (cada 15 minutos por atleta, lo pone la app del entrenador), el mismo
 * plazo (25 s) y la misma respuesta. Va por ruta porque una acción en vuelo
 * deja sin hidratar el contenido de la pantalla y a las demás acciones en la
 * cola (JS-02, 26-dic-2026; `traer-al-abrir.tsx` lo cuenta).
 *
 * El origen se comprueba aquí (`peticionDeLaApp`), que en una acción lo hace
 * Next. Siempre es la traída «sola»: a mano (límite corto) solo por la acción.
 */

/** La traída espera hasta 25 s a la app del entrenador. */
export const maxDuration = 60;

export async function POST(request: Request): Promise<Response> {
  if (!peticionDeLaApp(request.headers, request.url)) return NextResponse.json({ resultado: "error" }, { status: 403 });
  return NextResponse.json(await traerMisActividades(false), { headers: { "Cache-Control": "no-store" } });
}
