/**
 * EL CHAT SIN IA: la respuesta por REGLAS de «Pregúntale a tu carrera» cuando
 * no hay IA (sin `ANTHROPIC_API_KEY` o sin el secreto para guardar lo que
 * responde). Gratis: no llama a nadie. QA 29-nov: sin IA el chat solo decía
 * «El chat aún no está disponible».
 *
 * Qué hace con una pregunta:
 *   1. busca su TEMA por palabras (`temaDeLaPregunta`): avituallamientos,
 *      salida y hora, comer y beber, ritmo, material y normativa, el tiempo,
 *      logística, recorrido y desnivel, días previos;
 *   2. copia el TEXTO DEL INFORME ENTREGADO de esas secciones, entre comillas
 *      y tal cual (lo oculto no: `estaVisible`), y le pone debajo las tablas
 *      de los MISMOS datos que pinta el informe: las de las herramientas del
 *      chat (`ejecutar`, que ya calla lo oculto) y las del día D, el material
 *      y lo que puede descalificar;
 *   3. dice que es la respuesta automática (`RESPUESTA_AUTOMATICA`).
 * Sin tema, o con tema y sin nada en el informe: «Pregúntaselo a tu
 * entrenador» (`SIN_IA_NO_LO_SE`); la hoja pone el botón a su chat.
 *
 * NINGUNA CIFRA SE ESCRIBE AQUÍ: las del texto son las del informe y las de
 * las tablas, las de sus datos (la prueba lo comprueba con `numeros.ts`).
 * Los topes (20 al día, 30 días) son los de siempre: esto va DESPUÉS de
 * `chat_carrera_preguntar` (`chat-turno.ts`).
 *
 * Puro. Lo llama `chat-turno.ts`.
 */

import type { TurnoRespondido } from "./chat-ia";
import { ejecutar, type NombreDeHerramienta } from "./chat-herramientas";
import { citasSinRepetir, RESPUESTA_AUTOMATICA, SIN_IA_NO_LO_SE, type Cita, type DatosDelChat, type HerramientaUsada, type TablaDelChat } from "./chat-modelo";
import { fmtHoraDelDiaD, TEXTO_DEL_DIA_D } from "./dia-d";
import { normativaDeLaCarrera, TEXTO_DE_MATERIAL, tituloDelGrupo } from "./material";
import type { ClaveDeSeccion, SeccionDelInforme } from "./modelo";
import { estaVisible } from "./motor/secciones";

export const TEMAS = ["avituallamientos", "salida", "comer_y_beber", "ritmo", "material", "tiempo", "logistica", "recorrido", "dias_previos"] as const;
export type Tema = (typeof TEMAS)[number];

type Consulta = readonly [NombreDeHerramienta, Record<string, unknown>];

interface DefinicionDelTema {
  /** Sobre la pregunta en minúsculas y sin tildes. Cada una que casa suma un punto. */
  palabras: readonly RegExp[];
  /** Las secciones del informe cuyo texto se copia. */
  secciones: readonly ClaveDeSeccion[];
  /** Las consultas del chat cuyas tablas y citas se añaden. */
  consultas: readonly Consulta[];
}

const TEMA: Record<Tema, DefinicionDelTema> = {
  avituallamientos: {
    palabras: [/\bavituall/, /\bgel(?:es)?\b/, /\bpuestos?\b/, /\bisotonic/, /\bagua\b/],
    secciones: ["avituallamientos"],
    consultas: [["dato_de_la_prueba", { campo: "avituallamientos" }]],
  },
  salida: {
    palabras: [/\bsalida\b/, /\ba que hora\b/, /\bdespert/, /\bmadrug/, /\bcajon(?:es)?\b/, /\bdia d\b/, /\bdia de la carrera\b/, /\bempieza la carrera\b/],
    secciones: ["dia_d"],
    consultas: [
      ["dato_de_la_prueba", { campo: "hora_salida" }],
      ["logistica", { clave: "salida" }],
    ],
  },
  comer_y_beber: {
    palabras: [/\bhidrat/, /\bcarbohidrat/, /\bcomer\b/, /\bcomida\b/, /\bdesayun/, /\bbeb(?:er|o|ida)\b/, /\bsodio\b/, /\bsal(?:es)?\b/, /\bcafeina\b/, /\bcafe\b/, /\bnutric/, /\bgramos\b/, /\bpor hora\b/],
    secciones: ["nutricion"],
    consultas: [
      ["cifra_del_informe", { clave: "hidratos" }],
      ["cifra_del_informe", { clave: "bandas" }],
    ],
  },
  ritmo: {
    palabras: [/\britmo\b/, /\btiempo (?:final|previsto|objetivo)\b/, /\bmarca\b/, /\bestrategia\b/, /\bpor (?:km|kilometro)\b/, /\bvelocidad\b/, /\btardar/, /\btardare\b/, /\bsalir (?:rapido|fuerte|lento)\b/],
    secciones: ["gestion"],
    consultas: [["cifra_del_informe", { clave: "ritmo" }]],
  },
  material: {
    palabras: [/\bmaterial\b/, /\bllev(?:ar|o)\b/, /\bneopreno\b/, /\bzapatill/, /\bropa\b/, /\bmochila\b/, /\breglament/, /\bnormativ/, /\bnormas?\b/, /\bdescalific/, /\bsancion/],
    secciones: ["material"],
    consultas: [],
  },
  tiempo: {
    palabras: [
      /\bclima\b/,
      /\bcalor\b/,
      /\bfrio\b/,
      /\bllov/,
      /\blluvi/,
      /\bviento\b/,
      /\btemperatura/,
      /\bhumedad\b/,
      /\bamanec/,
      /\bpuesta de sol\b/,
      /\bprevision\b/,
      /\bque tiempo\b/,
      /\btiempo (?:va a hacer|hara|hace)\b/,
      /\bel tiempo\b(?! (?:final|previsto|objetivo))/,
    ],
    secciones: ["tiempo"],
    consultas: [["cifra_del_informe", { clave: "tiempo" }]],
  },
  logistica: {
    palabras: [/\bdorsal\b/, /\brecog/, /\bferia\b/, /\bconsigna\b/, /\baparca/, /\btransporte\b/, /\bautobus\b/, /\bmetro\b/, /\btren\b/, /\blogistic/, /\bmeta\b/],
    secciones: ["logistica"],
    consultas: [
      ["logistica", { clave: "dorsal" }],
      ["logistica", { clave: "consigna" }],
      ["logistica", { clave: "feria" }],
      ["logistica", { clave: "transporte" }],
    ],
  },
  recorrido: {
    palabras: [/\brecorrido\b/, /\bdesnivel\b/, /\bcuestas?\b/, /\bsubidas?\b/, /\bbajadas?\b/, /\bperfil\b/, /\bcircuito\b/, /\bvueltas?\b/, /\bdistancia\b/, /\bcortes?\b/, /\btiempo limite\b/],
    secciones: ["recorrido", "prueba"],
    consultas: [
      ["dato_de_la_prueba", { campo: "recorrido_carrera" }],
      ["dato_de_la_prueba", { campo: "recorrido_bici" }],
      ["dato_de_la_prueba", { campo: "recorrido_natacion" }],
      ["dato_de_la_prueba", { campo: "cortes" }],
    ],
  },
  dias_previos: {
    palabras: [/\bantes de la carrera\b/, /\bdias? (?:antes|previos)\b/, /\bque me toca\b/, /\bafinamiento\b/, /\btaper/, /\bcarga\b/, /\bsemanas?\b/, /\bcalendario\b/],
    secciones: ["dias_previos"],
    consultas: [["cifra_del_informe", { clave: "calendario" }]],
  },
};

/** Minúsculas, sin tildes y sin signos: lo que miran las palabras de cada tema. */
export function normalizarPregunta(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9/]+/g, " ")
    .trim();
}

/** El tema de la pregunta: el que casa con más palabras (empate: el primero de `TEMAS`); `null` si ninguno. */
export function temaDeLaPregunta(pregunta: string): Tema | null {
  const t = normalizarPregunta(pregunta);
  let mejor: Tema | null = null;
  let puntos = 0;
  for (const tema of TEMAS) {
    const n = TEMA[tema].palabras.filter((p) => p.test(t)).length;
    if (n > puntos) {
      mejor = tema;
      puntos = n;
    }
  }
  return mejor;
}

/** Lo más largo que se copia de una sección: se corta en una frase entera (el resto, en el informe). */
const LARGO_MAXIMO_DE_CITA = 1200;

function recortar(texto: string): string {
  const t = texto.replace(/\s+/g, " ").trim();
  if (t.length <= LARGO_MAXIMO_DE_CITA) return t;
  const corte = t.slice(0, LARGO_MAXIMO_DE_CITA);
  const fin = Math.max(corte.lastIndexOf(". "), corte.lastIndexOf("; "));
  return `${fin > 0 ? corte.slice(0, fin + 1) : corte}…`;
}

/** Las tablas que no salen de una herramienta: las del día D, el material y lo que puede descalificar (las del informe). */
function tablasDelInforme(d: DatosDelChat, tema: Tema): TablaDelChat[] {
  const c = d.cifras;
  if (tema === "salida" && c?.dia_d && c.dia_d.filas.length > 0) {
    return [{ titulo: "El día de la carrera", columnas: ["Hora", "Qué"], filas: c.dia_d.filas.map((f) => [fmtHoraDelDiaD(f), TEXTO_DEL_DIA_D[f.clave]]) }];
  }
  if (tema === "material") {
    const fuera: TablaDelChat[] = [];
    const m = c?.material;
    if (m && m.grupos.length > 0) {
      fuera.push({ titulo: "Material", columnas: ["Cuándo", "Qué"], filas: m.grupos.flatMap((g) => g.items.map((k) => [tituloDelGrupo(g.grupo, m.bolsas), TEXTO_DE_MATERIAL[k]])) });
    }
    // La normativa no se oculta (aunque se oculte la lista de material): como en el informe.
    const normas = normativaDeLaCarrera(d.carrera, m?.neopreno ?? null);
    if (normas.length > 0) fuera.push({ titulo: "Lo que puede descalificarte", columnas: ["Qué", "Detalle"], filas: normas.map((f) => [f.que, f.detalle ?? (f.url ?? "")]) });
    return fuera;
  }
  return [];
}

/** Como mucho, tablas por respuesta (las mismas que con IA). */
const MAXIMO_DE_TABLAS = 2;

/**
 * La respuesta por reglas a una pregunta, con lo que dice el informe
 * entregado (`secciones`, la fila aprobada) y sus datos (`d`, ya sin lo
 * oculto). Nunca lanza.
 */
export function respuestaSinIa(d: DatosDelChat, secciones: readonly SeccionDelInforme[], pregunta: string): TurnoRespondido {
  const noLoSe: TurnoRespondido = { texto: SIN_IA_NO_LO_SE, citas: [], tablas: [], herramientas: [], rechazo: "sin_ia", uso: null };
  const tema = temaDeLaPregunta(pregunta);
  if (!tema) return noLoSe;
  const def = TEMA[tema];

  const citasDeTexto = def.secciones
    .filter((k) => estaVisible(secciones, k))
    .map((k) => secciones.find((s) => s.clave === k))
    .filter((s): s is SeccionDelInforme => !!s && s.texto.trim() !== "")
    .map((s) => `${s.titulo}: «${recortar(s.texto)}»`);

  const herramientas: HerramientaUsada[] = [];
  const citas: Cita[] = [];
  for (const [nombre, entrada] of def.consultas) {
    const r = ejecutar(d, nombre, entrada);
    if (r.paraElModelo.hay === false) continue;
    herramientas.push({ nombre, entrada, tabla: r.tabla });
    citas.push(...r.citas);
  }
  // Las tablas del informe, apuntadas como herramienta para que se vean igual al volver a abrir la hoja.
  for (const tabla of tablasDelInforme(d, tema)) herramientas.push({ nombre: "informe", entrada: { tema }, tabla });

  const tablas = herramientas.map((h) => h.tabla).filter((t): t is TablaDelChat => t !== null).slice(0, MAXIMO_DE_TABLAS);
  if (citasDeTexto.length === 0 && tablas.length === 0) return noLoSe;

  const texto = [RESPUESTA_AUTOMATICA, ...citasDeTexto].join("\n\n");
  // Solo se guardan las herramientas cuya tabla se enseña (o sin tabla, que dan las citas).
  const guardadas = herramientas.filter((h) => h.tabla === null || tablas.includes(h.tabla));
  // Una cita por web: dos páginas de la misma web se leerían como la misma cita repetida.
  const porWeb = citasSinRepetir(citas).filter((c, i, xs) => xs.findIndex((x) => x.tipo === c.tipo && x.texto === c.texto) === i);
  return { texto, citas: porWeb, tablas, herramientas: guardadas, rechazo: "sin_ia", uso: null };
}
