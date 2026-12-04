/**
 * EL FORMULARIO PÚBLICO de «Preparar carrera» (personas SIN cuenta): la capa
 * de servidor que habla con `informe_publico_pedir` (migraciones 20261130100000,
 * «el formulario sin correo», y 20261201190000, «por entrenador», de
 * entrenos-online; secreto `preparar_carrera`, el mismo valor que
 * `PREPARAR_CARRERA_DB_SECRET`). Pedir = QUEDA PEDIDA: la base guarda la
 * petición en firme, el expediente del entrenador y devuelve la ficha del
 * enlace personal, que la página enseña EN PANTALLA (no hay correo de
 * confirmación). El entrenador va como su DIRECCIÓN (`/preparar/<entrenador>/…`)
 * y lo resuelve la base, con su interruptor (`formularios_publicos.activo`):
 * aquí nunca se elige por uuid.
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
  versionDeLaCasillaDeCondiciones,
  VERSIONES_CASILLA_PUBLICA,
  type TipoDeCasillaPublica,
} from "@/lib/consentimientos/textos";
import { secretoDePrepararCarrera } from "@/lib/preparacion-carrera/interruptor";
import { RPC_PREPARAR, validarRespuestas, type RespuestasDelFormulario, type TramoDeEdad } from "@/lib/preparacion-carrera/modelo";

export interface RpcDelFormulario {
  rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>;
}

/** El secreto de la base para estas RPC; la regla vive en `interruptor.ts` (el proxy también la usa). */
export { secretoDePrepararCarrera };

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
  /** La DIRECCIÓN del entrenador («borja»), de la URL; la base resuelve a quién va. */
  entrenador: string;
  /** El nombre con el que el entrenador escribiría (va en el texto de «Avisos de Nexo»). */
  responsable: string;
  /** Solo si hace falta (el aviso o «Avisos de Nexo»); `null` si no lo dejó. */
  email: string | null;
  catalogoId: string;
  tramoEdad: TramoDeEdad;
  actualizarD7: boolean;
  respuestas: RespuestasDelFormulario;
  /** La casilla 1 (obligatoria). */
  aceptaCondiciones: boolean;
  /** «Avisos de Nexo»: `null` si no se le enseñó (14-17). */
  aceptaComerciales: boolean | null;
  /**
   * «Avísame por correo cuando esté listo». Hoy siempre `false`: no se enseña
   * mientras no haya proveedor de correo (VALIDACION-DATOS.md §12.2).
   */
  avisoPorCorreo: boolean;
  /**
   * (52) La página se le enseñó con «Generar y entregar al recibir» encendido
   * (la primera capa que dice que puede llegar sin revisar): su casilla de las
   * condiciones va con `VERSION_CASILLA_CONDICIONES_AUTO`. Solo con esa la base
   * lo entrega sin revisar.
   */
  entregaAutomatica?: boolean;
  /** (55) …con retraso: la capa decía «a la hora que te decimos» (otra versión). */
  conRetraso?: boolean;
  /** (55) La página enseñó el campo del correo (hay proveedor): la capa lo nombraba (versión con `-c`). */
  conCorreo?: boolean;
}

export type ResultadoDeLaSolicitud =
  /** En firme: la ficha del ENLACE PERSONAL va a la pantalla (no se guarda en claro en ningún sitio). */
  | { resultado: "ok"; peticionId: string; informeId: string; ficha: string }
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
export function casillasDelFormulario(d: Pick<DatosDelFormulario, "responsable" | "aceptaCondiciones" | "aceptaComerciales" | "tramoEdad" | "entregaAutomatica" | "conRetraso" | "conCorreo">) {
  const casilla = (tipo: TipoDeCasillaPublica, otorgado: boolean) => ({
    tipo,
    // (55) La versión de la capa que se le enseñó, en UN sitio (`versionDeLaCasillaDeCondiciones`).
    version: tipo === "informe_carrera" ? versionDeLaCasillaDeCondiciones({ entregaAutomatica: d.entregaAutomatica === true, conRetraso: d.conRetraso === true, conCorreo: d.conCorreo === true }) : VERSIONES_CASILLA_PUBLICA[tipo],
    otorgado,
    texto: textoDeCasillaPublica(tipo, d.responsable),
  });
  const lista = [casilla("informe_carrera", d.aceptaCondiciones)];
  // Con 18 o más «Avisos de Nexo» se responde siempre (sí o no); con 14-17 no existe.
  if (d.tramoEdad === "18_o_mas") lista.push(casilla("comunicaciones_entrenador", d.aceptaComerciales === true));
  return lista;
}

/** Pide el plan. Devuelve la ficha del enlace personal (para la pantalla) o por qué no. */
export async function solicitarInformePublico(
  cliente: RpcDelFormulario,
  secreto: string,
  ip: string,
  d: DatosDelFormulario,
): Promise<ResultadoDeLaSolicitud> {
  if (d.tramoEdad === "menos_de_14") return { resultado: "menor_de_14" };
  const respuestas = validarRespuestas(d.respuestas);
  if (!respuestas) return { resultado: "datos_no_validos" };
  if (!d.aceptaCondiciones) return { resultado: "sin_consentimiento" };
  // El correo solo viaja si algo lo pide: escrito sin casilla, no sale del servidor.
  const pideCorreo = d.avisoPorCorreo || d.aceptaComerciales === true;
  const email = pideCorreo ? d.email : null;
  if (pideCorreo && !email) return { resultado: "email_no_valido" };

  const { data, error } = await cliente.rpc(RPC_PREPARAR.pedir, {
    p_secreto: secreto,
    p_ip_huella: huellaDeIp(ip, secreto),
    p_entrenador_slug: d.entrenador,
    p_catalogo_id: d.catalogoId,
    p_tramo_edad: d.tramoEdad,
    p_actualizar_d7: d.actualizarD7,
    p_respuestas: respuestas,
    p_consentimientos: casillasDelFormulario(d),
    p_email: email,
    p_aviso_por_correo: d.avisoPorCorreo,
  });
  if (error || !data || typeof data !== "object") {
    console.error("[preparacion.pedir]", error?.code ?? "sin datos");
    return { resultado: "error" };
  }
  const r = data as Record<string, unknown>;
  if (r.resultado === "ok" && typeof r.peticion_id === "string" && typeof r.ficha === "string" && /^[0-9a-f]{64}$/.test(r.ficha)) {
    return { resultado: "ok", peticionId: r.peticion_id, informeId: String(r.informe_id ?? ""), ficha: r.ficha };
  }
  const conocidos = ["apagado", "menor_de_14", "demasiadas", "email_no_valido", "carrera_no_disponible", "sin_consentimiento", "datos_no_validos"] as const;
  const resultado = conocidos.find((c) => c === r.resultado);
  return { resultado: resultado ?? "error" };
}
