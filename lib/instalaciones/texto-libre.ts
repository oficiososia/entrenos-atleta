/**
 * Extrae ficha estructurada del texto libre de los censos municipales.
 *
 * Esto existe porque el dato bueno está publicado, pero en prosa. El campo
 * EQUIPAMIENTO del censo de polideportivos de Madrid (dataset 200186) dice
 * literalmente:
 *
 *   «Unidades deportivas cubiertas: piscina (vaso de 25 metros y vaso de
 *    enseñanza), sala ciclo, 5 salas multiusos, sauna y spa. Unidades
 *    deportivas al aire libre: piscina recreo. Acceso controlado.»
 *
 * Ahí dentro está lo único que OSM no sabe —de cuánto es el vaso— y está en
 * una frase. De ahí este módulo.
 *
 * DETERMINISTA a propósito, sin LLM. Tres motivos: el formato resultó ser
 * regular (se midió sobre los 92 polideportivos antes de escribir una línea),
 * un parser se testea contra el texto real y un modelo no, y esto se ejecuta
 * en un ingest por lotes donde pagar por token no compra nada. Si aparecen
 * municipios con prosa libre de verdad, el sitio para un extractor con modelo
 * es DETRÁS de esto, sobre lo que aquí quede sin clasificar.
 */

import type { Acceso, UsoVaso, Vaso } from "./tipos";

export type FichaTextoLibre = {
  vasos: Vaso[];
  acceso: Acceso;
};

/**
 * Largo mínimo para considerar que en un vaso se puede prescribir.
 *
 * Los estándares son 25 y 50. El censo de Madrid tiene además un vaso de 46 m
 * (uno solo, herencia de una piscina antigua) que sí sirve para nadar, así
 * que el filtro no puede ser «25 o 50» exactos. Por debajo de 20 m ya no se
 * puede montar una serie: son vasos de enseñanza mal etiquetados.
 */
const LARGO_MINIMO_NADO_M = 20;

/**
 * Erratas REALES del censo, no defensivas por si acaso. Ambas están en los
 * datos publicados a fecha 2026-08-13:
 *   - «vaso de 25 my vaso de enseñanza»  (falta el espacio antes de la «y»)
 *   - «vaso de 25 m y vaso de enseñanaza» (enseñanza con sílaba de más)
 * Si se corrigen en origen, esto sigue siendo inocuo.
 */
function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .replace(/(\d+)\s*m(?=y\b)/g, "$1 m ")
    .replace(/ense[nñ]an?aza/g, "enseñanza")
    .replace(/\s+/g, " ")
    .trim();
}

const MARCA_CUBIERTA = "unidades deportivas cubiertas";
const MARCA_AIRE_LIBRE = "unidades deportivas al aire libre";

type Seccion = { texto: string; cubierto: boolean | null };

/**
 * Parte el texto por los encabezados de sección para saber si cada vaso está
 * cubierto o al aire libre.
 *
 * No es un adorno: un vaso de 50 m al aire libre en Madrid abre de junio a
 * septiembre. Prescribir en él en enero es prescribir en una piscina cerrada,
 * y el atleta se planta allí con la sesión hecha.
 */
function partirEnSecciones(texto: string): Seccion[] {
  const marcas: Array<{ idx: number; cubierto: boolean }> = [];

  for (const [marca, cubierto] of [
    [MARCA_CUBIERTA, true],
    [MARCA_AIRE_LIBRE, false],
  ] as const) {
    let desde = 0;
    for (;;) {
      const idx = texto.indexOf(marca, desde);
      if (idx === -1) break;
      marcas.push({ idx, cubierto });
      desde = idx + marca.length;
    }
  }

  if (marcas.length === 0) return [{ texto, cubierto: null }];

  marcas.sort((a, b) => a.idx - b.idx);

  const secciones: Seccion[] = [];
  // Lo anterior al primer encabezado no está adscrito a ninguna sección:
  // cubierto queda en `null` (desconocido) en vez de asumir bajo techo.
  if (marcas[0].idx > 0) {
    secciones.push({ texto: texto.slice(0, marcas[0].idx), cubierto: null });
  }
  marcas.forEach((marca, i) => {
    const fin = i + 1 < marcas.length ? marcas[i + 1].idx : texto.length;
    secciones.push({ texto: texto.slice(marca.idx, fin), cubierto: marca.cubierto });
  });

  return secciones;
}

/**
 * Un «vaso …» con su cantidad opcional delante y su descripción detrás.
 * La descripción se corta en el primer separador o en « y », que es como el
 * censo encadena: «vaso de 25 m y vaso de enseñanza».
 */
const RE_VASO = /(\d+)?\s*vasos?\s+(?:de\s+)?([^,;.)]+?)(?=\s*[,;.)]|\s+y\s+|$)/g;

/**
 * Dimensiones tipo «25x25 metros» o «25x12,5 m». Se queda con el lado mayor:
 * la notación habitual es largo×ancho, y coger el máximo aguanta además los
 * casos en que vienen al revés.
 */
const RE_DIMENSIONES = /(\d+)\s*[x×]\s*(\d+(?:[,.]\d+)?)\s*m(?:etros)?\b(?!\s*cuadrado)/;
/**
 * Largo suelto. El `(?!\s*cuadrado)` NO es paranoia: el censo describe la
 * piscina infantil de Mistral como «49 metros cuadrados», que es SUPERFICIE.
 * Sin ese veto, el parser publicaría un vaso de 49 m que no existe — y un
 * dato inventado es peor que un hueco, porque el atleta se fía.
 */
const RE_LARGO_SIMPLE = /(\d+)\s*m(?:etros)?\b(?!\s*cuadrado)/;

function extraerLargo(texto: string): number | null {
  const dim = RE_DIMENSIONES.exec(texto);
  if (dim) {
    const a = Number.parseInt(dim[1], 10);
    const b = Number.parseFloat(dim[2].replace(",", "."));
    return Math.max(a, Math.round(b));
  }
  const simple = RE_LARGO_SIMPLE.exec(texto);
  return simple ? Number.parseInt(simple[1], 10) : null;
}

function clasificarUso(descriptor: string, largoM: number | null): UsoVaso {
  // Las palabras mandan sobre la medida: si algo se llama «infantil», da
  // igual lo que mida, no se nada ahí.
  if (/ense[nñ]anza/.test(descriptor)) return "ensenanza";
  if (/infantil|chapoteo/.test(descriptor)) return "infantil";
  if (/recreo/.test(descriptor)) return "recreo";
  if (largoM !== null && largoM >= LARGO_MINIMO_NADO_M) return "nado";
  return "otro";
}

function extraerVasos(seccion: Seccion): Vaso[] {
  const vasos: Vaso[] = [];

  RE_VASO.lastIndex = 0;
  for (;;) {
    const m = RE_VASO.exec(seccion.texto);
    if (m === null) break;

    const cantidad = m[1] ? Number.parseInt(m[1], 10) : 1;
    const descriptor = m[2].trim();
    const largoM = extraerLargo(descriptor);

    vasos.push({
      largoM,
      uso: clasificarUso(descriptor, largoM),
      cubierto: seccion.cubierto,
      cantidad: Number.isFinite(cantidad) && cantidad > 0 ? cantidad : 1,
    });
  }

  return vasos;
}

/**
 * Piscinas que llevan la medida colgando de ELLAS y no de un «vaso»:
 *   «2 piscinas de 25 metros y 1 vaso de enseñanza»   (Moscardó)
 *   «piscina polivalente (25x25 metros)»              (Mistral)
 *
 * Se descubrieron pasando el parser por los 92 polideportivos del censo, no
 * leyendo la muestra: con solo la forma «vaso de N m» se perdían dos centros
 * con piscina perfectamente nadable.
 *
 * La cola se corta ANTES del siguiente «vaso» o «piscina» (el `(?!…)` dentro
 * del cuantificador). Ese corte hace dos trabajos a la vez:
 *
 *  - evita contar dos veces: en «piscina (vaso de 25 m…)» la medida ya la
 *    cogió `extraerVasos`, y aquí la cola se queda en «(» — sin medida;
 *  - evita heredar el adjetivo del vecino. Sin él, en «piscina polivalente
 *    (25x25 metros) y piscina infantil (49 m²)» la cola de la PRIMERA llegaba
 *    hasta «infantil» y el vaso de 25 nadable se clasificaba como infantil.
 */
function extraerPiscinasMedidas(seccion: Seccion): Vaso[] {
  const vasos: Vaso[] = [];
  const re = /(\d+)?\s*piscinas?\s+((?:(?!vasos?\b|piscinas?\b)[^,;.]){0,60})/g;

  for (;;) {
    const m = re.exec(seccion.texto);
    if (m === null) break;

    const cola = m[2];
    const largoM = extraerLargo(cola);
    if (largoM === null) continue;

    const cantidad = m[1] ? Number.parseInt(m[1], 10) : 1;
    vasos.push({
      largoM,
      uso: clasificarUso(cola, largoM),
      cubierto: seccion.cubierto,
      cantidad: Number.isFinite(cantidad) && cantidad > 0 ? cantidad : 1,
    });
  }

  return vasos;
}

/**
 * Piscinas mencionadas sin desglose de vasos: «piscina recreo», «piscina
 * climatizada». Se emite un vaso con `largoM: null` en vez de descartarlas.
 *
 * La diferencia importa: un array vacío significa «no hay piscina», y esto
 * otro significa «hay piscina y no sabemos la medida». Tragarse el segundo
 * caso haría desaparecer del mapa instalaciones que sí existen.
 */
function piscinasSinDesglose(seccion: Seccion): Vaso[] {
  if (!/piscina/.test(seccion.texto)) return [];

  const vasos: Vaso[] = [];
  const re = /piscinas?\s*([^,;.(]{0,24})/g;
  for (;;) {
    const m = re.exec(seccion.texto);
    if (m === null) break;
    const cola = m[1].trim();
    vasos.push({
      largoM: null,
      uso: clasificarUso(cola, null),
      cubierto: seccion.cubierto,
      cantidad: 1,
    });
  }
  return vasos;
}

/**
 * «Acceso controlado» en el censo de Madrid (81 de los 92 polideportivos)
 * significa taquilla o carné: para el atleta, se paga. «Acceso libre» es el
 * de las instalaciones básicas —pistas de barrio— y ahí sí se entra y ya.
 * Cualquier otra cosa se queda en `desconocido` antes que adivinar.
 */
function extraerAcceso(texto: string): Acceso {
  if (/acceso\s+libre/.test(texto)) return "libre";
  if (/acceso\s+controlado/.test(texto)) return "pago";
  return "desconocido";
}

export function parsearEquipamiento(
  textoOriginal: string | null | undefined,
): FichaTextoLibre {
  if (!textoOriginal) return { vasos: [], acceso: "desconocido" };

  const texto = normalizar(textoOriginal);
  const secciones = partirEnSecciones(texto);

  const vasos: Vaso[] = [];
  for (const seccion of secciones) {
    const medidos = [...extraerVasos(seccion), ...extraerPiscinasMedidas(seccion)];
    // El desglose gana: solo si la sección no ha dado NINGÚN vaso se recurre
    // al apaño de «hay piscina, medida desconocida».
    vasos.push(...(medidos.length > 0 ? medidos : piscinasSinDesglose(seccion)));
  }

  return { vasos, acceso: extraerAcceso(texto) };
}
