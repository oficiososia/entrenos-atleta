"use server";

import { unstable_rethrow } from "next/navigation";
import { z } from "zod";

import { requireAthlete } from "@/lib/auth";
import { redondearCoordenada } from "@/lib/meteo/open-meteo";
import { leerTiempoDelDia } from "@/lib/meteo/tiempo-del-dia";
import { textoDelSitio, type VistaDelTiempo } from "@/lib/meteo/tiempo-de-la-sesion";

/**
 * El tiempo del día DONDE ESTÁ el atleta: lo pide la tarjeta del tiempo
 * (`tarjeta-del-tiempo.tsx`) cuando él toca «Usar dónde estoy». La de la
 * localidad guardada la lee el servidor al pintar la página, sin action.
 *
 * Coordenadas en el CUERPO (nunca en la URL: acaban en logs y en `Referer`),
 * redondeadas a 2 decimales en el cliente y otra vez aquí. Open-Meteo solo se
 * llama desde el servidor: la clave no sale al navegador.
 *
 * Nunca lanza: un fallo vuelve como `{ estado: "error" }` y la tarjeta lo
 * dice. `unstable_rethrow` deja pasar el redirect de una sesión caducada.
 */
const Entrada = z.object({
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});

export async function tiempoDondeEstoy(entrada: unknown): Promise<VistaDelTiempo> {
  try {
    await requireAthlete();
    const p = Entrada.safeParse(entrada);
    if (!p.success) return { estado: "error" };
    return await leerTiempoDelDia({
      fecha: p.data.fecha,
      lat: redondearCoordenada(p.data.lat),
      lon: redondearCoordenada(p.data.lon),
      sitio: textoDelSitio(null),
    });
  } catch (e) {
    unstable_rethrow(e);
    console.error("[meteo.tiempoDondeEstoy]", e);
    return { estado: "error" };
  }
}
