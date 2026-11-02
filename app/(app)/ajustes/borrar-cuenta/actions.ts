"use server";

/**
 * «Borrar mi cuenta»: el atleta se borra a sí mismo, POR COMPLETO, con el mismo
 * borrado que «Eliminar atleta» del entrenador (`lib/rgpd/borrado-de-atleta.ts`,
 * espejo del de la app del entrenador; la RPC `rgpd_borrar_atleta` comprueba
 * en SQL que quien llama es él). Después suelta la sesión y lleva a la pantalla
 * final, que vive fuera de `(app)` porque ya no hay atleta.
 */
import { redirect } from "next/navigation";

import { getCurrentAthlete } from "@/lib/auth";
import { borrarAtletaPorCompleto } from "@/lib/rgpd/borrado-de-atleta";
import { confirmacionValida } from "@/lib/rgpd/borrar-mi-cuenta";
import { createClient } from "@/lib/supabase/server";

export type EstadoDelBorrado = { error: string } | null;

export async function borrarMiCuentaAction(_previo: EstadoDelBorrado, formData: FormData): Promise<EstadoDelBorrado> {
  const athlete = await getCurrentAthlete();
  if (!athlete) redirect("/login");

  if (!confirmacionValida(formData.get("confirmacion"))) {
    return { error: "Escribe BORRAR para confirmar." };
  }

  const supabase = await createClient();
  const r = await borrarAtletaPorCompleto(supabase, athlete.id);
  if (!r.ok) {
    return { error: "No se ha podido borrar tu cuenta. Inténtalo más tarde." };
  }

  // Su usuario ya no existe: basta con soltar la sesión de este navegador.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/cuenta-borrada");
}
