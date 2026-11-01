"use server";

import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";

import { requireAthlete } from "@/lib/auth";
import { MAX_COMPARADOS, MIN_COMPARADOS, type Comparativa } from "@/lib/meteo/comparativa";
import { redondearCoordenada } from "@/lib/meteo/open-meteo";
import { escribirPunto } from "@/lib/meteo/posicion-del-dispositivo";
import { leerComparativa } from "@/lib/meteo/tiempo-del-dia";
import { COOKIE_POSICION_DEL_DISPOSITIVO, VIDA_POSICION_S } from "@/lib/meteo/posicion-del-tiempo";

/**
 * La posición del DISPOSITIVO para el tiempo («usar mi ubicación», concedido
 * una vez): el vigía (`vigia-de-la-ubicacion.tsx`) decide si el atleta está
 * lejos de su localidad guardada y la deja aquí, o la quita al volver.
 *
 * La posición llega en el CUERPO (nunca en la URL: acaban en logs y en
 * `Referer`), ya a 2 decimales, y se vuelve a redondear aquí. Se guarda en una
 * cookie `httpOnly` de corta vida (`VIDA_POSICION_S`) que lee
 * `posicionDelTiempo` (`lib/meteo/posicion-del-tiempo.ts`); Open-Meteo solo
 * se llama desde el servidor. Nunca lanzan: un fallo se loguea y el tiempo
 * sigue con la localidad guardada.
 */
const Punto = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});

export async function usarPosicionDelDispositivo(entrada: unknown): Promise<boolean> {
  try {
    await requireAthlete();
    const p = Punto.safeParse(entrada);
    if (!p.success) return false;
    (await cookies()).set(COOKIE_POSICION_DEL_DISPOSITIVO, escribirPunto(p.data), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: VIDA_POSICION_S,
    });
    return true;
  } catch (e) {
    unstable_rethrow(e);
    console.error("[meteo.usarPosicionDelDispositivo]", e);
    return false;
  }
}

export async function dejarDeUsarPosicionDelDispositivo(): Promise<boolean> {
  try {
    await requireAthlete();
    (await cookies()).delete(COOKIE_POSICION_DEL_DISPOSITIVO);
    return true;
  } catch (e) {
    unstable_rethrow(e);
    console.error("[meteo.dejarDeUsarPosicionDelDispositivo]", e);
    return false;
  }
}

const Comparar = z.object({
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sitios: z
    .array(
      z.object({
        nombre: z.string().trim().min(1).max(120),
        lat: z.number().min(-90).max(90),
        lon: z.number().min(-180).max(180),
      }),
    )
    .min(MIN_COMPARADOS)
    .max(MAX_COMPARADOS),
});

/**
 * La comparativa de una ruta (`/tiempo/comparar`): los sitios llegan en el
 * CUERPO (guardados o buscados), se redondean a 2 decimales y se piden a
 * Open-Meteo en UNA llamada. Nunca lanza: un fallo vuelve `error` y se dice.
 */
export async function compararSitios(
  entrada: unknown,
): Promise<{ estado: "ok"; comparativa: Comparativa } | { estado: "error" }> {
  try {
    await requireAthlete();
    const p = Comparar.safeParse(entrada);
    if (!p.success) return { estado: "error" };
    return await leerComparativa({
      fecha: p.data.fecha,
      sitios: p.data.sitios.map((s) => ({ nombre: s.nombre, lat: redondearCoordenada(s.lat), lon: redondearCoordenada(s.lon) })),
    });
  } catch (e) {
    unstable_rethrow(e);
    console.error("[meteo.compararSitios]", e);
    return { estado: "error" };
  }
}
