import { getCurrentUserId } from "@/lib/auth";
import { clienteDelChat } from "@/lib/preparacion-carrera/chat-ia";
import { estadoHttpDelTurno, peticionDeLaApp, peticionDelChat, type ResultadoDelTurno } from "@/lib/preparacion-carrera/chat-modelo";
import { atenderPregunta } from "@/lib/preparacion-carrera/chat-turno";
import { secretoDePrepararCarrera } from "@/lib/preparacion-carrera/solicitud-publica";
import { createClient } from "@/lib/supabase/server";

/**
 * POST `/api/chat-carrera` — UNA pregunta al chat «Pregúntale a tu carrera»
 * (`{ informeId, texto }` → `ResultadoDelTurno`). Con la sesión del atleta: la
 * RLS solo deja leer sus informes y la base pone el tope (20 en 24 h, 429).
 * Fina a propósito: valida el borde y delega en `lib/preparacion-carrera/chat-turno.ts`.
 *
 * Ruta y no acción de servidor: la hoja vive en `/informe-carrera/[id]`, fuera
 * del marco de la app, y necesita códigos de respuesta (el tope, «sin
 * activar») y su propio `maxDuration`; el origen se comprueba aquí
 * (`peticionDeLaApp`), como haría una acción.
 *
 * Sin IA (sin `ANTHROPIC_API_KEY` o sin el secreto), contesta por reglas con
 * el texto del informe (`chat-sin-ia.ts`), gratis y con los mismos topes.
 *
 * Sin streaming: el validador necesita la respuesta entera antes de enseñarla.
 * NADA del texto del atleta va a los registros (G-01).
 */

export const maxDuration = 60;

const con = (r: ResultadoDelTurno) => Response.json(r, { status: estadoHttpDelTurno(r) });

export async function POST(request: Request): Promise<Response> {
  if (!peticionDeLaApp(request.headers, request.url)) return Response.json({ ok: false, motivo: "error" }, { status: 403 });
  const peticion = peticionDelChat(await request.json().catch(() => null));
  if (!peticion) return con({ ok: false, motivo: "texto_no_valido" });

  const userId = await getCurrentUserId();
  if (!userId) return Response.json({ ok: false, motivo: "no_es_tuyo" }, { status: 401 });

  // Sin `ANTHROPIC_API_KEY` (o sin el secreto para guardar), la respuesta por reglas, sin IA.
  const secreto = secretoDePrepararCarrera();
  const claude = clienteDelChat();

  return con(await atenderPregunta({ cliente: await createClient(), userId, ...peticion, claude, secreto }));
}
