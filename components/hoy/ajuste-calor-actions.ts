"use server";

import { unstable_rethrow } from "next/navigation";
import { z } from "zod";

import { requireAthlete } from "@/lib/auth";
import { obtenerCondicionEn, redondearCoordenada } from "@/lib/meteo/open-meteo";
import { posicionDelTiempo } from "@/lib/meteo/posicion-del-tiempo";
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
 * DE DÓNDE ES EL CALOR (1-nov-2026). Del MISMO sitio que el tiempo de «Hoy»:
 * `posicionDelTiempo()` — la posición del dispositivo SOLO si el atleta activó
 * «Usar mi ubicación» en este dispositivo (la deja el vigía, sin diálogo, en
 * una cookie ya a 2 decimales) y, si no, su sitio PRINCIPAL guardado. Antes el
 * banner pedía el GPS él solo al montar «Hoy», sin botón y saltándose esa
 * preferencia: el permiso del navegador saltaba con solo abrir la pantalla.
 * Ahora el cliente no manda coordenadas ni toca la geolocalización. Sin sitios
 * guardados no hay tiempo, y tampoco ajuste por calor.
 */
const Entrada = z.object({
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

    const { discipline, ritmoObjetivoSKm, esContinua } = parseada.data;

    const posicion = await posicionDelTiempo();
    if (!posicion) return null;
    const lat = redondearCoordenada(posicion.lat);
    const lon = redondearCoordenada(posicion.lon);

    const instanteIso = new Date().toISOString();
    const condicion = await obtenerCondicionEn(lat, lon, instanteIso);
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
