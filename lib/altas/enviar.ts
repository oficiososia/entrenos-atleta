/**
 * El ENVÍO DEL CUESTIONARIO DE ALTA desde `/alta/<código>`, sin sesión: valida
 * con el esquema compartido (`cuestionario.ts`) y llama a la función
 * `enviar_alta` de la BD (SECURITY DEFINER concedida a `anon`, migración
 * `entrenos-online/supabase/migrations/20261020120000_alta_de_atletas.sql`).
 * También `estadoDelCodigo` (`validar_codigo_alta`) y `esDeGrupo`
 * (`alta_es_de_grupo`, migración `20261024200000_alta_en_grupo_manda_el_grupo`),
 * para la página: al atleta de un grupo no se le preguntan días, gimnasio ni
 * piscina (los pone el grupo), y su envío se valida con el esquema de grupo,
 * que los ignora.
 *
 * Recibe el cliente para poder probarlo sin red. Lo llaman
 * `app/alta/[codigo]/page.tsx` y `app/alta/[codigo]/actions.ts`.
 */

import { altaDisponible, esquemaDelEnvio, primerError } from "./cuestionario";
import { VERSIONES, textoDe, type TipoDeConsentimiento } from "@/lib/consentimientos/textos";

export type EstadoDelCodigo = "vigente" | "enviada" | "caducada" | "usada" | "revocada" | "no_existe";

/** Lo mínimo del cliente de Supabase que hace falta (las dos funciones). */
export interface ClienteRpc {
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message?: string; code?: string } | null }>;
}

const ESTADOS: readonly EstadoDelCodigo[] = ["vigente", "enviada", "caducada", "usada", "revocada", "no_existe"];

/** El estado del código; `null` si no se pudo preguntar (sin red, sin migración). */
export async function estadoDelCodigo(supabase: ClienteRpc, codigo: string): Promise<EstadoDelCodigo | null> {
  const { data, error } = await supabase.rpc("validar_codigo_alta", { p_codigo: codigo });
  if (error) return null;
  return ESTADOS.includes(data as EstadoDelCodigo) ? (data as EstadoDelCodigo) : null;
}

/**
 * Si el atleta de este enlace es de un GRUPO (enlace de grupo, enlace con
 * grupo o «para completar» de una ficha de un grupo); `null` si no se pudo
 * preguntar.
 */
export async function esDeGrupo(supabase: ClienteRpc, codigo: string): Promise<boolean | null> {
  const { data, error } = await supabase.rpc("alta_es_de_grupo", { p_codigo: codigo });
  if (error || typeof data !== "boolean") return null;
  return data;
}

/** Lo que un enlace «para completar» enseña ya rellenado (de la ficha que completa). */
export interface PrecargaParaCompletar {
  first_name: string;
  last_name: string;
  email: string;
}

/**
 * Nombre, apellidos y email de la ficha, si el código es un enlace «para
 * completar» vigente (`datos_para_completar`); `null` en cualquier otro caso
 * (un enlace normal, de grupo, o si la base no responde: el formulario sale vacío).
 */
export async function precargaParaCompletar(supabase: ClienteRpc, codigo: string): Promise<PrecargaParaCompletar | null> {
  const { data, error } = await supabase.rpc("datos_para_completar", { p_codigo: codigo });
  if (error || !data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  const texto = (v: unknown) => (typeof v === "string" ? v : "");
  return { first_name: texto(d.first_name), last_name: texto(d.last_name), email: texto(d.email) };
}

export type ResultadoDelEnvio = { ok: true } | { ok: false; error: string; campo?: string };

const MENSAJE: Record<string, string> = {
  caducada: "Este enlace ha caducado. Pide otro a tu entrenador.",
  usada: "Este enlace ya se ha usado. Pide otro a tu entrenador.",
  no_existe: "Este enlace no vale. Pide otro a tu entrenador.",
  revocada: "Este enlace ya no vale. Pide otro a tu entrenador.",
  ya_enviada: "Ya lo has enviado. Si necesitas cambiar algo, díselo a tu entrenador.",
  version_no_valida: "Recarga la página e inténtalo de nuevo.",
  sin_consentimiento: "Marca la casilla para enviar.",
  sin_terminos: "Acepta los términos y la privacidad para enviar.",
  datos_no_validos: "Revisa los datos.",
  demasiado_grande: "Hay demasiado texto. Acorta las notas.",
};

export async function enviarAlta(supabase: ClienteRpc, entrada: unknown): Promise<ResultadoDelEnvio> {
  if (!altaDisponible()) return { ok: false, error: "Este enlace aún no está disponible." };
  const codigo = (entrada as { codigo?: unknown } | null)?.codigo;
  // El servidor decide si es de grupo (no el formulario): sin saberlo no se envía.
  const deGrupo = typeof codigo === "string" ? await esDeGrupo(supabase, codigo.trim().toLowerCase()) : false;
  if (deGrupo === null) return { ok: false, error: "No se ha podido enviar. Inténtalo de nuevo." };
  const v = esquemaDelEnvio(deGrupo).safeParse(entrada);
  if (!v.success) {
    const e = primerError(v.error);
    return { ok: false, error: e.mensaje, campo: e.campo.replace(/^datos\./, "") };
  }
  const base = {
    p_codigo: v.data.codigo,
    p_datos: v.data.datos,
    p_consentimiento: v.data.consentimiento,
    p_version: v.data.version_consentimiento,
  };
  let { data, error } = await supabase.rpc("enviar_alta", {
    ...base,
    p_consentimientos: consentimientosDelAlta(v.data.datos.tutor != null, v.data.ia_salud),
  });
  // Sin la migración 20261110100000 (la de 5 argumentos no existe): la de
  // antes, que guarda solo el «sí» de salud. Los términos y la IA se le
  // pedirán al entrar en Nexo.
  if (error?.code === "PGRST202") ({ data, error } = await supabase.rpc("enviar_alta", base));
  if (error) return { ok: false, error: "No se ha podido enviar. Inténtalo de nuevo." };
  if (data === "enviada") return { ok: true };
  return { ok: false, error: MENSAJE[String(data)] ?? "No se ha podido enviar. Inténtalo de nuevo." };
}

/**
 * Las tres casillas del alta como las guarda `enviar_alta` (tabla
 * `consentimientos`): tipo, versión, sí/no y el TEXTO literal que vio
 * (`lib/consentimientos/textos.ts`, con tutor si es menor). Términos y salud
 * llegan en «sí» (el esquema no deja enviar sin ellas); la IA, lo que eligió.
 */
export function consentimientosDelAlta(conTutor: boolean, iaSalud: boolean) {
  const fila = (tipo: TipoDeConsentimiento, otorgado: boolean) => ({
    tipo,
    version: VERSIONES[tipo],
    otorgado,
    texto: textoDe(tipo, conTutor),
  });
  return [fila("terminos", true), fila("salud", true), fila("ia_salud", iaSalud)];
}
