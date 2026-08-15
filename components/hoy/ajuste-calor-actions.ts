"use server";

import { unstable_rethrow } from "next/navigation";
import { z } from "zod";

import { requireAthlete } from "@/lib/auth";
import { obtenerCondicionEn, redondearCoordenada } from "@/lib/meteo/open-meteo";
import { calcularWbgt } from "@/lib/meteo/wbgt";

import { evaluarAjusteCalor, type VistaAjusteCalor } from "./ajuste-calor";

/**
 * Ajuste de ritmo por calor para la sesión de CARRERA en foco de «Hoy».
 *
 * `discipline` va como `z.literal("carrera")` — no porque el cliente no se
 * pueda equivocar, sino porque este fichero solo sirve para eso, y así
 * queda escrito en el propio contrato en vez de en un comentario que alguien
 * puede dejar de leer.
 *
 * Coordenadas SIEMPRE en el cuerpo (nunca query string, por privacidad —
 * URLs acaban en logs y en `Referer`) y redondeadas a 2 decimales por el
 * cliente; se redondean TAMBIÉN aquí con la misma función que usa
 * `open-meteo.ts` internamente — cinturón y tirantes, no cuesta nada.
 */
const Entrada = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  discipline: z.literal("carrera"),
  // Opcional: la mayoria de sesiones se prescriben por TIEMPO y no tienen
  // metros, asi que no hay ritmo objetivo. El aviso se da igual.
  ritmoObjetivoSKm: z.number().positive().nullable(),
  // Lo decide el cliente leyendo la estructura de la sesion (esSesionContinua):
  // con mas de un tramo NO se ensenan cifras de ritmo, solo el porcentaje.
  esContinua: z.boolean(),
});

/**
 * NUNCA puede tumbar «Hoy», que es la pantalla principal del atleta. Mismo
 * criterio que `proposeThresholdsToCoach`
 * (`entrenos-online`/`app/(app)/zonas/actions.ts` en este mismo repo): un
 * `try/catch` ancho, `console.warn` con contexto y, para el que llama, un
 * `null` indistinguible de "hoy no toca avisar". `unstable_rethrow` deja
 * pasar redirect/notFound de Next (p. ej. si la sesión caducó a mitad de la
 * llamada) — solo se traga fallos DE VERDAD.
 */
export async function calcularAjusteCalorHoy(
  entrada: unknown,
): Promise<VistaAjusteCalor | null> {
  try {
    await requireAthlete();

    const parseada = Entrada.safeParse(entrada);
    if (!parseada.success) return null;

    const { lat, lon, discipline, ritmoObjetivoSKm, esContinua } = parseada.data;

    const instanteIso = new Date().toISOString();
    const condicion = await obtenerCondicionEn(
      redondearCoordenada(lat),
      redondearCoordenada(lon),
      instanteIso,
    );
    if (!condicion.ok) {
      console.warn(
        "[hoy.ajusteCalor] no se pudo obtener la condición meteorológica:",
        condicion.error,
      );
      return null;
    }
    // La petición funcionó pero no hay dato para esta hora exacta (ver
    // `obtenerCondicionEn`): no es un fallo, simplemente no hay nada que
    // enseñar hoy.
    if (condicion.condicion === null) return null;

    const wbgt = calcularWbgt(condicion.condicion, lat, lon, instanteIso);

    return evaluarAjusteCalor({ discipline, ritmoObjetivoSKm, wbgt, esContinua });
  } catch (e) {
    unstable_rethrow(e);
    console.warn("[hoy.ajusteCalor] excepción inesperada calculando el ajuste por calor:", e);
    return null;
  }
}
