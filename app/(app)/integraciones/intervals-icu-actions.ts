"use server";

/**
 * Acciones de la tarjeta «Entrenos en tu reloj».
 *
 * Finas: sesión, delegan en `lib/intervals-icu/` y devuelven un mensaje ya
 * redactado para el atleta (que aquí se le habla de tú).
 *
 * Comprobar es un botón y no algo automático al abrir ajustes: su API tiene
 * cuota por usuario y día, y una pantalla que se refresca sola se la gasta sin
 * que nadie lo haya pedido.
 */

import { revalidatePath } from "next/cache";

import { getCurrentAthlete } from "@/lib/auth";
import { fetchIcuConnections } from "@/lib/intervals-icu/connections";
import { disconnectIcu, getIcuToken, saveIcuPlatforms } from "@/lib/intervals-icu/rpc";
import { getIntervalsIcuStatus } from "@/lib/intervals-icu/status";

export interface AccionResult {
  ok: boolean;
  message: string;
}

/** Vuelve a preguntarle a intervals.icu qué tienes enlazado ahora mismo. */
export async function comprobarConexionesIcu(): Promise<AccionResult> {
  const athlete = await getCurrentAthlete();
  if (!athlete) return { ok: false, message: "Inicia sesión para comprobarlo." };

  const status = await getIntervalsIcuStatus();
  if (!status.icuAthleteId) {
    return { ok: false, message: "Todavía no has conectado tu cuenta de intervals.icu." };
  }

  // Sin permiso tuyo no hay forma de preguntar: esta app no tiene ninguna clave
  // de intervals.icu propia, y es lo correcto — los datos son tuyos.
  const token = await getIcuToken(athlete.id);
  if (!token) {
    return {
      ok: false,
      message:
        "Para comprobarlo hace falta que conectes tu cuenta de intervals.icu desde aquí.",
    };
  }

  const result = await fetchIcuConnections({
    icuAthleteId: status.icuAthleteId,
    credential: { kind: "athlete-token", accessToken: token },
  });
  if (!result.ok) return { ok: false, message: result.message };

  await saveIcuPlatforms(athlete.id, result.data.flags as Record<string, boolean>);
  revalidatePath("/integraciones");

  const estado = result.data.estado;
  if (estado.llegaAlDispositivo) {
    return {
      ok: true,
      message: `Listo: tus entrenos bajan a ${estado.destinosDelPlan
        .map((p) => p.label)
        .join(", ")}.`,
    };
  }
  return {
    ok: true,
    message:
      "Comprobado: no tienes ningún reloj enlazado en intervals.icu, así que los entrenos se quedan en el calendario.",
  };
}

/** Retira el permiso que le diste a esta app. */
export async function desconectarIcu(): Promise<AccionResult> {
  const athlete = await getCurrentAthlete();
  if (!athlete) return { ok: false, message: "Inicia sesión." };

  const result = await disconnectIcu(athlete.id);
  if (!result.ok) return { ok: false, message: "No se ha podido desconectar." };

  revalidatePath("/integraciones");
  return {
    ok: true,
    message:
      "Permiso retirado. Tu entrenador podrá seguir publicándote si le has aceptado como entrenador en intervals.icu.",
  };
}
