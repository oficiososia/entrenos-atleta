"use server";

/**
 * La server action de «Mandar a mi reloj». Fina: llama a
 * `POST /api/atleta/publicar` de la app del entrenador con el JWT de SU sesión
 * (`app-del-entrenador.ts`). Lo que se enseña, en `mandar-a-mi-reloj.ts`.
 *
 * Si la respuesta no dice si le llega al reloj (la app del entrenador no pudo
 * leerlo, o es una versión anterior), se completa con la última foto de sus
 * plataformas en NUESTRA base de datos: «Enviado a tu reloj» no se le dice a
 * quien sabemos que tiene Garmin enlazado solo para actividades (24-oct).
 *
 * Nunca lanza ni registra el token: un fallo es `{resultado: "error"}`.
 */

import { llamarAlEntrenador } from "@/lib/intervals-icu/app-del-entrenador";
import { leerRespuesta, type RespuestaMandar } from "@/lib/intervals-icu/mandar-a-mi-reloj";
import { getIntervalsIcuStatus } from "@/lib/intervals-icu/status";

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export async function mandarAMiReloj(desde: string, hasta: string): Promise<RespuestaMandar> {
  if (!ISO.test(desde) || !ISO.test(hasta)) return { resultado: "error" };

  const r = await llamarAlEntrenador("publicar", { desde, hasta }, 45_000);
  if (!r) return { resultado: "error" };
  if (r.status === 429) return { ...leerRespuesta(r.cuerpo), resultado: "limitado" };
  if (r.status < 200 || r.status >= 300) {
    console.error("[mandarAMiReloj] la app del entrenador respondió", r.status);
    return { resultado: "error" };
  }

  const respuesta = leerRespuesta(r.cuerpo);
  if ((respuesta.resultado === "enviado" || respuesta.resultado === "ya-estaba") && !respuesta.reloj) {
    const guardado = await getIntervalsIcuStatus().catch(() => null);
    if (guardado?.reloj) return { ...respuesta, reloj: guardado.reloj };
  }
  return respuesta;
}
