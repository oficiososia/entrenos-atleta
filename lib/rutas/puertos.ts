import { distanciaHaversineM, type Punto } from "@/lib/geo";

import {
  adelgazar,
  construirUrl,
  destino,
  enTandas,
  parsearTrazado,
  rumboHacia,
  salidaEnRejilla,
  type RespuestaBrouter,
  type Trazado,
} from "./bucles";

/**
 * PUERTOS en bici: qué puertos de montaña hay a la distancia que pide la
 * salida y una ruta desde donde está el atleta hasta arriba y de vuelta,
 * subiendo por un lado y bajando por otro siempre que se pueda.
 *
 * Decisiones del atleta (26-oct-2026): los puertos salen de OpenStreetMap
 * (`mountain_pass=yes` sobre una carretera asfaltada, ver
 * `consultaPuertosEnCarretera`) y la ruta, del perfil de poco tráfico de
 * BRouter. Nada de Strava ni de rutas de otros atletas. Las carreteras principales se
 * avisan y se deja elegir: no se descarta ninguna ruta por eso.
 *
 * Puro: las consultas a Overpass y a BRouter se pasan por parámetro o viven en
 * `puertos-queries.ts`. Lo llama `app/(app)/donde-entrenar/acciones-puertos.ts`.
 */

export type Puerto = {
  /** El id del nodo de OSM. */
  id: string;
  nombre: string;
  altitudM: number | null;
  punto: Punto;
};

export type RutaAlPuerto = {
  id: string;
  puerto: Puerto;
  largoM: number;
  desnivelM: number;
  principalM: number;
  /** `false` = ida y vuelta por la misma carretera (no había otra segura). */
  circular: boolean;
  /** Qué parte de la ruta se pisa dos veces, en %. */
  solapePct: number;
  /** Respecto a la distancia pedida, en %. `null` si no se pidió distancia. */
  desvioPct: number | null;
  /** Trazado [lat, lon] adelgazado, listo para Leaflet. */
  coords: Array<[number, number]>;
};

// ─────────────────────────────────────────────────────────────────────────
// La consulta a Overpass y su lectura
// ─────────────────────────────────────────────────────────────────────────

/**
 * Las vías que cuentan como CARRETERA para un puerto. Sin `track` ni `path`:
 * medido el 26-oct-2026 a 80 km de Madrid hay 118 nodos `mountain_pass=yes` y
 * solo 34 están en una de estas; el resto son collados de sendero (Collado del
 * Piornal, 2.074 m) o de pista (la Fuenfría), a los que no se sube con una bici
 * de carretera. Las carreteras principales SÍ cuentan: un puerto en una carretera principal es un
 * puerto (Navacerrada va por la M-601), y lo que pase por ella se avisa.
 */
const VIAS_DE_CARRETERA = "motorway|trunk|primary|secondary|tertiary|unclassified|residential";

/**
 * Los puertos en carretera alrededor de `centro`.
 *
 * `node.p.wn` es la intersección de dos conjuntos: los puertos (`.p`) que
 * además son nodo de alguna de esas carreteras (`.wn`). Es lo que distingue
 * el puerto que se sube en bici del collado al que se llega andando. Medido el
 * 26-oct-2026 a 80-90 km de Madrid en `overpass.openstreetmap.fr`: 2 s y
 * 10 KB, 38 puertos.
 *
 * SIN `["name"]` en la consulta, aunque solo sirven los que tienen nombre: con
 * ese filtro la MISMA consulta tardaba 9-10 s (cuatro veces medido) y sin él,
 * 2 s; el que no tiene nombre (uno de 39) lo descarta `parsearPuertos`.
 */
export function consultaPuertosEnCarretera(centro: Punto, radioM: number): string {
  const lugar = `${Math.round(radioM)},${centro.lat.toFixed(4)},${centro.lon.toFixed(4)}`;
  return (
    `[out:json][timeout:25];` +
    `node(around:${lugar})["mountain_pass"="yes"]->.p;` +
    `way(bn.p)[highway~"^(${VIAS_DE_CARRETERA})$"]->.w;` +
    `node(w.w)->.wn;` +
    `node.p.wn;` +
    `out body;`
  );
}

type RespuestaOverpass = {
  elements?: Array<{
    type?: string;
    id?: number;
    lat?: number;
    lon?: number;
    tags?: Record<string, string>;
  }>;
};

/** Minúsculas y sin tildes: «Puerto de la Morcuera» y «morcuera» se encuentran. */
export function normalizarNombre(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9ñ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * A menos de esto, dos puertos con el mismo nombre son el mismo: OSM a veces
 * tiene el nodo duplicado (el de la carretera y el del cartel).
 */
const MISMO_PUERTO_M = 3_000;

export function parsearPuertos(datos: RespuestaOverpass): Puerto[] {
  const puertos: Puerto[] = [];
  for (const e of datos.elements ?? []) {
    const nombre = e.tags?.name?.trim();
    if (e.type !== "node" || !nombre || typeof e.lat !== "number" || typeof e.lon !== "number") continue;
    const punto = { lat: e.lat, lon: e.lon };
    const repetido = puertos.some(
      (p) =>
        normalizarNombre(p.nombre) === normalizarNombre(nombre) &&
        distanciaHaversineM(p.punto, punto) < MISMO_PUERTO_M,
    );
    if (repetido) continue;
    const ele = Number.parseFloat((e.tags?.ele ?? "").replace(",", "."));
    puertos.push({
      id: String(e.id),
      nombre,
      altitudM: Number.isFinite(ele) ? Math.round(ele) : null,
      punto,
    });
  }
  return puertos;
}

// ─────────────────────────────────────────────────────────────────────────
// Qué puertos se proponen
// ─────────────────────────────────────────────────────────────────────────

/**
 * Km de ruta circular por km en línea recta hasta el puerto. Medido el
 * 26-oct-2026 desde la Puerta del Sol con `fastbike-lowtraffic` a Morcuera,
 * Navacerrada, Canencia y Abantos (46-51 km en línea recta) con el vía-punto de
 * vuelta a un lado (`puntosAlPuerto`): de 2,97 a 3,53, mediana 3,1. Es más del
 * doble porque la carretera se aparta de la recta (×1,2-1,4) y la vuelta da un
 * rodeo para no repetir la ida. Ida y vuelta pura sale 2,4-2,8.
 *
 * O sea: un puerto a 25 km en línea recta es una salida de ~80 km. Es lo que
 * hay que recalibrar si las fichas se van de largo o de corto.
 */
export const KM_RUTA_POR_KM_RECTO = 3.1;

/** Margen alrededor de la distancia ideal: un puerto a ±25 % de la recta ideal todavía cuadra. */
const MARGEN_DISTANCIA = 0.25;

/** Dos puertos a menos de esto no son dos propuestas: Navacerrada y Cotos están a 4 km. */
const PUERTOS_DISTINTOS_M = 8_000;

/**
 * Altitud mínima de un puerto que se PROPONE. Decisión del usuario (27-oct-2026):
 * fuera los que no traen altitud en OSM (Portillo de Valdeleganar) y los altos
 * pequeños (La Marañosa, Galapagar a 900 m pasa justo). Solo filtra las
 * propuestas por distancia: si el atleta nombra un puerto, se le traza igual.
 */
export const ALTITUD_MINIMA_PUERTO_M = 800;

/**
 * Los `max` puertos que mejor cuadran con una salida de `objetivoM`, del que
 * más se ajusta al que menos, y sin dos casi en el mismo sitio.
 */
export function puertosAlcanzables(
  origen: Punto,
  puertos: Puerto[],
  objetivoM: number,
  max: number,
): Puerto[] {
  const ideal = objetivoM / KM_RUTA_POR_KM_RECTO;
  const candidatos = puertos
    .filter((p) => p.altitudM != null && p.altitudM >= ALTITUD_MINIMA_PUERTO_M)
    .map((p) => ({ p, d: distanciaHaversineM(origen, p.punto) }))
    .filter(({ d }) => Math.abs(d - ideal) <= ideal * MARGEN_DISTANCIA)
    .sort((a, b) => Math.abs(a.d - ideal) - Math.abs(b.d - ideal));

  const elegidos: Puerto[] = [];
  for (const { p } of candidatos) {
    if (elegidos.length >= max) break;
    if (elegidos.some((e) => distanciaHaversineM(e.punto, p.punto) < PUERTOS_DISTINTOS_M)) continue;
    elegidos.push(p);
  }
  return elegidos;
}

/** Lo que sobra al buscar por nombre: «puerto de la», «alto del»… */
const RE_PREFIJO = /^(?:(?:puerto|alto|collado|portillo|puerto de montana)\s+)?(?:(?:de|del)\s+)?(?:(?:la|el|los|las)\s+)?/;

/**
 * El puerto que el atleta nombra («la Morcuera», «Navacerrada»), entre los
 * cercanos. Si el nombre casa con varios, el más cercano: hay dos «Puerto de
 * San Juan» a 50 km de Madrid.
 */
export function puertoPorNombre(origen: Punto, puertos: Puerto[], nombre: string): Puerto | null {
  const buscado = normalizarNombre(nombre).replace(RE_PREFIJO, "");
  if (buscado.length < 3) return null;
  const casan = puertos.filter((p) => {
    const suyo = normalizarNombre(p.nombre);
    return suyo.includes(buscado) || suyo.replace(RE_PREFIJO, "") === buscado;
  });
  if (casan.length === 0) return null;
  return casan.reduce((a, b) =>
    distanciaHaversineM(origen, a.punto) <= distanciaHaversineM(origen, b.punto) ? a : b,
  );
}

// ─────────────────────────────────────────────────────────────────────────
// La ruta al puerto
// ─────────────────────────────────────────────────────────────────────────

export type Variante = "izquierda" | "derecha" | "ida";

/**
 * Cuánto se aparta de la recta, a mitad de camino, el vía-punto de la vuelta:
 * 0,35 de la distancia al puerto. Medido el 26-oct-2026 en cinco puertos de
 * Madrid contra otras dos formas (el vía-punto MÁS ALLÁ del puerto, a ±70°):
 * a un lado da rutas un 15-25 % más cortas y con menos solape (15-47 % frente a
 * 12-94 %), porque más allá del puerto muchas veces no hay carretera y BRouter
 * vuelve por donde subió.
 */
const DESVIO_LATERAL = 0.35;

/**
 * Los vía-puntos de cada variante. La salida va SIEMPRE redondeada a la rejilla
 * (`salidaEnRejilla`): a BRouter no le llega el portal de casa. El puerto sí
 * va exacto: es un sitio público y es donde tiene que pasar la ruta.
 *
 *  · izquierda / derecha: salida → puerto → un punto a un lado de la recta, a
 *    mitad de camino → salida. Sube por un lado y baja por otro.
 *  · ida: salida → puerto → salida, por la misma carretera.
 */
export function puntosAlPuerto(
  origen: Punto,
  puerto: Puerto,
  variante: Variante,
  desvioLateral: number = DESVIO_LATERAL,
): Punto[] {
  const salida = salidaEnRejilla(origen);
  if (variante === "ida") return [salida, puerto.punto, salida];
  const d = distanciaHaversineM(salida, puerto.punto);
  const rumbo = rumboHacia(salida, puerto.punto);
  const mitad = destino(salida, rumbo, d / 2);
  const lado = destino(mitad, (rumbo + (variante === "izquierda" ? 270 : 90)) % 360, d * desvioLateral);
  return [salida, puerto.punto, lado, salida];
}

/**
 * Si la mejor vuelta circular se pasa más de esto de lo pedido, se prueba UNA
 * vez por el mismo lado con el vía-punto a la mitad de distancia de la recta
 * (`DESVIO_LATERAL / 2`): un círculo más estrecho. Medido el 26-oct-2026: para
 * «80 km con puerto» desde Sol, Galapagar (a 27 km en línea recta) salía de
 * 107 km, +34 %; cerca de la ciudad la salida y la entrada pesan más y el
 * factor de 3,1 se queda corto.
 */
const DEMASIADO_LARGA_PCT = 15;

/** Tamaño de la casilla con la que se buscan los pasos repetidos: ~45 m. */
const CASILLA_SOLAPE_GRADOS = 0.0004;

/**
 * Dos pasos por el mismo sitio separados por menos de esto no son repetir: es
 * la misma pasada (dos puntos seguidos de la misma calle caen en casillas
 * vecinas).
 */
const SEPARACION_MINIMA_M = 1_000;

/**
 * Qué fracción del recorrido se pisa DOS veces (0 a 1): 0 es un círculo limpio
 * y 1, una ida y vuelta por la misma carretera.
 *
 * Se mide sobre el trazado ENTERO, no sobre el adelgazado: a 300 puntos para
 * 120 km queda uno cada 400 m y dos pasadas por la misma carretera ya no
 * caerían cerca. Cada punto se apunta en una casilla de ~45 m con el km en el
 * que pasa; un tramo es repetido si en su casilla o en una vecina hay otro paso
 * a más de 1 km de recorrido del suyo. Mide la ida contra la vuelta y, de
 * regalo, los «espolones» (subir a un vía-punto y bajar por donde se subió).
 */
export function solapeDelTrazado(coords: number[][]): number {
  if (coords.length < 2) return 0;
  const puntos = coords.map(([lon, lat]) => ({ lat, lon }));
  const km: number[] = [0];
  for (let i = 1; i < puntos.length; i++) km.push(km[i - 1] + distanciaHaversineM(puntos[i - 1], puntos[i]));
  const total = km.at(-1)!;
  if (total <= 0) return 0;

  const lado = CASILLA_SOLAPE_GRADOS;
  const ladoLon = lado / Math.max(Math.cos((puntos[0].lat * Math.PI) / 180), 0.05);
  const casilla = (p: Punto) => [Math.floor(p.lat / lado), Math.floor(p.lon / ladoLon)] as const;

  const pasos = new Map<string, { min: number; max: number }>();
  puntos.forEach((p, i) => {
    const [f, c] = casilla(p);
    const clave = `${f},${c}`;
    const ya = pasos.get(clave);
    if (ya) {
      ya.min = Math.min(ya.min, km[i]);
      ya.max = Math.max(ya.max, km[i]);
    } else {
      pasos.set(clave, { min: km[i], max: km[i] });
    }
  });

  let repetido = 0;
  for (let i = 0; i < puntos.length - 1; i++) {
    const [f, c] = casilla(puntos[i]);
    let otraVez = false;
    for (let df = -1; df <= 1 && !otraVez; df++) {
      for (let dc = -1; dc <= 1 && !otraVez; dc++) {
        const p = pasos.get(`${f + df},${c + dc}`);
        if (p && (p.max - km[i] > SEPARACION_MINIMA_M || km[i] - p.min > SEPARACION_MINIMA_M)) otraVez = true;
      }
    }
    if (otraVez) repetido += km[i + 1] - km[i];
  }
  return repetido / total;
}

/**
 * Por encima de este solape, la ruta NO es circular: más de la mitad va por la
 * misma carretera a la ida y a la vuelta. Entonces se pide la ida y vuelta
 * pura, que es más corta y no da rodeos raros para fingir que es un círculo.
 */
export const SOLAPE_IDA_Y_VUELTA = 0.5;

export type Candidata = { variante: Variante; trazado: Trazado; solape: number; desvioLateral?: number };

/**
 * Entre las vueltas por un lado y por el otro: si las dos son circulares
 * (solape por debajo de `SOLAPE_IDA_Y_VUELTA`), la que más se acerca a la
 * distancia pedida —o la más corta, si no se pidió—; si no, la que menos se
 * repite. No se elige SIEMPRE la de menos solape porque medido el 26-oct-2026
 * en Navacerrada la de 0 % medía 199 km y la de 47 %, 150: las dos suben por
 * un lado y bajan por otro, y 50 km de más no compensan.
 */
export function elegirVariante(candidatas: Candidata[], objetivoM: number | null): Candidata | null {
  if (candidatas.length === 0) return null;
  const circulares = candidatas.filter((c) => c.solape < SOLAPE_IDA_Y_VUELTA);
  if (circulares.length === 0) return [...candidatas].sort((a, b) => a.solape - b.solape)[0];
  const lejania = (c: Candidata) => (objetivoM ? Math.abs(c.trazado.largoM - objetivoM) : c.trazado.largoM);
  return [...circulares].sort((a, b) => lejania(a) - lejania(b))[0];
}

/** Banda de ajuste para ordenar: ±5 % de una salida de 80 km son 4 km. */
const BANDA_AJUSTE_PCT = 5;

export function ordenarRutasAPuertos(rutas: RutaAlPuerto[]): RutaAlPuerto[] {
  const banda = (r: RutaAlPuerto) => (r.desvioPct == null ? 0 : Math.floor(Math.abs(r.desvioPct) / BANDA_AJUSTE_PCT));
  return [...rutas].sort(
    (a, b) =>
      banda(a) - banda(b) ||
      Math.floor(a.principalM / 1_000) - Math.floor(b.principalM / 1_000) ||
      Number(b.circular) - Number(a.circular) ||
      a.solapePct - b.solapePct,
  );
}

/**
 * Cuando el puerto lo elige la distancia (no el atleta por su nombre), una ruta
 * que se pasa o se queda más de esto no es «un puerto a la distancia que
 * pides», y no se propone. Medido el 26-oct-2026: para «60 km en bici» el
 * Portillo de Valdeleganar salía de 110 km (+83 %) en ida y vuelta, porque la
 * única carretera de poco tráfico que llega da un rodeo enorme. Galapagar para
 * 80 km sale +32 % y se queda: es el único puerto a esa distancia de Sol y la
 * ficha dice cuánto mide.
 */
export const DESVIO_MAXIMO_PUERTO_PCT = 35;

export function rutasQueCuadran(rutas: RutaAlPuerto[]): RutaAlPuerto[] {
  return rutas.filter((r) => r.desvioPct == null || Math.abs(r.desvioPct) <= DESVIO_MAXIMO_PUERTO_PCT);
}

export type ResultadoPuertos =
  | { estado: "ok"; rutas: RutaAlPuerto[] }
  | { estado: "error"; motivo: string };

/**
 * Traza la ruta a cada puerto: prueba la vuelta por los dos lados y elige
 * (`elegirVariante`); si las dos se repiten más de la mitad, la ida y vuelta
 * pura, y si la circular se pasa mucho de lo pedido, un círculo más estrecho.
 * Son 2 llamadas por puerto (3 en esos dos casos), de `concurrencia` en
 * `concurrencia` (ver `enTandas` en `bucles.ts`).
 */
export async function buscarRutasAPuertos(opciones: {
  origen: Punto;
  puertos: Puerto[];
  objetivoM: number | null;
  perfil: string;
  consultar: (url: string) => Promise<RespuestaBrouter>;
  concurrencia?: number;
}): Promise<ResultadoPuertos> {
  const { origen, puertos, objetivoM, perfil, consultar, concurrencia = 2 } = opciones;

  const pedir = async (puerto: Puerto, variante: Variante, desvioLateral?: number): Promise<Candidata | null> => {
    try {
      const url = construirUrl(puntosAlPuerto(origen, puerto, variante, desvioLateral), perfil);
      const trazado = parsearTrazado(await consultar(url));
      return trazado ? { variante, trazado, solape: solapeDelTrazado(trazado.coords), desvioLateral } : null;
    } catch {
      return null;
    }
  };
  const lejania = (c: Candidata) => Math.abs(c.trazado.largoM - (objetivoM ?? 0));

  const laterales = await enTandas(
    puertos.flatMap((p) => (["izquierda", "derecha"] as const).map((v) => () => pedir(p, v))),
    concurrencia,
  );

  const mejores = puertos.map((_, i) =>
    elegirVariante([laterales[2 * i], laterales[2 * i + 1]].filter((c): c is Candidata => c !== null), objetivoM),
  );

  // Una llamada más, como mucho, por puerto: la ida y vuelta donde ninguna
  // vuelta lateral salió circular (o fallaron las dos), o un círculo más
  // estrecho donde la circular se pasa de largo (`DEMASIADO_LARGA_PCT`).
  const finales = await enTandas(
    puertos.map((p, i) => async () => {
      const mejor = mejores[i];
      if (!mejor || mejor.solape >= SOLAPE_IDA_Y_VUELTA) return (await pedir(p, "ida")) ?? mejor;
      if (!objetivoM || mejor.trazado.largoM <= objetivoM * (1 + DEMASIADO_LARGA_PCT / 100)) return mejor;
      const estrecha = await pedir(p, mejor.variante, DESVIO_LATERAL / 2);
      return estrecha && estrecha.solape < SOLAPE_IDA_Y_VUELTA && lejania(estrecha) < lejania(mejor) ? estrecha : mejor;
    }),
    concurrencia,
  );

  const rutas: RutaAlPuerto[] = [];
  finales.forEach((c, i) => {
    if (!c) return;
    const puerto = puertos[i];
    rutas.push({
      id: `puerto-${puerto.id}`,
      puerto,
      largoM: c.trazado.largoM,
      desnivelM: c.trazado.desnivelM,
      principalM: c.trazado.principalM,
      circular: c.solape < SOLAPE_IDA_Y_VUELTA,
      solapePct: Math.round(c.solape * 100),
      desvioPct: objetivoM ? Math.round(((c.trazado.largoM - objetivoM) / objetivoM) * 100) : null,
      coords: adelgazar(c.trazado.coords),
    });
  });

  if (rutas.length === 0) {
    return { estado: "error", motivo: "No se ha podido trazar ninguna ruta a un puerto ahora mismo." };
  }
  return { estado: "ok", rutas: ordenarRutasAPuertos(rutas) };
}
