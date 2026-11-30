/**
 * LA PÁGINA PÚBLICA de «Preparar carrera» (personas SIN cuenta), en el
 * servidor: el interruptor, el entrenador al que va la petición y las
 * llamadas del ENLACE PERSONAL (ver el estado y el plan, descargar, quitar la
 * D-7, darse de baja de «Avisos de Nexo», borrar todo) y de la baja en un
 * toque. Habla con las RPC de las migraciones 24, 25 y 41 (el formulario sin
 * correo) de entrenos-online con el secreto `preparar_carrera`
 * (`PREPARAR_CARRERA_DB_SECRET`) y el cliente SIN sesión. El enlace personal
 * no se puede recuperar ni rotar: no hay correo al que mandar otro.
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

import { informeDeFila, RPC_PREPARAR, type InformeDeCarrera, type RespuestasDelFormulario } from "./modelo";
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
 * nunca en el prerender del build. Por eso cada página de `app/preparar/`
 * exporta `instant = false` (Next 16, cacheComponents; QA 30-nov: «uncached
 * data … `connection()` outside of <Suspense>»): BLOQUEA a propósito; con un
 * `<Suspense>` o un `loading.tsx` el 404 llegaría dentro de un 200.
 */
export async function exigirPaginaPublica(): Promise<ConfiguracionPublica> {
  await connection();
  const c = configuracionPublica();
  if (!c) notFound();
  return c;
}

/* ── El enlace personal ───────────────────────────────────────────────── */

/** En qué está su petición, para la cabecera del enlace personal. */
export type EstadoDeLaPeticion = "pendiente" | "listo" | "rechazado";

export interface LoQueTenemos {
  peticionId: string;
  /** null = no dejó correo (la base no enseña el relleno `.invalid`). */
  email: string | null;
  /** Pidió el aviso por correo (hoy no se enseña: VALIDACION-DATOS §12.2). */
  avisoPorCorreo: boolean;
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
  estado: EstadoDeLaPeticion;
  /** El motivo corto del entrenador si no pudo hacerlo (D12; validado en la base). */
  rechazoMotivo: string | null;
  entregadoAt: string | null;
  /** Lo que devolvió la base, tal cual (la descarga, RGPD art. 20). */
  crudo: Record<string, unknown>;
}

/**
 * Listo = el entrenador entregó (la fila está `listo` y trae el plan);
 * rechazado = lo rechazó y no hay nada entregado; si no, pendiente. Puro.
 */
export function estadoDeLaPeticion(i: Record<string, unknown> | null | undefined): EstadoDeLaPeticion {
  if (!i) return "pendiente";
  const cifras = i.cifras as { plan?: unknown } | null | undefined;
  if (i.estado === "listo" && cifras?.plan) return "listo";
  if (typeof i.rechazado_at === "string" && i.rechazado_at !== "") return "rechazado";
  return "pendiente";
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
    email: typeof p.email === "string" && p.email !== "" ? p.email : null,
    avisoPorCorreo: p.aviso_por_correo === true,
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
    estado: estadoDeLaPeticion(i),
    rechazoMotivo: i && typeof i.rechazo_motivo === "string" && i.rechazo_motivo !== "" ? i.rechazo_motivo : null,
    entregadoAt: i && typeof i.entregado_at === "string" ? i.entregado_at : null,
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
