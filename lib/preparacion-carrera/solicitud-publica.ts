/**
 * EL FORMULARIO PÚBLICO de «Preparar carrera» (personas SIN cuenta): la capa
 * de servidor que habla con las RPC de la migración 20261127100000 de
 * entrenos-online (secreto `preparar_carrera`, el mismo valor que
 * `PREPARAR_CARRERA_DB_SECRET`). Sin pantalla todavía: la página pública se
 * construye después y ARRANCA APAGADA (dos interruptores: este,
 * `PREPARAR_CARRERA_PUBLICO=1`, y el de la base, `formulario_publico_activo`).
 * Diseño: entrenos-online/docs/specs/preparar-carrera/DISENO.md; legal:
 * entrenos-online/docs/legal/preparar-carrera/ (CHECKLIST.md).
 *
 * Lo que hace aquí y no en la base:
 *   · la HUELLA DE LA IP: HMAC-SHA256 con una clave derivada del secreto; la
 *     base nunca ve la IP (CHECKLIST.md G-02);
 *   · validar las respuestas con la MISMA regla que la base
 *     (`validarRespuestas`, modelo.ts) antes de gastar una llamada;
 *   · armar las casillas con su texto literal y versión (lib/consentimientos/textos.ts).
 * La base vuelve a comprobarlo todo: esto no es la barrera, es la cortesía.
 *
 * NO registra el cuerpo del formulario, ni el correo, ni las fichas (G-01):
 * solo el resultado.
 */
import "server-only";

import { createHmac } from "node:crypto";
import { isIP } from "node:net";

import {
  textoDeCasillaPublica,
  VERSIONES_CASILLA_PUBLICA,
  type TipoDeCasillaPublica,
} from "@/lib/consentimientos/textos";
import { RPC_PREPARAR, validarRespuestas, type RespuestasDelFormulario, type TramoDeEdad } from "@/lib/preparacion-carrera/modelo";

export interface RpcDelFormulario {
  rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>;
}

/** ¿Está encendida la página pública en ESTE servidor? Apagada salvo `PREPARAR_CARRERA_PUBLICO=1`. */
export function formularioPublicoEncendido(env: Record<string, string | undefined> = process.env): boolean {
  return env.PREPARAR_CARRERA_PUBLICO?.trim() === "1";
}

/** El secreto de la base para estas RPC, o null si falta (entonces nada funciona: falla cerrado). */
export function secretoDePrepararCarrera(env: Record<string, string | undefined> = process.env): string | null {
  const s = env.PREPARAR_CARRERA_DB_SECRET?.trim();
  return s && s.length >= 24 ? s : null;
}

/**
 * LA IP COMO CUENTA PARA LOS LÍMITES (SEGURIDAD-FORMULARIO.md S-04): una IPv4
 * tal cual (y la IPv4 escrita como IPv6, `::ffff:a.b.c.d`, es la misma); una
 * IPv6, su RED /64 (`2a01:4f8:1:2::/64`), que es lo que tiene una casa o un
 * servidor: con la dirección entera, cada una de sus 2^64 direcciones
 * estrenaba límite. null si no es una IP.
 */
export function agruparIp(ip: string): string | null {
  const t = ip.trim().toLowerCase().replace(/^\[|\]$/g, "").split("%")[0]!;
  const v4 = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(t);
  if (v4) return isIP(v4[1]!) === 4 ? v4[1]! : null;
  const tipo = isIP(t);
  if (tipo === 4) return t;
  if (tipo !== 6) return null;
  const grupos = (parte: string) => {
    if (!parte) return [];
    const g = parte.split(":");
    const ultimo = g[g.length - 1]!;
    if (!ultimo.includes(".")) return g;
    const [a, b, c, d] = ultimo.split(".").map(Number) as [number, number, number, number];
    return [...g.slice(0, -1), ((a << 8) | b).toString(16), ((c << 8) | d).toString(16)];
  };
  const [cabeza, cola] = t.includes("::") ? (t.split("::") as [string, string]) : [t, null];
  const a = grupos(cabeza);
  const b = cola === null ? [] : grupos(cola);
  const todos = [...a, ...Array<string>(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b];
  return `${todos.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(":")}::/64`;
}

/** La huella de la IP agrupada (hex de 64): HMAC con una clave derivada del secreto, para no reutilizarlo tal cual. */
export function huellaDeIp(ip: string, secreto: string): string {
  const clave = createHmac("sha256", secreto).update("preparar-carrera:ip").digest();
  return createHmac("sha256", clave).update(agruparIp(ip) ?? ip.trim().toLowerCase()).digest("hex");
}

/**
 * La IP del cliente: primero `x-vercel-forwarded-for`, que pone Vercel y que
 * un proxy delante no pisa; luego la primera de `x-forwarded-for` (Vercel la
 * sobrescribe: no se falsifica) y la de `x-real-ip`. null si no hay: entonces
 * no se pide nada (antes iba todo a una huella común «0.0.0.0»).
 */
export function ipDeLaPeticion(cabeceras: Headers): string | null {
  for (const nombre of ["x-vercel-forwarded-for", "x-forwarded-for", "x-real-ip"]) {
    const ip = cabeceras.get(nombre)?.split(",")[0]?.trim();
    if (ip) return ip;
  }
  return null;
}

export interface DatosDelFormulario {
  entrenador: string;
  /** El nombre con el que el entrenador escribiría (va en el texto de la casilla 2). */
  responsable: string;
  email: string;
  catalogoId: string;
  tramoEdad: TramoDeEdad;
  actualizarD7: boolean;
  respuestas: RespuestasDelFormulario;
  /** La casilla 1 (obligatoria). */
  aceptaCondiciones: boolean;
  /** La casilla 2: `null` si no se le enseñó (14-17). */
  aceptaComerciales: boolean | null;
}

export type ResultadoDeLaSolicitud =
  | { resultado: "ok"; peticionId: string; fichaConfirmacion: string; caducaAt: string }
  /** Ya la tiene confirmada: la pantalla es la MISMA que con ok y su enlace va a SU correo (S-03). */
  | { resultado: "ya_pedida"; peticionId: string }
  | {
      resultado:
        | "apagado"
        | "menor_de_14"
        | "demasiadas"
        | "email_no_valido"
        | "carrera_no_disponible"
        | "sin_consentimiento"
        | "datos_no_validos"
        | "error";
    };

/** Las casillas tal y como se guardan (tipo, versión, sí/no, texto literal). */
export function casillasDelFormulario(d: Pick<DatosDelFormulario, "responsable" | "aceptaCondiciones" | "aceptaComerciales" | "tramoEdad">) {
  const casilla = (tipo: TipoDeCasillaPublica, otorgado: boolean) => ({
    tipo,
    version: VERSIONES_CASILLA_PUBLICA[tipo],
    otorgado,
    texto: textoDeCasillaPublica(tipo, d.responsable),
  });
  const lista = [casilla("informe_carrera", d.aceptaCondiciones)];
  // Con 18 o más la casilla 2 se responde siempre (sí o no); con 14-17 no existe.
  if (d.tramoEdad === "18_o_mas") lista.push(casilla("comunicaciones_entrenador", d.aceptaComerciales === true));
  return lista;
}

/**
 * Pide el informe. Devuelve la ficha de confirmación (para el correo de doble
 * confirmación; no se guarda en claro en ningún sitio) o por qué no.
 */
export async function solicitarInformePublico(
  cliente: RpcDelFormulario,
  secreto: string,
  ip: string,
  d: DatosDelFormulario,
  env: Record<string, string | undefined> = process.env,
): Promise<ResultadoDeLaSolicitud> {
  if (!formularioPublicoEncendido(env)) return { resultado: "apagado" };
  if (d.tramoEdad === "menos_de_14") return { resultado: "menor_de_14" };
  const respuestas = validarRespuestas(d.respuestas);
  if (!respuestas) return { resultado: "datos_no_validos" };
  if (!d.aceptaCondiciones) return { resultado: "sin_consentimiento" };

  const { data, error } = await cliente.rpc(RPC_PREPARAR.solicitar, {
    p_secreto: secreto,
    p_ip_huella: huellaDeIp(ip, secreto),
    p_entrenador: d.entrenador,
    p_email: d.email,
    p_catalogo_id: d.catalogoId,
    p_tramo_edad: d.tramoEdad,
    p_actualizar_d7: d.actualizarD7,
    p_respuestas: respuestas,
    p_consentimientos: casillasDelFormulario(d),
  });
  if (error || !data || typeof data !== "object") {
    console.error("[preparacion.solicitar]", error?.code ?? "sin datos");
    return { resultado: "error" };
  }
  const r = data as Record<string, unknown>;
  if (r.resultado === "ok" && typeof r.peticion_id === "string" && typeof r.ficha_confirmacion === "string") {
    return { resultado: "ok", peticionId: r.peticion_id, fichaConfirmacion: r.ficha_confirmacion, caducaAt: String(r.caduca_at) };
  }
  if (r.resultado === "ya_pedida" && typeof r.peticion_id === "string") return { resultado: "ya_pedida", peticionId: r.peticion_id };
  const conocidos = ["apagado", "menor_de_14", "demasiadas", "email_no_valido", "carrera_no_disponible", "sin_consentimiento", "datos_no_validos"] as const;
  const resultado = conocidos.find((c) => c === r.resultado);
  return { resultado: resultado ?? "error" };
}

export type ResultadoDeLaConfirmacion =
  | { resultado: "ok"; peticionId: string; informeId: string; fichaDerechos: string; fichaBaja: string | null }
  | { resultado: "no_valida" | "caducada" | "error" };

/** El enlace de confirmación (un solo uso). `soloInforme`: pulsó «Confirmar solo el informe». */
export async function confirmarInformePublico(
  cliente: RpcDelFormulario,
  secreto: string,
  ficha: string,
  textoSoloInforme: string | null,
): Promise<ResultadoDeLaConfirmacion> {
  const { data, error } = await cliente.rpc(RPC_PREPARAR.confirmar, {
    p_secreto: secreto,
    p_ficha: ficha,
    p_texto_solo_informe: textoSoloInforme,
  });
  if (error || !data || typeof data !== "object") {
    console.error("[preparacion.confirmar]", error?.code ?? "sin datos");
    return { resultado: "error" };
  }
  const r = data as Record<string, unknown>;
  if (r.resultado === "ok") {
    return {
      resultado: "ok",
      peticionId: String(r.peticion_id),
      informeId: String(r.informe_id),
      fichaDerechos: String(r.ficha_derechos),
      fichaBaja: typeof r.ficha_baja === "string" ? r.ficha_baja : null,
    };
  }
  return { resultado: r.resultado === "caducada" ? "caducada" : r.resultado === "no_valida" ? "no_valida" : "error" };
}
