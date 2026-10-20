/**
 * El ENVÍO DEL CUESTIONARIO DE ALTA desde `/alta/<código>`, sin sesión: valida
 * con el esquema compartido (`cuestionario.ts`) y llama a la función
 * `enviar_alta` de la BD (SECURITY DEFINER concedida a `anon`, migración
 * `entrenos-online/supabase/migrations/20261020120000_alta_de_atletas.sql`).
 * También `estadoDelCodigo` (`validar_codigo_alta`), para la página.
 *
 * Recibe el cliente para poder probarlo sin red. Lo llaman
 * `app/alta/[codigo]/page.tsx` y `app/alta/[codigo]/actions.ts`.
 */

import { altaDisponible, envioAltaSchema, primerError } from "./cuestionario";

export type EstadoDelCodigo = "vigente" | "enviada" | "caducada" | "usada" | "no_existe";

/** Lo mínimo del cliente de Supabase que hace falta (las dos funciones). */
export interface ClienteRpc {
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message?: string } | null }>;
}

const ESTADOS: readonly EstadoDelCodigo[] = ["vigente", "enviada", "caducada", "usada", "no_existe"];

/** El estado del código; `null` si no se pudo preguntar (sin red, sin migración). */
export async function estadoDelCodigo(supabase: ClienteRpc, codigo: string): Promise<EstadoDelCodigo | null> {
  const { data, error } = await supabase.rpc("validar_codigo_alta", { p_codigo: codigo });
  if (error) return null;
  return ESTADOS.includes(data as EstadoDelCodigo) ? (data as EstadoDelCodigo) : null;
}

export type ResultadoDelEnvio = { ok: true } | { ok: false; error: string; campo?: string };

const MENSAJE: Record<string, string> = {
  caducada: "Este enlace ha caducado. Pide otro a tu entrenador.",
  usada: "Este enlace ya se ha usado. Pide otro a tu entrenador.",
  no_existe: "Este enlace no vale. Pide otro a tu entrenador.",
  ya_enviada: "Ya lo has enviado. Si necesitas cambiar algo, díselo a tu entrenador.",
  version_no_valida: "Recarga la página e inténtalo de nuevo.",
  sin_consentimiento: "Marca la casilla para enviar.",
  datos_no_validos: "Revisa los datos.",
  demasiado_grande: "Hay demasiado texto. Acorta las notas.",
};

export async function enviarAlta(supabase: ClienteRpc, entrada: unknown): Promise<ResultadoDelEnvio> {
  if (!altaDisponible()) return { ok: false, error: "Este enlace aún no está disponible." };
  const v = envioAltaSchema.safeParse(entrada);
  if (!v.success) {
    const e = primerError(v.error);
    return { ok: false, error: e.mensaje, campo: e.campo.replace(/^datos\./, "") };
  }
  const { data, error } = await supabase.rpc("enviar_alta", {
    p_codigo: v.data.codigo,
    p_datos: v.data.datos,
    p_consentimiento: v.data.consentimiento,
    p_version: v.data.version_consentimiento,
  });
  if (error) return { ok: false, error: "No se ha podido enviar. Inténtalo de nuevo." };
  if (data === "enviada") return { ok: true };
  return { ok: false, error: MENSAJE[String(data)] ?? "No se ha podido enviar. Inténtalo de nuevo." };
}
