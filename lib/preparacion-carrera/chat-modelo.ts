/**
 * «PREGÚNTALE A TU CARRERA»: LA FORMA de sus datos, en un sitio (spec
 * entrenos-online/docs/specs/preparar-carrera/DISENO-chatbot-y-entorno.md §2 y
 * §7.3; migraciones 20261128120000 y 20261128130000 de entrenos-online).
 *
 *   · los nombres en la base (tabla y RPC) y el tope (la base manda);
 *   · lo que el chat sabe de UNA carrera (`DatosDelChat`): la ficha del
 *     catálogo (con `logistica`, `logistica.ts`), su entorno de OpenStreetMap
 *     (`LugarDelEntorno` y su lectura son de `entorno-del-informe.ts`: un
 *     sitio para el informe y el chat) y las cifras del informe del atleta.
 *     Nada más: ni web, ni la identidad del atleta;
 *   · las CITAS (ficha, OSM, regla), las TABLAS que pinta la pantalla y los
 *     mensajes guardados.
 *
 * Puro. Lo usan `chat-herramientas.ts`, `chat-contexto.ts`, `chat-ia.ts`,
 * `chat-queries.ts`, la ruta `app/api/chat-carrera/` y la hoja
 * `components/preparacion-carrera/chat-de-la-carrera.tsx`.
 */

import { edadEn } from "@/lib/altas/cuestionario";

import { ATRIBUCION_OSM, URL_ATRIBUCION_OSM, type TipoDelEntorno } from "./entorno-del-informe";
import type { DatosDelChat } from "./motor/pintar-chat";

/* ── Los nombres en la base ──────────────────────────────────────────────── */

export const TABLAS_CHAT_CARRERA = {
  mensajes: "chat_carrera_mensajes",
} as const;

export const RPC_CHAT_CARRERA = {
  /** El atleta, con su sesión. */
  preguntar: "chat_carrera_preguntar",
  /** El servidor de Nexo, secreto `preparar_carrera`. */
  responder: "chat_carrera_responder",
} as const;

/** El tope por atleta en 24 h. La base lo hace cumplir (`max_chat_por_atleta_dia`); esto solo lo cuenta en pantalla. */
export const TOPE_DE_PREGUNTAS = 20;
/** Lo más largo que puede ser una pregunta (CHECK de la base). */
export const LARGO_MAXIMO_DE_PREGUNTA = 500;

/** La respuesta cuando no está en los datos (o no pasa el validador). Sin cifras. */
export const NO_LO_TENGO = "Eso no lo tengo; pregúntaselo a tu entrenador o a la organización.";

/** Cómo empieza la respuesta por reglas, sin IA (`chat-sin-ia.ts`): que se sepa que es automática. Sin cifras. */
export const RESPUESTA_AUTOMATICA = "Respuesta automática, sin IA: esto es lo que dice tu informe.";

/** La respuesta por reglas cuando la pregunta no casa con nada del informe. Sin cifras. */
export const SIN_IA_NO_LO_SE = "Respuesta automática, sin IA: eso no lo encuentro en tu informe. Pregúntaselo a tu entrenador.";

/** El chat con su entrenador (la pestaña «Entrenador» de Nexo). */
export const RUTA_DEL_CHAT_CON_EL_ENTRENADOR = "/coach";

/**
 * La respuesta a una pregunta de SALUD (`preguntaDeSalud`, `chat-salud.ts`):
 * ni va a la IA ni se contesta. Sin cifras. Empieza como las de reglas: no la
 * ha escrito una IA.
 */
export const RESPUESTA_DE_SALUD =
  "Respuesta automática, sin IA: eso es de salud y aquí no lo contesto. Háblalo con tu entrenador y, si hace falta, con un profesional sanitario.";

/**
 * La respuesta a «ajústame la comida a lo que comí» o a su alimentación del día a día
 * (`preguntaDeLoQueCome`, `chat-salud.ts`; VALIDACION-PLAN-COMIDAS C5): sin seguimiento ni ajuste.
 */
export const RESPUESTA_DE_COMIDA =
  "Respuesta automática, sin IA: eso háblalo con tu entrenador; para tu alimentación del día a día, con un dietista-nutricionista.";

/**
 * Lo que se GUARDA en lugar de una pregunta de SALUD: ni su texto ni nada que
 * deje deducirlo (VALIDACION-DATOS §5: lo que corta la puerta no se guarda;
 * §9: el entrenador lee el hilo). Lo pone `chat-turno.ts` ANTES de guardar.
 */
export const PREGUNTA_DE_SALUD_GUARDADA = "[pregunta de salud]";

/* ── Los avisos fijos de la hoja (VALIDACION-DATOS §5, §7 y §9) ──────────── */

/**
 * El aviso ANTES de la primera pregunta (RIA art. 50.1 y 50.5: a más tardar en
 * la primera interacción), con la IA encendida. Va encima del campo, por debajo
 * de las sugeridas, siempre a la vista.
 */
export const AVISO_DEL_CHAT_CON_IA = "Te contesta una IA (Claude) con las cifras de tu informe; puede equivocarse. No escribas aquí nada de tu salud.";
/** El mismo aviso cuando contestan las reglas (menor de edad, o sin IA en el servidor). */
export const AVISO_DEL_CHAT_SIN_IA = "Te contestan reglas fijas con el texto de tu informe, sin IA. No escribas aquí nada de tu salud.";
/**
 * Sin IA AHORA pero con respuestas de IA de antes en el hilo (otra configuración del
 * servidor, o ahora consta que es menor): el aviso dice que desde ahora contestan las
 * reglas y que las marcadas «Redactada por IA» las escribió una IA (juicio 29-nov #11:
 * «Redactada por IA» arriba y «sin IA» abajo, sin decir cuál vale para qué).
 */
export const AVISO_DEL_CHAT_SIN_IA_TRAS_IA =
  "Ahora te contestan reglas fijas con el texto de tu informe, sin IA; las respuestas marcadas «Redactada por IA» son de antes. No escribas aquí nada de tu salud.";

/**
 * El aviso de quién contesta, con UNA verdad por respuesta: `conIa` es lo que decide el
 * servidor AHORA (`chatConIa`: adulto, con clave y secreto); `hayDeIa`, si el hilo ya
 * trae respuestas que redactó una IA (cada una lleva su marca).
 */
export function avisoDeQuienContesta(conIa: boolean, hayDeIa: boolean): string {
  if (conIa) return AVISO_DEL_CHAT_CON_IA;
  return hayDeIa ? AVISO_DEL_CHAT_SIN_IA_TRAS_IA : AVISO_DEL_CHAT_SIN_IA;
}

/** La línea fija de la decisión P-2: el entrenador lee el hilo (migración 20261129130000 de entrenos-online). */
export const AVISO_LO_LEE_EL_ENTRENADOR = "Tu entrenador puede leer esta conversación.";

/** Con cuántos años se habla con la IA (VALIDACION-DATOS §6; Política de uso de Anthropic: menor es quien tiene menos de 18). */
export const EDAD_DEL_CHAT_CON_IA = 18;

/**
 * ¿Es adulto PARA EL CHAT CON IA? Solo si consta que sí y nada dice que no
 * (VALIDACION-DATOS §6, «`adulto === true`»): la fecha de nacimiento de su
 * ficha manda; sin ella, el `adulto` que el motor guardó en el informe
 * (`entradas.atleta.adulto`). Si las dos dicen algo y una dice menor, menor.
 * Sin saberlo, NO (falla cerrado: contestan las reglas).
 */
export function adultoParaElChat({ adultoDelInforme, nacimiento, hoy }: { adultoDelInforme: unknown; nacimiento: string | null | undefined; hoy: string }): boolean {
  const porFecha = typeof nacimiento === "string" && /^\d{4}-\d{2}-\d{2}$/u.test(nacimiento) ? edadEn(nacimiento, hoy) >= EDAD_DEL_CHAT_CON_IA : null;
  if (porFecha === false || adultoDelInforme === false) return false;
  return porFecha === true || adultoDelInforme === true;
}

/** ¿La respuesta lo manda al entrenador? Entonces la hoja pone el botón a su chat (también al releer el hilo). */
export function mandaAlEntrenador(texto: string): boolean {
  return texto === SIN_IA_NO_LO_SE || texto === NO_LO_TENGO || texto === RESPUESTA_DE_SALUD || texto === RESPUESTA_DE_COMIDA;
}

/**
 * ¿Esta respuesta del asistente la ha redactado una IA? Las de reglas empiezan
 * por «Respuesta automática, sin IA» y «eso no lo tengo» es un texto fijo; el
 * resto sale de Claude. La hoja lo marca («Redactada por IA»): quien habla con
 * un chat tiene que saber que es una IA (Reglamento (UE) 2024/1689, art. 50.1;
 * auditoría legal 29-nov, hallazgo A-3).
 */
export function redactadaPorIa(texto: string): boolean {
  return !texto.startsWith("Respuesta automática, sin IA") && texto !== NO_LO_TENGO;
}

/* ── Lo que sabe el chat ─────────────────────────────────────────────────── */

/** Cómo se dice cada tipo de lugar de `carreras_entorno` (`TIPOS_DEL_ENTORNO`, decisión P3 del dueño). */
export const NOMBRES_DE_LUGAR: Record<TipoDelEntorno, { uno: string; varios: string }> = {
  hotel: { uno: "hotel", varios: "hoteles" },
  supermercado: { uno: "supermercado", varios: "supermercados" },
  atraccion: { uno: "sitio para ver", varios: "sitios para ver" },
  farmacia: { uno: "farmacia", varios: "farmacias" },
  urgencias: { uno: "urgencias", varios: "urgencias" },
  estacion: { uno: "estación", varios: "estaciones" },
  aparcamiento: { uno: "aparcamiento", varios: "aparcamientos" },
  fuente: { uno: "fuente", varios: "fuentes" },
  parque: { uno: "parque", varios: "parques" },
};

/** TODO lo que el chat puede contar de una carrera: lo único que leen las herramientas. */
/**
 * Lo que el chat sabe de UNA carrera: su único sitio es el pintado del chat
 * (`motor/pintar-chat.ts`, espejo del motor de entrenos-online), que lo arma
 * de la fila APROBADA y quita lo que el entrenador ocultó.
 */
export type { DatosDelChat };

const numero = (v: unknown): number | null => {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};

/* ── Citas, tablas y mensajes ────────────────────────────────────────────── */

/** De dónde sale lo que dice una respuesta. Se pintan al pie. */
export type Cita =
  | { tipo: "ficha"; texto: string; url: string | null }
  | { tipo: "osm"; texto: string; url: string }
  | { tipo: "regla"; texto: string; url: null };

/** Una lista como tabla densa: la arma el CÓDIGO con el resultado de una herramienta, nunca el modelo. */
export interface TablaDelChat {
  titulo: string;
  columnas: string[];
  filas: string[][];
}

/** Lo que se guarda de cada herramienta llamada (`chat_carrera_mensajes.herramientas`). */
export interface HerramientaUsada {
  nombre: string;
  entrada: Record<string, unknown>;
  tabla: TablaDelChat | null;
}

export interface MensajeDelChat {
  id: string;
  rol: "atleta" | "asistente";
  texto: string;
  citas: Cita[];
  tablas: TablaDelChat[];
  createdAt: string;
}

export const COLUMNAS_MENSAJE = "id, rol, texto, citas, herramientas, created_at";

const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function citaDe(v: unknown): Cita | null {
  const o = v !== null && typeof v === "object" ? (v as Record<string, unknown>) : null;
  if (!o || typeof o.texto !== "string") return null;
  if (o.tipo === "osm") return { tipo: "osm", texto: ATRIBUCION_OSM, url: URL_ATRIBUCION_OSM };
  if (o.tipo === "regla") return { tipo: "regla", texto: o.texto, url: null };
  if (o.tipo === "ficha") return { tipo: "ficha", texto: o.texto, url: typeof o.url === "string" && /^https?:\/\//i.test(o.url) ? o.url : null };
  return null;
}

function tablaDe(v: unknown): TablaDelChat | null {
  const o = v !== null && typeof v === "object" ? (v as Record<string, unknown>) : null;
  if (!o || typeof o.titulo !== "string") return null;
  const columnas = lista(o.columnas).filter((c): c is string => typeof c === "string");
  const filas = lista(o.filas)
    .map((f) => lista(f).map((c) => (typeof c === "string" ? c : "")))
    .filter((f) => f.length === columnas.length);
  return columnas.length > 0 && filas.length > 0 ? { titulo: o.titulo, columnas, filas } : null;
}

/** Una fila de `chat_carrera_mensajes` → mensaje para la pantalla. */
export function mensajeDeFila(f: Record<string, unknown>): MensajeDelChat {
  return {
    id: String(f.id ?? ""),
    rol: f.rol === "asistente" ? "asistente" : "atleta",
    texto: String(f.texto ?? ""),
    citas: lista(f.citas).map(citaDe).filter((c): c is Cita => c !== null),
    tablas: lista(f.herramientas)
      .map((h) => tablaDe((h as Record<string, unknown> | null)?.tabla))
      .filter((t): t is TablaDelChat => t !== null),
    createdAt: String(f.created_at ?? ""),
  };
}

/** Cómo ve el ATLETA la cita de una regla: sin su id ni su grado de evidencia (juicio 29-nov #10). */
export const CITA_DE_REGLA_PARA_EL_ATLETA = "Tu informe";

/**
 * Las citas como las ve el ATLETA (juicio de calidad 29-nov, backlog #10): la de una
 * regla («Regla H1 del informe · evidencia muy baja», como se guarda y la ve su
 * entrenador) pasa a «Tu informe», sin id ni grado: el grado es para quien revisa y,
 * sin explicarlo, le dice que su plan se apoya en poco. Las de la ficha y OSM, igual.
 */
export function citasParaElAtleta(citas: readonly Cita[]): Cita[] {
  return citasSinRepetir(citas.map((c) => (c.tipo === "regla" ? { tipo: "regla", texto: CITA_DE_REGLA_PARA_EL_ATLETA, url: null } : c)));
}

/** Las citas sin repetir (misma clase y mismo texto y enlace). */
export function citasSinRepetir(citas: readonly Cita[]): Cita[] {
  const vistas = new Set<string>();
  return citas.filter((c) => {
    const k = `${c.tipo}|${c.texto}|${c.url ?? ""}`;
    if (vistas.has(k)) return false;
    vistas.add(k);
    return true;
  });
}

/* ── Lo que devuelve preguntar ───────────────────────────────────────────── */

export interface TurnoDelHistorial {
  rol: "atleta" | "asistente";
  texto: string;
}

export type ResultadoDePreguntar =
  | { resultado: "ok"; preguntaId: string; restantes: number; historial: TurnoDelHistorial[] }
  | { resultado: "tope"; vuelveA: string | null }
  // El tope GLOBAL de preguntas o de gasto de IA de las últimas 24 h (migración 20261128190000).
  | { resultado: "tope_global" | "no_es_tuyo" | "informe_no_listo" | "texto_no_valido" };

/** Lo que devuelve `chat_carrera_preguntar`, leído; `null` si no tiene forma. */
export function resultadoDePreguntar(v: unknown): ResultadoDePreguntar | null {
  const o = v !== null && typeof v === "object" ? (v as Record<string, unknown>) : null;
  if (!o) return null;
  switch (o.resultado) {
    case "ok": {
      if (typeof o.pregunta_id !== "string") return null;
      const historial = lista(o.historial)
        .map((t) => t as Record<string, unknown>)
        .filter((t) => (t?.rol === "atleta" || t?.rol === "asistente") && typeof t.texto === "string")
        .map((t) => ({ rol: t.rol as TurnoDelHistorial["rol"], texto: t.texto as string }));
      return { resultado: "ok", preguntaId: o.pregunta_id, restantes: numero(o.restantes) ?? 0, historial };
    }
    case "tope":
      return { resultado: "tope", vuelveA: typeof o.vuelve_a === "string" ? o.vuelve_a : null };
    case "tope_global":
    case "no_es_tuyo":
    case "informe_no_listo":
    case "texto_no_valido":
      return { resultado: o.resultado };
    default:
      return null;
  }
}

/* ── Lo que recibe la pantalla ───────────────────────────────────────────── */

/** La respuesta de un turno, como la pinta la hoja (y como la devuelve la ruta). */
export interface RespuestaDelChat {
  texto: string;
  citas: Cita[];
  tablas: TablaDelChat[];
  /** Le quedan estas preguntas en las próximas 24 h. */
  restantes: number;
}

export type ResultadoDelTurno =
  | { ok: true; respuesta: RespuestaDelChat }
  | { ok: false; motivo: "tope"; vuelveA: string | null }
  | { ok: false; motivo: "tope_global" | "no_es_tuyo" | "informe_no_listo" | "texto_no_valido" | "sin_activar" | "error" };

/* ── La petición a la ruta (`POST /api/chat-carrera`) ────────────────────── */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** El cuerpo de la petición, validado; `null` si no vale (la base lo vuelve a mirar). */
export function peticionDelChat(v: unknown): { informeId: string; texto: string } | null {
  const o = v !== null && typeof v === "object" ? (v as Record<string, unknown>) : null;
  if (!o || typeof o.informeId !== "string" || !UUID.test(o.informeId) || typeof o.texto !== "string") return null;
  const texto = o.texto.trim();
  return texto.length >= 1 && texto.length <= LARGO_MAXIMO_DE_PREGUNTA ? { informeId: o.informeId, texto } : null;
}

/** El código HTTP de cada resultado. */
export function estadoHttpDelTurno(r: ResultadoDelTurno): number {
  if (r.ok) return 200;
  switch (r.motivo) {
    case "tope":
    case "tope_global":
      return 429;
    case "no_es_tuyo":
      return 404;
    case "informe_no_listo":
      return 409;
    case "texto_no_valido":
      return 400;
    case "sin_activar":
      return 503;
    default:
      return 500;
  }
}

/**
 * ¿Viene de la propia app? Con sesión por cookie, una petición de otra web
 * podría colarse (CSRF): se exige `Origin` del mismo sitio (los navegadores lo
 * mandan siempre en un POST) y cuerpo JSON (que otra web no puede mandar sin
 * permiso de CORS).
 */
export function peticionDeLaApp(cabeceras: Headers, url: string): boolean {
  const tipo = cabeceras.get("content-type") ?? "";
  return tipo.toLowerCase().startsWith("application/json") && mismoSitio(cabeceras, url);
}

/** Solo lo del `Origin`: para un cuerpo que no puede ser JSON (subir un fichero). */
export function mismoSitio(cabeceras: Headers, url: string): boolean {
  const origen = cabeceras.get("origin");
  if (!origen) return false;
  try {
    const host = cabeceras.get("x-forwarded-host") ?? cabeceras.get("host") ?? new URL(url).host;
    return new URL(origen).host === host;
  } catch {
    return false;
  }
}
