/**
 * LA PÁGINA PÚBLICA de «Preparar carrera» (personas SIN cuenta), en el
 * servidor: el interruptor del formulario de cada entrenador y las llamadas
 * del ENLACE PERSONAL (ver el estado y el plan, descargar, quitar la D-7,
 * darse de baja de «Avisos de Nexo», borrar todo) y de la baja en un toque.
 * Habla con las RPC de las migraciones 24, 25, 41 (el formulario sin correo)
 * y 49 (por entrenador) de entrenos-online con el secreto `preparar_carrera`
 * (`PREPARAR_CARRERA_DB_SECRET`) y el cliente SIN sesión. El enlace personal
 * no se puede recuperar ni rotar: no hay correo al que mandar otro.
 *
 * EL INTERRUPTOR ES DE LA BASE, de cada entrenador (la 49:
 * `formularios_publicos.activo`, con su encargo vigente). El formulario vive
 * en `/preparar/<entrenador>/<carrera>`: dirección desconocida o apagada → 404
 * (`exigirFormularioDelEntrenador`). Las rutas de la ficha (`mis-datos`,
 * `baja`, `informe`) y las fijas (`condiciones`, `borrado`) solo piden el
 * secreto (`exigirPaginaPublica`): la ficha ya sabe de qué entrenador es, y
 * apagar el formulario no le quita a nadie sus derechos sobre lo que pidió.
 * Sin secreto, todo 404. No registra correos, fichas ni respuestas (G-01).
 */
import "server-only";

import { notFound } from "next/navigation";
import { connection } from "next/server";

import { TEXTO_BAJA_COMERCIAL } from "@/lib/consentimientos/textos";
import { nombreLegibleDelEntrenador } from "@/lib/athlete/nombre-del-entrenador";
import { CONTACTO_DATOS } from "@/lib/legal/titular";

import { descifrarAvisoListo } from "./aviso-listo";
import { FORMA_DEL_ENTRENADOR, informeDeFila, RPC_PREPARAR, type InformeDeCarrera, type RespuestasDelFormulario } from "./modelo";
import { FICHA } from "./interruptor";
import { secretoDePrepararCarrera, type RpcDelFormulario } from "./solicitud-publica";

export interface ConfiguracionPublica {
  secreto: string;
  contacto: string;
}

/**
 * La de un formulario encendido: con la DIRECCIÓN del entrenador (nunca su
 * uuid) y su NOMBRE, de la base (`informe_publico_formulario`, la 50): el que
 * firma la portada, figura como responsable y va en el texto de las casillas.
 */
export interface FormularioDelEntrenador extends ConfiguracionPublica {
  entrenador: string;
  responsable: string;
  /**
   * (52) Su «Generar y entregar al recibir» está encendido: la página enseña la
   * primera capa que dice que el plan puede llegar sin que él lo revise.
   */
  entregaAutomatica: boolean;
  /** (55) …y con RETRASO: la primera capa dice «a la hora que te decimos al pedirlo». */
  conRetraso: boolean;
}

/** La forma de la ficha: la de `interruptor.ts` (la puerta del proxy), UN sitio. */
export { FICHA };

/** La configuración si el servidor tiene el secreto de la base; null si no (falla cerrada). */
export function configuracionPublica(env: Record<string, string | undefined> = process.env): ConfiguracionPublica | null {
  const secreto = secretoDePrepararCarrera(env);
  if (!secreto) return null;
  return { secreto, contacto: CONTACTO_DATOS };
}

/**
 * El formulario de esta dirección: el NOMBRE de su entrenador si está
 * encendido (`informe_publico_formulario`, la 50: la regla del interruptor es
 * la de la 49); `null` si está apagado, no existe o no tiene un nombre legible.
 * Una forma que no vale ni llega a preguntar. Si la llamada falla (p. ej. la
 * base aún sin la 50), `null`: falla cerrada.
 */
export async function formularioEncendido(cliente: RpcDelFormulario, secreto: string, entrenador: string): Promise<{ nombre: string; entregaAutomatica: boolean; conRetraso: boolean } | null> {
  if (!FORMA_DEL_ENTRENADOR.test(entrenador)) return null;
  const { data, error } = await cliente.rpc(RPC_PREPARAR.formulario, { p_secreto: secreto, p_entrenador: entrenador });
  if (error) console.error("[preparacion.formulario]", error.code ?? "");
  const nombre = data && typeof data === "object" ? nombreLegibleDelEntrenador((data as { nombre?: unknown }).nombre as string | null) : null;
  // (52) Sin la 52 no viene: apagado (la primera capa de siempre).
  // (55) Sin la 55 no viene el retraso: al momento (la capa de la 52).
  const d = (data ?? {}) as { entrega_automatica?: unknown; retraso_min?: unknown };
  const entregaAutomatica = d.entrega_automatica === true;
  return nombre ? { nombre, entregaAutomatica, conRetraso: entregaAutomatica && typeof d.retraso_min === "number" && d.retraso_min > 0 } : null;
}

/**
 * El nombre del entrenador de UNA petición (su enlace personal: `mis-datos`,
 * `baja`), de la base (`peticion_informe_entrenador`, la 50); `null` si no se
 * sabe (ficha mala, base sin la 50): entonces la página dice «tu entrenador».
 */
export async function entrenadorDeLaFicha(cliente: RpcDelFormulario, secreto: string, ficha: string): Promise<string | null> {
  if (!FICHA.test(ficha)) return null;
  const { data, error } = await cliente.rpc(RPC_PREPARAR.entrenadorDeLaFicha, { p_secreto: secreto, p_ficha: ficha });
  if (error) console.error("[preparacion.entrenadorDeLaFicha]", error.code ?? "");
  return typeof data === "string" ? nombreLegibleDelEntrenador(data) : null;
}

/**
 * En las páginas, acciones y rutas de `app/preparar/` que no son de un
 * entrenador (la ficha, las condiciones, el borrado): sin secreto → 404, sin
 * decir que existe. `connection()` primero: se lee en CADA petición, nunca en
 * el prerender del build. Por eso cada página de `app/preparar/` exporta
 * `instant = false` (Next 16, cacheComponents; QA 30-nov: «uncached data …
 * `connection()` outside of <Suspense>»): BLOQUEA a propósito; con un
 * `<Suspense>` o un `loading.tsx` el 404 llegaría dentro de un 200.
 */
export async function exigirPaginaPublica(): Promise<ConfiguracionPublica> {
  await connection();
  const c = configuracionPublica();
  if (!c) notFound();
  return c;
}

/** El formulario de `/preparar/<entrenador>/…`: además del secreto, su interruptor en la base. Apagado o desconocido → 404. */
export async function exigirFormularioDelEntrenador(cliente: RpcDelFormulario, entrenador: string): Promise<FormularioDelEntrenador> {
  const c = await exigirPaginaPublica();
  const f = await formularioEncendido(cliente, c.secreto, entrenador);
  if (!f) notFound();
  return { ...c, entrenador, responsable: f.nombre, entregaAutomatica: f.entregaAutomatica, conRetraso: f.conRetraso };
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
  /** (52) Se está generando sola («Generar y entregar al recibir»): «Estoy preparando tu plan…». */
  preparando: boolean;
  /** (55) Cuándo estará (la entrega con retraso): «Tu plan estará listo hacia las HH:MM». null = sin hora. */
  listoHacia: string | null;
  /** (55) El correo al que le avisaremos cuando esté listo (descifrado aquí; la base solo lo tiene cifrado). null = sin aviso. */
  avisoListo: string | null;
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
  // (55) El aviso viene cifrado: aquí se descifra (para enseñarle a qué correo va y para su descarga, en claro).
  const avisoListo = typeof p.aviso_listo === "string" ? (descifrarAvisoListo(secreto, p.aviso_listo)?.email ?? null) : null;
  const crudo = { ...r, peticion: { ...p, aviso_listo: avisoListo } } as Record<string, unknown>;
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
    preparando: i?.preparando === true,
    listoHacia: i && typeof i.listo_hacia === "string" ? i.listo_hacia : null,
    avisoListo,
    entregadoAt: i && typeof i.entregado_at === "string" ? i.entregado_at : null,
    crudo,
  };
}

/**
 * (NX-08) La ficha que llega a una ACCIÓN del enlace personal: la manda el
 * cliente y puede ser cualquier cosa (un objeto, CRLF, NUL). Con la forma de
 * la ficha sigue; si no, 404 ANTES de la RPC y de la redirección (que con
 * CRLF daba 500 después de haber llamado a la base).
 */
export function exigirFicha(ficha: unknown): string {
  if (typeof ficha !== "string" || !FICHA.test(ficha)) notFound();
  return ficha;
}

/** Las RPC del enlace personal: una ficha sin su forma ni llega a la base (NX-08). */
async function booleana(cliente: RpcDelFormulario, fn: string, ficha: unknown, args: Record<string, unknown>): Promise<boolean> {
  if (typeof ficha !== "string" || !FICHA.test(ficha)) return false;
  const { data, error } = await cliente.rpc(fn, { ...args, p_ficha: ficha });
  if (error) console.error(`[preparacion.${fn}]`, error.code ?? "");
  return data === true;
}

export const quitarLaD7 = (c: RpcDelFormulario, secreto: string, ficha: string) => booleana(c, RPC_PREPARAR.sinD7, ficha, { p_secreto: secreto });

export const borrarTodo = (c: RpcDelFormulario, secreto: string, ficha: string) => booleana(c, RPC_PREPARAR.borrar, ficha, { p_secreto: secreto });

export const bajaComercialDesdeElEnlace = (c: RpcDelFormulario, secreto: string, ficha: string) =>
  booleana(c, RPC_PREPARAR.bajaComercial, ficha, { p_secreto: secreto, p_texto: TEXTO_BAJA_COMERCIAL });

/** (55) Las RPC del aviso «ya está listo» (migración 55 de entrenos-online). */
export const RPC_AVISO_LISTO = { guardar: "informe_aviso_listo_guardar", quitar: "peticion_aviso_listo_quitar" } as const;

/** (55) «Quitar» su aviso por correo desde el enlace personal: se borra ya. */
export const quitarAvisoListo = (c: RpcDelFormulario, secreto: string, ficha: string) => booleana(c, RPC_AVISO_LISTO.quitar, ficha, { p_secreto: secreto });

export const bajaEnUnToque = (c: RpcDelFormulario, secreto: string, ficha: string) => booleana(c, RPC_PREPARAR.bajaDestinatario, ficha, { p_secreto: secreto });
