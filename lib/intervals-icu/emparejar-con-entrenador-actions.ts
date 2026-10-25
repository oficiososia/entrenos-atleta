"use server";

/**
 * La server action de «¿ya me ve mi entrenador?» — el «Ya lo he hecho» del
 * paso «Añade a tu entrenador» del asistente de `/integraciones`. Fina: le pide
 * a la app del entrenador (`POST /api/atleta/emparejar`) que le busque en su
 * lista de intervals.icu y le enlace si encaja. Los textos, en
 * `emparejar-con-entrenador.ts`.
 */

import { revalidatePath } from "next/cache";

import { llamarAlEntrenador } from "@/lib/intervals-icu/app-del-entrenador";
import { leerRespuestaEmparejar, type RespuestaEmparejar } from "@/lib/intervals-icu/emparejar-con-entrenador";

export async function emparejarConMiEntrenador(): Promise<RespuestaEmparejar> {
  const r = await llamarAlEntrenador("emparejar", {}, 20_000);
  if (!r) return { resultado: "error" };
  const respuesta = leerRespuestaEmparejar(r.status, r.cuerpo);
  if (respuesta.resultado === "emparejado" || respuesta.resultado === "ya-emparejado") {
    revalidatePath("/integraciones");
  }
  return respuesta;
}
