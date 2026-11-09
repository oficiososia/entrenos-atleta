"use server";

/**
 * TEMPORAL — «Mandar una mejora» (QUITAR-SUGERENCIAS.md). Fina: comprueba la
 * sesión, valida (`lib/sugerencias/sugerencias.ts`) y guarda
 * (`lib/sugerencias/sugerencias-queries.ts`). El límite de 10 al día lo
 * aplica la base (trigger de `nexo_sugerencias`), aquí solo se traduce.
 */
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";

import { getCurrentAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { MENSAJE_DE_FALLO, validarSugerencia } from "@/lib/sugerencias/sugerencias";
import { guardarSugerencia } from "@/lib/sugerencias/sugerencias-queries";

export type EstadoDeLaMejora =
  | { ok: true; enviadaEn: number }
  | { ok: false; error: string; campo?: "tipo" | "texto" }
  | null;

export async function mandarMejoraAction(_previo: EstadoDeLaMejora, formData: FormData): Promise<EstadoDeLaMejora> {
  const athlete = await getCurrentAthlete();
  if (!athlete) return { ok: false, error: "Tu sesión ha caducado. Vuelve a entrar." };

  const v = validarSugerencia({
    tipo: formData.get("tipo"),
    texto: formData.get("texto"),
    pantalla: formData.get("pantalla"),
    desde: formData.get("desde"),
    userAgent: (await headers()).get("user-agent"),
  });
  if (!v.ok) return { ok: false, error: v.error, campo: v.campo };

  const supabase = await createClient();
  const r = await guardarSugerencia(supabase, athlete.id, v.datos);
  if (!r.ok) return { ok: false, error: MENSAJE_DE_FALLO[r.fallo] };

  revalidatePath("/ajustes/mejora");
  return { ok: true, enviadaEn: Date.now() };
}
