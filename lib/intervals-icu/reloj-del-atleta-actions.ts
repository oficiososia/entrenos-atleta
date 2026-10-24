"use server";

/**
 * La server action de «¿le llega a mi reloj?» — el «Ya lo he activado» del
 * paso «Activa el envío de entrenos al reloj» del asistente de
 * `/integraciones`. Fina: vuelve a leer sus plataformas en intervals.icu, las
 * guarda, y devuelve lo que se vio. Los textos, en `reloj-del-atleta.ts`.
 *
 * Dos caminos, el mismo orden que usa la app del entrenador para publicarle:
 *  1. Con SU permiso de OAuth: se lee aquí, con su token.
 *  2. Sin él (lo normal hoy): `POST /api/atleta/conexiones` de la app del
 *     entrenador, que lee con la clave del entrenador y guarda la foto.
 *
 * Gasta una petición de su cuota: solo al pulsar, nunca al pintar.
 */

import { revalidatePath } from "next/cache";

import { getCurrentAthlete } from "@/lib/auth";
import { llamarAlEntrenador } from "@/lib/intervals-icu/app-del-entrenador";
import { fetchIcuConnections } from "@/lib/intervals-icu/connections";
import { relojDelAtleta } from "@/lib/intervals-icu/platforms";
import { getIcuToken, saveIcuPlatforms } from "@/lib/intervals-icu/rpc";
import { leerRespuestaComprobar, type RespuestaComprobar } from "@/lib/intervals-icu/reloj-del-atleta";
import { getIntervalsIcuStatus } from "@/lib/intervals-icu/status";

export async function comprobarMiReloj(): Promise<RespuestaComprobar> {
  const athlete = await getCurrentAthlete();
  if (!athlete) return { resultado: "error" };

  const token = await getIcuToken(athlete.id);
  if (token) {
    const status = await getIntervalsIcuStatus();
    if (!status.icuAthleteId) return { resultado: "sin-icu" };
    const r = await fetchIcuConnections({
      icuAthleteId: status.icuAthleteId,
      credential: { kind: "athlete-token", accessToken: token },
    });
    if (!r.ok) return { resultado: r.reason === "rate-limited" ? "limitado" : r.reason === "unauthorized" ? "sin-icu" : "error" };
    await saveIcuPlatforms(athlete.id, r.data.flags as Record<string, boolean>);
    revalidatePath("/integraciones");
    return { resultado: "comprobado", reloj: relojDelAtleta(r.data.flags) };
  }

  const r = await llamarAlEntrenador("conexiones", {}, 20_000);
  if (!r) return { resultado: "error" };
  const respuesta = leerRespuestaComprobar(r.status, r.cuerpo);
  if (respuesta.resultado === "comprobado") revalidatePath("/integraciones");
  return respuesta;
}
