/**
 * PEDIR EL PLAN DESDE LA PÁGINA PÚBLICA, de principio a fin (lo que hace la
 * acción `pedirInformePublico` de `app/preparar/acciones.ts`, que solo pone la
 * configuración, las cabeceras y la dirección, y redirige). SIN CORREO
 * (30-nov-2026, decisión del dueño: «directamente en pantalla»):
 *   1. la barrera propia: campo trampa y hora firmada (`anti-bots.ts`); una
 *      página abierta más de 2 h pide recargar;
 *   2. el proveedor (BotID en Vercel). Un bot (aquí o arriba) se lleva un
 *      error GENÉRICO con el contacto: ya no hay enlace que fingir
 *      (TEXTOS.md §1.3); si el proveedor falla, el mismo error;
 *   3. la IP del cliente (sin IP no se pide nada) y lo que se escribió; el
 *      correo, SOLO si algo lo pide («Avisos de Nexo» o el aviso, que hoy no se
 *      enseña: VALIDACION-DATOS.md §12.2);
 *   3b. «mi hotel», si está encendido y lo puso: SOLO su punto redondeado, del
 *      campo oculto (`hotelDelCampo`). Desde el 1-dic aquí NO se busca nada: la
 *      búsqueda ya la hizo «Buscar» (`buscar-hotel-publico.ts`) y lo escrito no
 *      viaja con la petición;
 *   4. `solicitarInformePublico` (la base resuelve el entrenador de la
 *      dirección, pone los topes en cascada y deja la petición en firme, con
 *      su expediente en la bandeja de ESE entrenador);
 *   5. a su ENLACE PERSONAL, la dirección LIMPIA (3-dic): la misma que se
 *      guarda, para que quede en la barra y el historial y se pueda guardar
 *      en favoritos; allí, el estado y, cuando esté, el plan. «Pedido» sale
 *      de la hora de la petición (`recienPedida`), no de la dirección.
 * Diseño: entrenos-online/docs/specs/preparar-carrera/SEGURIDAD-FORMULARIO.md §7.
 * NO registra el formulario, el correo ni las fichas (G-01).
 */
import "server-only";

import type { ComprobadorDeBots } from "./anti-bots";
import { cifrarAvisoListo } from "./aviso-listo";
import { pareceUnBot } from "./anti-bots";
import { CAMPO_ENTREGA_AUTOMATICA, CAMPO_HOTEL, hotelDelCampo, respuestasDelFormulario } from "./formulario";
import { correoValido, normalizarCorreo, validarRespuestas, type EntradaDelCatalogo, type TramoDeEdad } from "./modelo";
import { RPC_AVISO_LISTO, type FormularioDelEntrenador } from "./pagina-publica";
import { ipDeLaPeticion, huellaDeIp, solicitarInformePublico, type RpcDelFormulario } from "./solicitud-publica";

/** Adonde va la petición en firme: su enlace personal, tal cual (sin parámetros: es lo que se guarda). */
export const enlaceDeLaPeticion = (ficha: string) => `/preparar/mis-datos/${ficha}`;

/** Cuánto dura «Pedido.» en el título del enlace personal tras pedir: lo que tarda en prepararse solo, con holgura. */
export const RECIEN_PEDIDA_MS = 30 * 60_000;

/** ¿Se pidió hace menos de `RECIEN_PEDIDA_MS`? (el «Pedido.» del título; sin hora o con una del futuro, no). */
export function recienPedida(pedidaAt: string | null, ahoraMs: number = Date.now()): boolean {
  const t = pedidaAt ? Date.parse(pedidaAt) : NaN;
  return Number.isFinite(t) && ahoraMs >= t && ahoraMs - t < RECIEN_PEDIDA_MS;
}

export const MENSAJES_DEL_FORMULARIO: Record<string, string> = {
  apagado: "Esta página no está disponible ahora mismo.",
  demasiadas: "Demasiadas peticiones. Vuelve a intentarlo más tarde.",
  email_no_valido: "Escribe un correo válido para los avisos de Nexo.",
  carrera_no_disponible: "Esa carrera ya no está disponible.",
  sin_consentimiento: "Marca la casilla de las condiciones para pedir tu plan.",
  datos_no_validos: "Revisa las respuestas.",
  caducado: "La página lleva demasiado rato abierta. Recárgala y vuelve a enviar el formulario.",
  cambiado: "Esta página ha cambiado mientras la tenías abierta. Recárgala y vuelve a enviar el formulario.",
  error: "No se ha podido enviar. Vuelve a intentarlo en un rato.",
};

/** Un campo de «mi hotel» que no es un punto redondeado (un texto, más decimales): no se busca, se pide otra vez. */
export const MENSAJE_HOTEL_NO_VALIDO = "Vuelve a elegir dónde duermes en el mapa, o quítalo: es opcional.";

const TRAMOS: readonly TramoDeEdad[] = ["18_o_mas", "14_a_17", "menos_de_14"];

export interface DependenciasDePedir {
  /** El formulario ENCENDIDO del entrenador de la dirección (`exigirFormularioDelEntrenador`). */
  config: FormularioDelEntrenador;
  cliente: RpcDelFormulario;
  cabeceras: Headers;
  ahoraMs: number;
  /**
   * ¿Hay proveedor de correo de verdad? Solo entonces vale «Avísame por correo
   * cuando esté listo» (VALIDACION-DATOS.md §12.2): sin él, se ignora.
   */
  conCorreo: boolean;
  comprobador: ComprobadorDeBots;
  /** La carrera visible del catálogo por su clave, o null (con su sitio, para buscar el hotel cerca). */
  leerCarrera(clave: string): Promise<CarreraDePedir | null>;
  /**
   * «Mi hotel» encendido (`HOTEL_EN_EL_FORMULARIO_PUBLICO`): entonces se lee el
   * punto del campo oculto. Apagado, el campo se ignora.
   */
  conHotel?: boolean;
  /**
   * (55) La dirección pública de Nexo (`https://…`): con ella se arma el enlace
   * personal ABSOLUTO que va, cifrado, en el aviso «ya está listo». Sin ella, no
   * se guarda el aviso.
   */
  base?: string;
}

export type CarreraDePedir = Pick<EntradaDelCatalogo, "id" | "nombre" | "clave" | "lat" | "lon" | "logistica">;

/**
 * `alRecibir`: el expediente que hay que avisar para «Generar y entregar al
 * recibir» (migración 52), solo si se le enseñó esa primera capa y tiene 18 o
 * más; la base vuelve a decidirlo todo.
 */
export type SalidaDePedir = { ir: string; alRecibir?: string } | { error: string };

/** El error de un bot (o del proveedor): genérico y con el contacto (TEXTOS.md §1.3). */
export function errorDeEnvio(contacto: string): string {
  return `No hemos podido enviar tu petición. Vuelve a intentarlo dentro de un rato o escribe a ${contacto}.`;
}

export async function atenderPeticionPublica(d: DependenciasDePedir, f: FormData): Promise<SalidaDePedir> {
  const { config: c } = d;
  const clave = String(f.get("clave") ?? "");

  // 1. La barrera propia.
  const motivo = pareceUnBot(f, d.ahoraMs, c.secreto, clave);
  if (motivo === "caducado") return { error: MENSAJES_DEL_FORMULARIO.caducado! };
  if (motivo) return { error: errorDeEnvio(c.contacto) };

  // 3 (antes que el proveedor, que gasta). Sin IP no hay límites: no se pide nada.
  const ip = ipDeLaPeticion(d.cabeceras);
  if (!ip) return { error: MENSAJES_DEL_FORMULARIO.error! };

  // 2. El proveedor.
  const bots = await d.comprobador.comprobar({ ficha: (f.get("cf-turnstile-response") as string | null) ?? null, ipHuella: huellaDeIp(ip, c.secreto) });
  if (!bots.ok || bots.fallo) return { error: errorDeEnvio(c.contacto) };

  // 3. Lo que se escribió.
  const tramo = String(f.get("tramo_edad") ?? "") as TramoDeEdad;
  if (!TRAMOS.includes(tramo)) return { error: "Dinos tu tramo de edad." };
  if (tramo === "menos_de_14") return { error: "Con menos de 14 años no podemos preparar el plan desde aquí." };
  let { respuestas } = respuestasDelFormulario(f);
  if (!respuestas) return { error: MENSAJES_DEL_FORMULARIO.datos_no_validos! };
  const comerciales = tramo === "18_o_mas" ? f.get("acepta_comerciales") === "si" : null;
  // (55) El aviso «ya está listo» lleva su enlace dentro: solo con proveedor de correo y 18+ (VALIDACION-DATOS §16).
  const avisoPorCorreo = d.conCorreo && tramo === "18_o_mas" && f.get("aviso_correo") === "si";
  // (52, 55) La primera capa que se le enseñó: la decide el SERVIDOR con el interruptor releído al pedir
  // (`c`, NX-04 de la batería del 3-dic), nunca el campo oculto. Si no coincide con lo que se pintó, la
  // página cambió mientras estaba abierta: recargar (no queda prueba de una capa que no leyó).
  const variante = c.entregaAutomatica ? (c.conRetraso ? "retraso" : "si") : "no";
  if (String(f.get(CAMPO_ENTREGA_AUTOMATICA) ?? "no") !== variante) return { error: MENSAJES_DEL_FORMULARIO.cambiado! };
  const entregaAutomatica = c.entregaAutomatica;
  // El correo solo se lee si algo lo pide; escrito sin casilla, se ignora.
  let email: string | null = null;
  if (comerciales || avisoPorCorreo) {
    email = normalizarCorreo(String(f.get("email") ?? ""));
    if (!correoValido(email)) return { error: MENSAJES_DEL_FORMULARIO.email_no_valido! };
  }
  const carrera = await d.leerCarrera(clave);
  if (!carrera) return { error: MENSAJES_DEL_FORMULARIO.carrera_no_disponible! };

  // «Mi hotel» (opcional): SOLO el punto redondeado del campo oculto. Aquí no se busca nada ni sale
  // nada a terceros (la búsqueda fue antes, al pulsar «Buscar»; VALIDACION-DATOS.md §13.8). Un texto
  // en el campo (un cliente viejo, un bot) no se busca: se pide otra vez.
  if (d.conHotel) {
    const hotel = hotelDelCampo(f.get(CAMPO_HOTEL));
    if (hotel === "no_vale") return { error: MENSAJE_HOTEL_NO_VALIDO };
    if (hotel) {
      respuestas = validarRespuestas({ ...respuestas, hotel });
      if (!respuestas) return { error: MENSAJES_DEL_FORMULARIO.datos_no_validos! };
    }
  }

  // 4. La base.
  const r = await solicitarInformePublico(d.cliente, c.secreto, ip, {
    entrenador: c.entrenador,
    responsable: c.responsable,
    // (55) El correo del aviso NO va a la petición (va cifrado y aparte, abajo): a la base, solo el de «Avisos de Nexo».
    email: comerciales ? email : null,
    catalogoId: carrera.id,
    tramoEdad: tramo,
    actualizarD7: f.get("actualizar_d7") === "si",
    respuestas,
    aceptaCondiciones: f.get("acepta_condiciones") === "si",
    aceptaComerciales: comerciales,
    // (55) Retirado: el correo de (a) ya no se guarda en la petición (va en `informes_avisos_listo`, cifrado).
    avisoPorCorreo: false,
    entregaAutomatica,
    conRetraso: variante === "retraso",
    // (55) La capa que nombra el correo solo se enseñó con proveedor: la versión de la casilla lo dice.
    conCorreo: d.conCorreo,
  });

  // 5. Su enlace personal, en pantalla.
  if (r.resultado === "ok") {
    // (55) «Avísame cuando esté listo»: el correo y el enlace, cifrados (la base no los ve). Si no se puede, sigue sin aviso.
    if (avisoPorCorreo && email && d.base) await guardarAvisoListo(d.cliente, c.secreto, r.ficha, email, `${d.base.replace(/\/+$/, "")}${enlaceDeLaPeticion(r.ficha)}`);
    const alRecibir = entregaAutomatica && tramo === "18_o_mas" && r.informeId ? r.informeId : null;
    return { ir: enlaceDeLaPeticion(r.ficha), ...(alRecibir ? { alRecibir } : {}) };
  }
  return { error: MENSAJES_DEL_FORMULARIO[r.resultado] ?? MENSAJES_DEL_FORMULARIO.error! };
}

/**
 * (55) Guarda el aviso «ya está listo» de esta petición: el correo y el enlace,
 * CIFRADOS (`aviso-listo.ts`); la base solo mira el correo para validarlo y
 * contarlo (3 al día). Nunca lanza: si no se guarda, la petición sigue (su
 * enlace dirá que no hay aviso). Devuelve lo que dijo la base.
 */
export async function guardarAvisoListo(cliente: RpcDelFormulario, secreto: string, ficha: string, email: string, enlace: string): Promise<string> {
  try {
    const { data, error } = await cliente.rpc(RPC_AVISO_LISTO.guardar, { p_secreto: secreto, p_ficha: ficha, p_email: email, p_cifrado: cifrarAvisoListo(secreto, { email, enlace }) });
    if (error) console.error("[preparacion.aviso_listo]", error.code ?? "");
    return typeof data === "string" ? data : "error";
  } catch (e) {
    console.error("[preparacion.aviso_listo]", e instanceof Error ? e.name : "error");
    return "error";
  }
}
