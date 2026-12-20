"use server";

/**
 * La pantalla de consentimientos al entrar (`/consentimientos`). Fina:
 * comprueba la sesión, exige los obligatorios que le faltan y guarda una fila
 * por cada uno (`lib/consentimientos/mis-consentimientos.ts`). La IA es
 * opcional: si se le preguntó, se guarda lo que eligió (sí o no).
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCurrentAthlete } from "@/lib/auth";
import { todayIso } from "@/lib/athlete/agenda";
import { conTutor, leerMisConsentimientos, registrarConsentimiento } from "@/lib/consentimientos/mis-consentimientos";
import { obligatoriosQueFaltan } from "@/lib/consentimientos/textos";
import { createClient } from "@/lib/supabase/server";

export type EstadoAlEntrar = { error: string } | null;

export async function aceptarAlEntrarAction(_previo: EstadoAlEntrar, formData: FormData): Promise<EstadoAlEntrar> {
  const athlete = await getCurrentAthlete();
  if (!athlete) return { error: "Tu sesión ha caducado. Vuelve a entrar." };
  const supabase = await createClient();

  const lectura = await leerMisConsentimientos(supabase, athlete.id);
  if (!lectura.ok) return { error: "No se ha podido guardar. Inténtalo de nuevo." };
  const faltan = obligatoriosQueFaltan(lectura.estado);
  if (faltan.some((t) => formData.get(t) !== "si")) return { error: "Marca las casillas necesarias para seguir." };

  const tutor = conTutor(athlete.birthdate, todayIso());
  for (const tipo of faltan) {
    const r = await registrarConsentimiento(supabase, athlete.id, { tipo, otorgado: true, origen: "nexo", conTutor: tutor });
    if (!r.ok) return { error: "No se ha podido guardar. Inténtalo de nuevo." };
  }
  // La de la IA solo si se le enseñó (no la había contestado nunca).
  if (formData.get("pregunta_ia") === "1") {
    await registrarConsentimiento(supabase, athlete.id, {
      tipo: "ia_salud",
      otorgado: formData.get("ia_salud") === "si",
      origen: "nexo",
      conTutor: tutor,
    });
  }
  // Sin esto el navegador reutiliza la «/» que tenía guardada, la que le
  // mandaba aquí, y vuelve a ver esta pantalla aunque ya haya aceptado.
  revalidatePath("/", "layout");
  redirect("/");
}
