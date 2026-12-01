"use server";

import { revalidatePath } from "next/cache";

import { requireAthlete } from "@/lib/auth";
import { direccionPublica } from "@/lib/direccion-publica";
import { rutaDelAnimador, TEXTO_SIN_ENLACE } from "@/lib/preparacion-carrera/animadores";
import { crearEnlaceParaAnimar, quitarEnlaceParaAnimar } from "@/lib/preparacion-carrera/animadores-queries";
import { createClient } from "@/lib/supabase/server";

/**
 * Las acciones de «Para quien te anima» (F6), finas: el atleta, con SU sesión, crea o
 * quita el enlace de su informe. La base comprueba que el informe es suyo y que está
 * entregado (migración 45 de entrenos-online); la lógica, en
 * `lib/preparacion-carrera/animadores*.ts`. El enlace en claro solo vuelve aquí, una
 * vez, y no se registra.
 */

export type EstadoDelEnlace = { enlace: string; caduca: string } | { error: string } | { quitado: true } | null;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** «crear» (quita el anterior) o «quitar», según el botón (`accion`). `informeId` va atado con `bind`. */
export async function gestionarEnlaceAccion(informeId: string, _prev: EstadoDelEnlace, f: FormData): Promise<EstadoDelEnlace> {
  await requireAthlete();
  if (!UUID.test(informeId)) return { error: TEXTO_SIN_ENLACE.no_es_tuyo };
  const cliente = await createClient();
  if (f.get("accion") === "quitar") {
    const ok = await quitarEnlaceParaAnimar(cliente, informeId);
    revalidatePath(`/informe-carrera/${informeId}/animadores`);
    return ok ? { quitado: true } : { error: "No se ha podido quitar. Prueba otra vez." };
  }
  const r = await crearEnlaceParaAnimar(cliente, informeId);
  if (!r.ok) return { error: TEXTO_SIN_ENLACE[r.motivo] };
  revalidatePath(`/informe-carrera/${informeId}/animadores`);
  return { enlace: `${await direccionPublica()}${rutaDelAnimador(r.ficha)}`, caduca: r.caduca };
}
