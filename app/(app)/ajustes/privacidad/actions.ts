"use server";

/**
 * Ajustes › Privacidad y consentimientos: dar o RETIRAR uno. Fina: sesión,
 * validación (`leerCambio`) y una fila nueva (`registrarConsentimiento`,
 * lib/consentimientos/mis-consentimientos.ts). Los términos no se retiran
 * aquí: sin ellos no hay servicio (para irse, «Borrar mi cuenta»).
 */
import { revalidatePath } from "next/cache";

import { getCurrentAthlete } from "@/lib/auth";
import { todayIso } from "@/lib/athlete/agenda";
import { conTutor, leerCambio, registrarConsentimiento } from "@/lib/consentimientos/mis-consentimientos";
import { createClient } from "@/lib/supabase/server";

export type ResultadoDelCambio = { ok: true } | { ok: false; error: string };

export async function cambiarConsentimientoAction(tipo: string, otorgado: "si" | "no"): Promise<ResultadoDelCambio> {
  const athlete = await getCurrentAthlete();
  if (!athlete) return { ok: false, error: "Tu sesión ha caducado. Vuelve a entrar." };
  const cambio = leerCambio(tipo, otorgado);
  if (!cambio || (cambio.tipo === "terminos" && !cambio.otorgado)) return { ok: false, error: "Ese cambio no se puede hacer aquí." };

  const r = await registrarConsentimiento(await createClient(), athlete.id, {
    ...cambio,
    origen: "ajustes",
    conTutor: conTutor(athlete.birthdate, todayIso()),
  });
  if (!r.ok) return { ok: false, error: "No se ha podido guardar. Inténtalo de nuevo." };
  revalidatePath("/ajustes/privacidad");
  revalidatePath("/ajustes");
  return { ok: true };
}
