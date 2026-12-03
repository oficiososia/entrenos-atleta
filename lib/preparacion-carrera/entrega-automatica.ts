/**
 * «GENERAR Y ENTREGAR AL RECIBIR» desde Nexo (migración 52 de entrenos-online):
 * al guardar una petición pública con el interruptor de su entrenador
 * encendido, se AVISA a la app del entrenador (`POST /api/preparar-carrera/al-recibir`)
 * para que la genere y la entregue en su enlace personal. Lo llama la acción
 * `pedirInformePublico` con `after` (después de responder: la persona ya está en
 * su enlace, que dice «Estoy preparando tu plan…»).
 *
 * El aviso va FIRMADO con el secreto que ya comparten las dos apps
 * (`PREPARAR_CARRERA_DB_SECRET`, `firma-al-recibir.ts`); a la app del
 * entrenador, la de siempre (`ENTRENADOR_APP_URL`, con la de producción por
 * defecto): sin variables nuevas. La base decide si sale sola. Si el aviso no
 * llega (red, la otra app caída), la petición espera en la bandeja del
 * entrenador, como siempre: nunca se pierde. Nunca lanza ni registra nada de la
 * persona (G-01): solo el código de la respuesta.
 */
import "server-only";

import { baseDelEntrenador } from "@/lib/intervals-icu/app-del-entrenador";

import { CABECERA_DE_LA_FIRMA, firmarAlRecibir, RUTA_AL_RECIBIR } from "./firma-al-recibir";
import { secretoDePrepararCarrera } from "./interruptor";

export interface DependenciasDelAviso {
  secreto: string | null;
  base: string;
  ahoraMs: number;
  fetch: typeof fetch;
}

const porDefecto = (): DependenciasDelAviso => ({ secreto: secretoDePrepararCarrera(), base: baseDelEntrenador(), ahoraMs: Date.now(), fetch });

/** Avisa a la app del entrenador. Devuelve lo que contestó (`generando`, el motivo para esperar…) o null si no llegó. */
export async function avisarAlEntrenadorAlRecibir(informeId: string, dep: DependenciasDelAviso = porDefecto()): Promise<string | null> {
  if (!dep.secreto || !/^[0-9a-f-]{36}$/i.test(informeId)) return null;
  try {
    const r = await dep.fetch(`${dep.base.replace(/\/+$/, "")}${RUTA_AL_RECIBIR}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", [CABECERA_DE_LA_FIRMA]: firmarAlRecibir(dep.secreto, informeId, dep.ahoraMs) },
      body: JSON.stringify({ informe_id: informeId }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const cuerpo = (await r.json().catch(() => null)) as { resultado?: unknown } | null;
    const resultado = typeof cuerpo?.resultado === "string" ? cuerpo.resultado : `http_${r.status}`;
    console.info(JSON.stringify({ event: "preparacion.al_recibir", status: r.status, resultado }));
    return resultado;
  } catch (e) {
    console.error("[preparacion.al_recibir] red", e instanceof Error ? e.name : "error");
    return null;
  }
}
