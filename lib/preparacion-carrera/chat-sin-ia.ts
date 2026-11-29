/**
 * EL CHAT SIN IA: la respuesta por REGLAS de «Pregúntale a tu carrera» cuando
 * no hay IA (sin `ANTHROPIC_API_KEY` o sin el secreto para guardar lo que
 * responde). Gratis: no llama a nadie. QA 29-nov: sin IA el chat solo decía
 * «El chat aún no está disponible».
 *
 * Qué hace con una pregunta:
 *   1. busca su TEMA por SEÑALES CON PESO (`temaDeLaPregunta`, QA 29-nov):
 *      avituallamientos, salida y hora, sus tomas, comer y beber, ritmo, material y
 *      normativa, el tiempo, logística, recorrido y desnivel, días previos y
 *      sitios cerca. Gana el que más suma si llega al umbral; los verbos de
 *      relleno («llevar», «poder», «tener») no suman solos, y lo que no es
 *      del informe (perro, música, quien acompaña, lo médico) es «no lo sé»;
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
import type { TipoDelEntorno } from "./entorno-del-informe";
import type { ClaveDeSeccion, SeccionDelInforme } from "./modelo";
import { estaVisible } from "./motor/secciones";

export const TEMAS = ["avituallamientos", "salida", "tomas", "comer_y_beber", "ritmo", "material", "tiempo", "logistica", "recorrido", "dias_previos", "cerca"] as const;
export type Tema = (typeof TEMAS)[number];

type Consulta = readonly [NombreDeHerramienta, Record<string, unknown>];

/**
 * Una SEÑAL de un tema: una expresión sobre la pregunta normalizada
 * (`normalizarPregunta`) y lo que pesa. Peso 2 o más: basta sola (un
 * sustantivo del tema: «avituallamiento», «dorsal», «hidratos»). Peso 1:
 * apunta, pero sola no llega al umbral («gel», «hora», «semana»).
 *
 * LOS VERBOS DE RELLENO NO SON SEÑAL (QA 29-nov: «¿puedo llevar a mi perro a
 * la carrera?» salía con la tabla del material por «llevar»): «llevar»,
 * «poder», «tener», «hacer» no pesan nada solos; «llevar» solo cuenta junto a
 * un OBJETO de carrera («llevar geles», «llevo neopreno»). Y «carrera»,
 * «prueba», «maratón» tampoco: están en casi todas las preguntas.
 */
type Senal = readonly [RegExp, number];

/** Lo mínimo que tiene que sumar un tema para contestar con él. Por debajo, «no lo sé». */
export const UMBRAL_DEL_TEMA = 2;

interface DefinicionDelTema {
  senales: readonly Senal[];
  /** Las secciones del informe cuyo texto se copia. */
  secciones: readonly ClaveDeSeccion[];
  /** Las consultas del chat cuyas tablas y citas se añaden (las de «cerca» dependen de la pregunta). */
  consultas: readonly Consulta[] | ((t: string) => readonly Consulta[]);
}

/** Objetos que se llevan a una carrera: con «llevar» delante, la pregunta es de material. */
const OBJETO_DE_CARRERA =
  "(?:geles?|zapatill\\w*|ropa|mochila|neopreno|casco|gafas|gorra|visera|chip|reloj|pulsometro|cinturon|portadorsal|bidon\\w*|botell\\w*|chubasquero|cortavientos|manguitos|camiseta|calcetines|mallas|vaselina|antirroz\\w*|frontal|silbato|manta)";

/** El tipo de sitio que se busca cerca, por sus palabras (`cerca_de`). */
const SITIOS: ReadonlyArray<readonly [RegExp, TipoDelEntorno]> = [
  [/\b(?:hotel\w*|hostal\w*|alojamiento|alojarme|dormir|albergue)\b/, "hotel"],
  [/\b(?:supermercados?|super|mercadona|lidl|carrefour|aldi|alimentacion)\b/, "supermercado"],
  [/\bfarmacias?\b/, "farmacia"],
  [/\b(?:urgencias|hospital\w*|centro de salud)\b/, "urgencias"],
  [/\b(?:aparcamientos?|aparcar|parking)\b/, "aparcamiento"],
  [/\bestacion(?:es)?\b/, "estacion"],
  [/\bfuentes?\b/, "fuente"],
  [/\bparques?\b/, "parque"],
  [/\b(?:que ver|turismo|visitar|monumentos?)\b/, "atraccion"],
];

/** Las consultas de «cerca»: el sitio que nombra, desde la meta si la nombra (si no, la salida) y, si pregunta si abre, el día. */
function consultasDeCerca(t: string): Consulta[] {
  const sitio = SITIOS.find(([re]) => re.test(t));
  if (!sitio) return [];
  const entrada: Record<string, unknown> = { tipo: sitio[1], desde: /\bmeta\b/.test(t) ? "meta" : "salida" };
  if (/\b(?:abre|abren|abierto|abiertos|cierra|cierran|horario)\b/.test(t)) {
    entrada.abierto = { dia: /\b(?:dia antes|la vispera|noche antes)\b/.test(t) ? "dia_antes" : "dia_carrera" };
  }
  return [["cerca_de", entrada]];
}

const TEMA: Record<Tema, DefinicionDelTema> = {
  avituallamientos: {
    senales: [
      [/\bavituall\w*/, 3],
      [/\bpuestos?\b/, 2],
      [/\bisotonic\w*/, 2],
      [/\b(?:hay|dan|dais|reparten|ponen|encuentro|habra)\b(?: \w+){0,3} (?:agua|geles?|fruta|bebida|isotonic\w*|coca ?cola|platano)\b/, 2],
      [/\bagua\b/, 2],
      [/\bgel(?:es)?\b/, 1],
      [/\bfruta\b/, 1],
    ],
    secciones: ["avituallamientos"],
    consultas: [["dato_de_la_prueba", { campo: "avituallamientos" }]],
  },
  salida: {
    senales: [
      [/\bsalida\b/, 2],
      [/\bcajon(?:es)?\b/, 2],
      [/\bdespert\w*/, 2],
      [/\bmadrug\w*/, 2],
      [/\bdia d\b/, 2],
      [/\b(?:empieza|comienza|arranca|sale) la (?:carrera|prueba|maraton|media)\b/, 2],
      [/\bcuando (?:empieza|comienza|arranca|salgo|se sale)\b/, 2],
      // «¿A qué hora…?» sola no es la salida: «¿a qué hora amanece?», «¿a qué hora cierra la consigna?».
      [/\ba que hora\b/, 1],
      [/\b(?:empieza|comienza|arranca|salgo)\b/, 1],
      [/\bdia de la carrera\b/, 1],
    ],
    secciones: ["dia_d"],
    consultas: [
      ["dato_de_la_prueba", { campo: "hora_salida" }],
      ["logistica", { clave: "salida" }],
    ],
  },
  /**
   * Las TOMAS del informe (NUTRICION-TOMAS §7): «¿cuándo me tomo el gel?», «¿el
   * gel de la carrera me sirve?», «¿cuántos geles llevo?», la cafeína. Va antes
   * que «comer y beber»: a igualdad, la pregunta es de sus tomas. Sin tomas en
   * el informe (uno de antes del 29-nov), contesta con el texto de «Hidratos,
   * bebida y sodio», como «comer y beber».
   */
  tomas: {
    senales: [
      [/\btomas\b/, 2],
      [/\b(?:cuando|en que km|en que kilometro|en que minuto|a que hora|donde|cada cuanto) (?:me )?(?:tomo|tomar|tomarme|tomarlo|tomarla|tomarlos|tomarlas)\b/, 3],
      [/\bcada cuanto\b/, 2],
      [/\bque (?:me )?tomo (?:en|durante)\b/, 3],
      [/\b(?:gel(?:es)?|barritas?|gominolas?|productos?|lo que dan)\b(?: \w+){0,5} sirv\w*/, 3],
      [/\bsirv\w*(?: \w+){0,4} (?:gel(?:es)?|barritas?|gominolas?|productos?)\b/, 3],
      [/\bgel(?:es)? de (?:la carrera|la organizacion|los puestos|carrera)\b/, 2],
      [/\bcuantos (?:geles|sobres|barritas|gominolas)\b/, 3],
      [/\bcafeina\b/, 3],
      [/\bsirv\w*/, 1],
      [/\bgel(?:es)?\b/, 1],
      [/\b(?:tomo|tomar|tomarme)\b/, 1],
    ],
    secciones: ["nutricion"],
    // Si pregunta por lo que da la carrera, primero los puestos (con «¿te sirve?»); si no, sus tomas.
    consultas: (t) =>
      /\b(?:sirv\w*|de la carrera|de la organizacion|puestos?|avituall\w*|dan|reparten)\b/.test(t)
        ? [
            ["dato_de_la_prueba", { campo: "avituallamientos" }],
            ["cifra_del_informe", { clave: "tomas" }],
          ]
        : [
            ["cifra_del_informe", { clave: "tomas" }],
            ["cifra_del_informe", { clave: "hidratos" }],
          ],
  },
  comer_y_beber: {
    senales: [
      [/\b(?:carbo)?hidrat\w*/, 2],
      [/\bcom(?:er|ida|idas)\b/, 2],
      // «como» de comer, no el interrogativo: «cómo» con tilde ya llega como `comoq`.
      [/\b(?:que|cuanto|cuando|donde) como\b/, 2],
      [/\bcomo (?:durante|antes|despues|por hora|cada|en carrera|en la carrera)\b/, 2],
      [/\b(?:desayun\w*|cenar|cena|ceno)\b/, 2],
      [/\bbeb(?:er|o)\b/, 2],
      [/\bcuanta agua\b/, 2],
      [/\bsodio\b/, 2],
      [/\bsales\b/, 2],
      [/\belectrolit\w*/, 2],
      [/\bcafeina\b/, 2],
      [/\bnutric\w*/, 2],
      [/\bbarritas?\b/, 2],
      [/\bbebida\b/, 1],
      [/\bagua\b/, 1],
      [/\bgel(?:es)?\b/, 1],
      [/\b(?:tomo|tomar|tomarme)\b/, 1],
      [/\bgramos\b/, 1],
      [/\bpor hora\b/, 1],
      [/\b(?:pasta|platano|arroz)\b/, 1],
    ],
    secciones: ["nutricion"],
    consultas: [
      ["cifra_del_informe", { clave: "hidratos" }],
      ["cifra_del_informe", { clave: "bandas" }],
    ],
  },
  ritmo: {
    senales: [
      [/\britmos?\b/, 2],
      [/\btiempo (?:final|previsto|objetivo)\b/, 2],
      [/\bmarca\b/, 2],
      [/\bestrategia\b/, 2],
      [/\bpor (?:km|kilometro)\b/, 2],
      [/\bmin ?\/ ?km\b/, 2],
      [/\bvelocidad\b/, 2],
      [/\btard(?:ar|are|aria|o)\b/, 2],
      [/\bsalir (?:rapido|fuerte|lento|despacio)\b/, 2],
      [/\b(?:pulso|pulsaciones|vatios|potencia)\b/, 2],
      [/\bobjetivo\b/, 1],
    ],
    secciones: ["gestion"],
    consultas: [["cifra_del_informe", { clave: "ritmo" }]],
  },
  material: {
    senales: [
      [/\bmaterial\b/, 2],
      [/\bneopreno\b/, 2],
      [/\bzapatill\w*/, 2],
      [/\bropa\b/, 2],
      [/\bmochila\b/, 2],
      [/\breglament\w*/, 2],
      [/\bnormativ\w*/, 2],
      [/\bnormas?\b/, 2],
      [/\bdescalific\w*/, 2],
      [/\bsancion\w*/, 2],
      [/\bque (?:me )?(?:llevo|tengo que llevar|hay que llevar|debo llevar|necesito)\b/, 2],
      [new RegExp(`\\bllev\\w*(?: \\w+){0,3} ${OBJETO_DE_CARRERA}\\b`), 2],
      [/\b(?:prohibid\w*|permitid\w*|obligatori\w*)\b/, 1],
    ],
    secciones: ["material"],
    consultas: [],
  },
  tiempo: {
    senales: [
      [/\bclima\b/, 2],
      [/\bcalor\b/, 2],
      [/\bfrio\b/, 2],
      [/\bllov\w*/, 2],
      [/\blluvi\w*/, 2],
      [/\bviento\b/, 2],
      [/\btemperatura\w*/, 2],
      [/\bhumedad\b/, 2],
      [/\bamanec\w*/, 2],
      [/\b(?:puesta de sol|se hace de noche|luz)\b/, 2],
      [/\bprevision\b/, 2],
      [/\bque tiempo\b/, 2],
      [/\btiempo (?:va a hacer|hara|hace)\b/, 2],
      [/\bel tiempo\b(?! (?:final|previsto|objetivo|limite|de corte))/, 2],
    ],
    secciones: ["tiempo"],
    consultas: [["cifra_del_informe", { clave: "tiempo" }]],
  },
  logistica: {
    senales: [
      [/\bdorsal(?:es)?\b/, 2],
      [/\brecog\w*/, 2],
      [/\bferia\b/, 2],
      [/\bconsigna\b/, 2],
      [/\bguardarropa\b/, 2],
      [/\btransporte\b/, 2],
      [/\bautobus\w*/, 2],
      [/\bmetro\b/, 2],
      [/\btren\b/, 2],
      [/\blogistic\w*/, 2],
      [/\bmeta\b/, 2],
      // «¿Cómo llego a la salida?» es de transporte, no de la hora de salida.
      [/\b(?:comoq|como) (?:llego|voy|ir|se llega)\b/, 3],
      [/\bbolsa\b/, 1],
    ],
    secciones: ["logistica"],
    consultas: [
      ["logistica", { clave: "dorsal" }],
      ["logistica", { clave: "consigna" }],
      ["logistica", { clave: "feria" }],
      ["logistica", { clave: "transporte" }],
    ],
  },
  recorrido: {
    senales: [
      [/\brecorrido\b/, 2],
      [/\bdesnivel\b/, 2],
      [/\bcuestas?\b/, 2],
      [/\bsubidas?\b/, 2],
      [/\b(?:repechos?|pendientes?|altimetria|llano)\b/, 2],
      [/\bperfil\b/, 2],
      [/\bcircuito\b/, 2],
      [/\bvueltas?\b/, 2],
      [/\bcortes?\b/, 2],
      [/\btiempo limite\b/, 2],
      [/\bpor donde (?:pasa|va)\b/, 2],
      [/\bdistancia\b/, 1],
      [/\bbajadas?\b/, 1],
    ],
    secciones: ["recorrido", "prueba"],
    consultas: [
      ["dato_de_la_prueba", { campo: "recorrido_carrera" }],
      ["dato_de_la_prueba", { campo: "recorrido_bici" }],
      ["dato_de_la_prueba", { campo: "recorrido_natacion" }],
      ["dato_de_la_prueba", { campo: "cortes" }],
    ],
  },
  dias_previos: {
    senales: [
      [/\bdias? (?:antes|previos)\b/, 2],
      [/\bque me toca\b/, 2],
      [/\bafinamiento\b/, 2],
      [/\btaper\w*/, 2],
      [/\bcalendario\b/, 2],
      [/\bultimas? semanas?\b/, 2],
      [/\bantes de la carrera\b/, 1],
      [/\bsemanas?\b/, 1],
      [/\bcarga\b/, 1],
      [/\bentren\w*/, 1],
      [/\bdescans\w*/, 1],
    ],
    secciones: ["dias_previos"],
    consultas: [["cifra_del_informe", { clave: "calendario" }]],
  },
  cerca: {
    // Un sitio con nombre manda: «el hotel más cerca de la salida» es de sitios, no de la salida.
    senales: SITIOS.map(([re]) => [re, 3] as const),
    secciones: ["entorno"],
    consultas: consultasDeCerca,
  },
};

/**
 * Lo que NO es del informe aunque nombre la carrera («¿puedo llevar a mi
 * perro a la carrera?», la música, quien acompaña, quién ganó, lo médico):
 * «no lo sé» y el botón a su entrenador, aunque la pregunta nombre también
 * algo de un tema.
 */
const FUERA_DEL_INFORME: readonly RegExp[] = [
  /\b(?:perr[oa]s?|mascotas?|gat[oa]s?)\b/,
  /\b(?:musica|auriculares|spotify|cancion\w*|altavoz)\b/,
  /\b(?:acompan\w*|familia\w*|novi[oa]s?|pareja|marido|mujer|amig[oa]s?|hij[oa]s?|nin[oa]s?|carrito|cochecito|bebes?)\b/,
  /\b(?:gano|ganador\w*|ganara|record|premios?|podio|clasificacion|inscri\w*|devolucion|precio)\b/,
  /\b(?:medicamento\w*|ibuprofeno|paracetamol|pastillas?|lesion\w*|dolor\w*|medico)\b/,
  /\b(?:fotos?|video\w*|retransmi\w*|television)\b/,
];

/**
 * Minúsculas, sin tildes y sin signos: lo que miran las señales de cada tema.
 * «Cómo» CON tilde (el interrogativo) queda `comoq`, para no leerlo como
 * «como» de comer.
 */
export function normalizarPregunta(texto: string): string {
  return texto
    .toLowerCase()
    .replace(/(^|[^\p{L}])cómo(?=$|[^\p{L}])/gu, "$1comoq")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9/]+/g, " ")
    .trim();
}

/** Lo que suma cada tema con una pregunta YA normalizada. */
export function puntosDeLosTemas(t: string): Record<Tema, number> {
  return Object.fromEntries(TEMAS.map((tema) => [tema, TEMA[tema].senales.reduce((n, [re, peso]) => n + (re.test(t) ? peso : 0), 0)])) as Record<Tema, number>;
}

/**
 * El tema de la pregunta: el que más suma (empate: el primero de `TEMAS`), si
 * llega a `UMBRAL_DEL_TEMA`; `null` si ninguno llega o si es de algo que no
 * está en el informe (`FUERA_DEL_INFORME`).
 */
export function temaDeLaPregunta(pregunta: string): Tema | null {
  const t = normalizarPregunta(pregunta);
  if (FUERA_DEL_INFORME.some((re) => re.test(t))) return null;
  const puntos = puntosDeLosTemas(t);
  let mejor: Tema | null = null;
  for (const tema of TEMAS) {
    if (puntos[tema] >= UMBRAL_DEL_TEMA && (mejor === null || puntos[tema] > puntos[mejor])) mejor = tema;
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
  const consultas = typeof def.consultas === "function" ? def.consultas(normalizarPregunta(pregunta)) : def.consultas;

  const citasDeTexto = def.secciones
    .filter((k) => estaVisible(secciones, k))
    .map((k) => secciones.find((s) => s.clave === k))
    .filter((s): s is SeccionDelInforme => !!s && s.texto.trim() !== "")
    .map((s) => `${s.titulo}: «${recortar(s.texto)}»`);

  const herramientas: HerramientaUsada[] = [];
  const citas: Cita[] = [];
  for (const [nombre, entrada] of consultas) {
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
