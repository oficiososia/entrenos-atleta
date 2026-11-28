"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import type { EstadoDeMiInforme } from "@/components/preparacion-carrera/formulario-de-mi-informe";
import { requireAthlete } from "@/lib/auth";
import { solicitarMiInforme } from "@/lib/preparacion-carrera/del-atleta";
import { respuestasDelFormulario } from "@/lib/preparacion-carrera/formulario";
import { createClient } from "@/lib/supabase/server";

/**
 * La acción del formulario de «Preparar carrera» (Nexo), fina: autentica, lee
 * las respuestas y se lo pide a su entrenador (`solicitarMiInforme`,
 * `lib/preparacion-carrera/del-atleta.ts`). Nexo no genera: vuelve a la
 * lista, donde sale «Esperando a tu entrenador». No registra el formulario (G-01).
 */

const MENSAJE: Record<string, string> = {
  sin_activar: "Esta función aún no está activada. Vuelve a intentarlo más adelante.",
  respuestas: "Revisa las respuestas.",
  demasiadas: "Has pedido muchos informes hoy. Vuelve a intentarlo mañana.",
  no_es_tuya: "Esa carrera no es tuya.",
  error: "No se ha podido enviar. Vuelve a intentarlo en un rato.",
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function solicitarMiInformeAction(_prev: EstadoDeMiInforme, datos: FormData): Promise<EstadoDeMiInforme> {
  const atleta = await requireAthlete();
  const catalogoId = String(datos.get("catalogo_id") ?? "");
  const carreraId = String(datos.get("carrera_id") ?? "");
  if (!UUID.test(catalogoId) || (carreraId !== "" && !UUID.test(carreraId))) return { error: MENSAJE.error! };
  const { respuestas } = respuestasDelFormulario(datos);
  if (!respuestas) return { error: MENSAJE.respuestas! };
  const r = await solicitarMiInforme(await createClient(), { athleteId: atleta.id, catalogoId, carreraId: carreraId || null, respuestas });
  if (!r.ok) return { error: MENSAJE[r.motivo] ?? MENSAJE.error! };
  revalidatePath("/preparar-carrera");
  redirect("/preparar-carrera");
}
