/**
 * LA PÁGINA PÚBLICA de «Preparar carrera» (personas SIN cuenta), en el
 * servidor: el interruptor, el entrenador al que va la petición y las
 * llamadas del ENLACE PERSONAL (ver, descargar, quitar la D-7, baja comercial,
 * borrar todo, pedir otro enlace) y de la baja en un toque. Habla con las RPC
 * de las migraciones 24 y 25 de entrenos-online con el secreto
 * `preparar_carrera` (`PREPARAR_CARRERA_DB_SECRET`) y el cliente SIN sesión.
 *
 * APAGADA: sin `PREPARAR_CARRERA_PUBLICO=1`, sin secreto o sin
 * `PREPARAR_CARRERA_ENTRENADOR_ID` (el uuid del entrenador dueño de la página),
 * todas las rutas de `app/preparar/` dan 404 (`exigirPaginaPublica`). La base
 * tiene su propio interruptor (`formulario_publico_activo`). No registra
 * correos, fichas ni respuestas (G-01).
 */
import "server-only";

import { notFound } from "next/navigation";
import { connection } from "next/server";

import { TEXTO_BAJA_COMERCIAL } from "@/lib/consentimientos/textos";
import { CONTACTO_DATOS, RESPONSABLE_NOMBRE } from "@/lib/legal/titular";

import { generarInforme } from "./generar";
import { informeDeFila, RPC_PREPARAR, type InformeDeCarrera, type RespuestasDelFormulario } from "./modelo";
import { leerEntornoDeLaCarrera, leerEntradaPorClave } from "./catalogo-queries";
import { costeDeLaProsa, redactorDeNexo } from "./redactar-con-ia";
import { formularioPublicoEncendido, secretoDePrepararCarrera, type RpcDelFormulario } from "./solicitud-publica";

export interface ConfiguracionPublica {
  secreto: string;
  entrenador: string;
  responsable: string;
  contacto: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const FICHA = /^[0-9a-f]{64}$/;

/** La configuración si la página está encendida en ESTE servidor; null si no (falla cerrada). */
export function configuracionPublica(env: Record<string, string | undefined> = process.env): ConfiguracionPublica | null {
  if (!formularioPublicoEncendido(env)) return null;
  const secreto = secretoDePrepararCarrera(env);
  const entrenador = env.PREPARAR_CARRERA_ENTRENADOR_ID?.trim() ?? "";
  if (!secreto || !UUID.test(entrenador)) return null;
  return { secreto, entrenador, responsable: RESPONSABLE_NOMBRE, contacto: CONTACTO_DATOS };
}

/**
 * En cada página, acción y ruta de `app/preparar/`: apagada → 404, sin decir
 * que existe. `connection()` primero: el interruptor se lee en CADA petición,
 * nunca en el prerender del build.
 */
export async function exigirPaginaPublica(): Promise<ConfiguracionPublica> {
  await connection();
  const c = configuracionPublica();
  if (!c) notFound();
  return c;
}

/* ── El enlace personal ───────────────────────────────────────────────── */

export interface LoQueTenemos {
  peticionId: string;
  email: string;
  tramoEdad: string;
  actualizarD7: boolean;
  respuestas: RespuestasDelFormulario;
  fechaCarrera: string | null;
  pedidaAt: string;
  confirmadaAt: string | null;
  carrera: { clave: string; nombre: string; edicion: number; ciudad: string | null } | null;
  casillas: Array<{ tipo: string; version: string; otorgado: boolean; texto: string; marcada_at: string; confirmada_at: string | null }>;
  listaComercial: boolean;
  informe: InformeDeCarrera | null;
  /** Lo que devolvió la base, tal cual (la descarga, RGPD art. 20). */
  crudo: Record<string, unknown>;
}

export async function verLoQueTenemos(cliente: RpcDelFormulario, secreto: string, ficha: string): Promise<LoQueTenemos | null> {
  if (!FICHA.test(ficha)) return null;
  const { data, error } = await cliente.rpc(RPC_PREPARAR.ver, { p_secreto: secreto, p_ficha: ficha });
  if (error || !data || typeof data !== "object") {
    if (error) console.error("[preparacion.ver]", error.code ?? "");
    return null;
  }
  const r = data as Record<string, Record<string, unknown> | unknown>;
  const p = (r.peticion ?? {}) as Record<string, unknown>;
  const i = r.informe as Record<string, unknown> | null;
  return {
    peticionId: String(p.peticion_id ?? ""),
    email: String(p.email ?? ""),
    tramoEdad: String(p.tramo_edad ?? ""),
    actualizarD7: p.actualizar_d7 === true,
    respuestas: (p.respuestas ?? {}) as RespuestasDelFormulario,
    fechaCarrera: typeof p.fecha_carrera === "string" ? p.fecha_carrera : null,
    pedidaAt: String(p.pedida_at ?? ""),
    confirmadaAt: typeof p.confirmada_at === "string" ? p.confirmada_at : null,
    carrera: (r.carrera as LoQueTenemos["carrera"]) ?? null,
    casillas: Array.isArray(r.casillas) ? (r.casillas as LoQueTenemos["casillas"]) : [],
    listaComercial: r.lista_comercial === true,
    informe: i ? informeDeFila({ ...i, id: i.informe_id, peticion_id: p.peticion_id, fecha_carrera: p.fecha_carrera }) : null,
    crudo: r as Record<string, unknown>,
  };
}

async function booleana(cliente: RpcDelFormulario, fn: string, args: Record<string, unknown>): Promise<boolean> {
  const { data, error } = await cliente.rpc(fn, args);
  if (error) console.error(`[preparacion.${fn}]`, error.code ?? "");
  return data === true;
}

export const quitarLaD7 = (c: RpcDelFormulario, secreto: string, ficha: string) => booleana(c, RPC_PREPARAR.sinD7, { p_secreto: secreto, p_ficha: ficha });

export const borrarTodo = (c: RpcDelFormulario, secreto: string, ficha: string) => booleana(c, RPC_PREPARAR.borrar, { p_secreto: secreto, p_ficha: ficha });

export const bajaComercialDesdeElEnlace = (c: RpcDelFormulario, secreto: string, ficha: string) =>
  booleana(c, RPC_PREPARAR.bajaComercial, { p_secreto: secreto, p_ficha: ficha, p_texto: TEXTO_BAJA_COMERCIAL });

export const bajaEnUnToque = (c: RpcDelFormulario, secreto: string, ficha: string) => booleana(c, RPC_PREPARAR.bajaDestinatario, { p_secreto: secreto, p_ficha: ficha });

/** Una ficha nueva del enlace personal (la anterior deja de valer). */
export async function nuevaFichaDelEnlace(c: RpcDelFormulario, secreto: string, peticionId: string): Promise<string | null> {
  if (!UUID.test(peticionId)) return null;
  const { data, error } = await c.rpc(RPC_PREPARAR.nuevaFicha, { p_secreto: secreto, p_peticion_id: peticionId });
  if (error) console.error("[preparacion.nueva_ficha]", error.code ?? "");
  return typeof data === "string" ? data : null;
}

export const registrarEnvio = (c: RpcDelFormulario, secreto: string, tipo: string, peticionId: string | null, destinatarioId: string | null = null) =>
  booleana(c, RPC_PREPARAR.registrarEnvio, { p_secreto: secreto, p_tipo: tipo, p_peticion_id: peticionId, p_destinatario_id: destinatarioId });

/**
 * Tras confirmar: genera el informe de la petición (versión 1) con lo que la
 * base devuelve del enlace personal. La catalogación va por la `clave` de la
 * carrera (la base no da su id a quien no tiene sesión).
 */
export async function generarInformeDeLaPeticion(
  cliente: RpcDelFormulario & { from: (t: string) => unknown },
  secreto: string,
  fichaDerechos: string,
  hoy: string,
): Promise<{ ok: boolean }> {
  const t = await verLoQueTenemos(cliente, secreto, fichaDerechos);
  if (!t?.informe || !t.carrera) return { ok: false };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const entrada = await leerEntradaPorClave(cliente as any, t.carrera.clave, t.fechaCarrera ?? hoy);
  // El entorno de OSM se lee como la ficha: sin sesión, solo el de las carreras visibles.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const entorno = entrada.ok && entrada.datos ? await leerEntornoDeLaCarrera(cliente as any, entrada.datos.id) : null;
  const r = await generarInforme(
    {
      informeId: t.informe.id,
      version: t.informe.version,
      carrera: entrada.ok ? entrada.datos : null,
      respuestas: t.respuestas,
      adulto: t.tramoEdad === "18_o_mas",
      hoy,
      prevision: null,
      regeneracion: false,
      entorno: entorno?.ok ? entorno.datos : null,
    },
    { cliente, secreto, redactor: redactorDeNexo(), coste: costeDeLaProsa },
  );
  return { ok: r.ok };
}
