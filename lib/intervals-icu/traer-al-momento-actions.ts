"use server";

/**
 * La server action de «traer al momento»: le pide a la app del entrenador
 * (`POST /api/atleta/traer`, con el JWT de SU sesión, `app-del-entrenador.ts`)
 * lo que ha entrenado estos días. La clave de intervals.icu del entrenador y
 * el secreto de la base solo viven allí. Lo que contesta, en
 * `traer-al-momento.ts`.
 *
 * La llaman `updateAssignmentStatus` (al pulsar «Marcar hecho», antes de
 * marcar), `TraerAhora` (el botón de Actividades) y, al abrir «Hoy», la ruta
 * `/api/actividades/traer` (`TraerAlAbrir`: fuera de la cola de acciones, para
 * no retener las demás). Nunca lanza.
 */

import { revalidatePath } from "next/cache";

import { llamarAlEntrenador } from "@/lib/intervals-icu/app-del-entrenador";
import { hayNuevas, leerRespuestaTraer, type RespuestaTraer } from "@/lib/intervals-icu/traer-al-momento";

export async function traerMisActividades(aMano = false): Promise<RespuestaTraer> {
  // A mano el atleta espera con el botón pulsado: menos margen.
  const r = await llamarAlEntrenador("traer", { aMano: aMano === true }, aMano ? 12_000 : 25_000);
  if (!r) return { resultado: "error" };
  const respuesta = leerRespuestaTraer(r.status, r.cuerpo);
  if (hayNuevas(respuesta)) {
    revalidatePath("/");
    revalidatePath("/calendario");
    revalidatePath("/actividades");
    // La carga (la PMC) vive en Analítica desde el 14-nov.
    revalidatePath("/analitica");
  }
  return respuesta;
}
