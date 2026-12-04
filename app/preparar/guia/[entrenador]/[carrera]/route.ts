import { connection } from "next/server";

import { respuestaDeLaGuia } from "@/lib/preparacion-carrera/guia-publica";

/**
 * GET `/preparar/guia/<entrenador>/<carrera>` — LA GUÍA DE CARRERA PÚBLICA (la
 * 56 de entrenos-online): el `guia.html` que el entrenador publicó en el
 * bucket `guias`, servido como HTML con su CSP estricta; 404 de verdad si no
 * está. Un `route.ts` y no una página: es un documento ya hecho (con su
 * `<html>` y su CSS) y así el 404 sale con su estado. Todo en
 * `lib/preparacion-carrera/guia-publica.ts`.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ entrenador: string; carrera: string }> }): Promise<Response> {
  // En cada petición, nunca en el prerender del build (Cache Components).
  await connection();
  const { entrenador, carrera } = await params;
  return respuestaDeLaGuia(entrenador, carrera);
}
