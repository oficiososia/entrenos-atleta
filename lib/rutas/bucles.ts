import type { Punto } from "@/lib/geo";

import { puntuarRumboPorViento, type VientoEnRuta } from "./viento";

/**
 * Genera BUCLES: rutas circulares que salen de donde está el atleta, miden lo
 * que pide su sesión de hoy y vuelven al mismo sitio.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * Por qué se colocan los puntos de paso a mano y no se usa el modo round-trip
 * ─────────────────────────────────────────────────────────────────────────
 *
 * BRouter tiene un `engineMode=4` que hace bucles. Medido contra su instancia
 * pública el 2026-08-14: **ignora `roundtripDistance`**. Pedir 3.000 y pedir
 * 5.000 devuelve exactamente el mismo bucle de 7.305 m. Sin control de la
 * longitud no sirve de nada, porque la longitud es justo el dato que manda.
 *
 * Así que se hace lo mismo que ese modo hace por dentro —colocar vía-puntos y
 * rutear entre ellos— pero poniéndolos nosotros. Tres puntos en triángulo
 * equilátero alrededor del atleta: perímetro = 3·√3·r, o sea r = objetivo/5,196.
 */

/** Perímetro de un triángulo equilátero inscrito en un círculo de radio r. */
const PERIMETRO_POR_RADIO = 3 * Math.sqrt(3);

/**
 * Factor de rodeo: las calles no van en línea recta, así que el camino real
 * entre dos vía-puntos es más largo que la cuerda.
 *
 * 1,315 no es un número inventado: es lo que salió al medir seis bucles en
 * Madrid con objetivos de 5, 8 y 12 km — desvíos de +30, +29, +32, +33, +33 y
 * +31%. Aplicándolo, la PRIMERA llamada ya cae dentro del ±3,2% del objetivo.
 *
 * Es un valor de ciudad europea densa. En campo abierto, con menos calles y
 * más rectas, será menor; si algún día se ve que falla fuera de ciudad, este
 * es el número que hay que recalibrar — y va aquí solo, con su porqué, para
 * que se pueda.
 */
const FACTOR_RODEO = 1.315;

const ENDPOINT = "https://brouter.de/brouter";

/** Las dos disciplinas que salen a la calle. La natación tiene su pantalla. */
export type TipoActividad = "running" | "riding";

/**
 * Perfiles de BRouter por disciplina. `hiking-beta` es el de a pie;
 * `trekking` es bici de paseo y evita el tráfico denso, que es lo que quiere
 * un ciclista entrenando y no compitiendo.
 */
export const PERFIL: Record<TipoActividad, string> = {
  running: "hiking-beta",
  riding: "trekking",
};

export type Bucle = {
  id: string;
  /** Longitud real que ha devuelto el motor, en metros. */
  largoM: number;
  /** Desnivel positivo acumulado, en metros. Lo da el propio motor. */
  desnivelM: number;
  /** Rumbo de salida en grados, 0 = norte. */
  rumbo: number;
  /** Cuánto se desvía del objetivo, en %. Negativo = se queda corto. */
  desvioPct: number;
  /** Trazado en orden [lat, lon], listo para Leaflet. */
  coords: Array<[number, number]>;
};

/**
 * Lo que se le puede pedir al motor: de 1 a 60 km. Por debajo no es una ruta, y
 * por encima la instancia pública de BRouter tarda más de lo que nadie espera
 * delante de una pantalla. Lo valida `acciones-rutas.ts` y lo respeta la
 * pantalla con `vueltasPara`.
 */
export const BUCLE_MIN_M = 1_000;
export const BUCLE_MAX_M = 60_000;

/**
 * Una salida más larga que el bucle más largo que se traza (una de bici de
 * 90 km) se hace dando VUELTAS a un bucle más corto: 2 × 45 km. El bucle vuelve
 * siempre a la salida, así que repetirlo no deja al atleta lejos de casa.
 */
export function vueltasPara(metros: number): { vueltas: number; bucleM: number } {
  const vueltas = Math.max(1, Math.ceil(metros / BUCLE_MAX_M));
  return { vueltas, bucleM: Math.round(metros / vueltas) };
}

export type ResultadoBucles =
  | { estado: "ok"; bucles: Bucle[] }
  | { estado: "error"; motivo: string };

/** Mueve un punto `metros` en la dirección `rumbo` (grados, 0 = norte). */
export function destino(origen: Punto, rumbo: number, metros: number): Punto {
  const R = 6_371_000;
  const rad = Math.PI / 180;
  const d = metros / R;
  const b = rumbo * rad;
  const lat1 = origen.lat * rad;
  const lon1 = origen.lon * rad;

  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(b),
  );
  const lon2 =
    lon1 +
    Math.atan2(
      Math.sin(b) * Math.sin(d) * Math.cos(lat1),
      Math.cos(d) - Math.sin(lat1) * Math.sin(lat2),
    );

  return { lat: lat2 / rad, lon: lon2 / rad };
}

/**
 * Rejilla a la que se redondea el punto de salida: 0,0005° ≈ 55 m.
 *
 * A BRouter, que es un tercero, no se le manda el portal de casa del atleta.
 * Es la misma decisión que en las consultas a Overpass, y aquí pesa más: una
 * ruta empieza donde vives, y eso es el dato más sensible que genera esta app.
 * Strava se comió un escándalo por exactamente esto.
 *
 * La casilla es la MITAD de fina que la de Overpass (55 m frente a 111 m)
 * porque aquí el punto no solo sirve para buscar: es donde arranca el trazado.
 * A 55 m el atleta sale de su puerta y se incorpora al bucle sin enterarse;
 * a 110 m ya empezaría a notarse en una ruta corta.
 *
 * De regalo, hace que la caché sirva: dos búsquedas desde el mismo barrio
 * comparten respuesta en vez de volver a pedirle una ruta al servidor de otro.
 */
const REJILLA_GRADOS = 0.0005;

function aRejilla(grado: number): number {
  return Math.round(grado / REJILLA_GRADOS) * REJILLA_GRADOS;
}

/**
 * Los cinco puntos que se le pasan al motor: la salida, tres vértices y otra
 * vez la salida. Cerrar donde se empieza es lo que lo convierte en bucle.
 */
export function puntosDelBucle(origen: Punto, objetivoM: number, rumbo: number): Punto[] {
  const salida = { lat: aRejilla(origen.lat), lon: aRejilla(origen.lon) };
  const radio = objetivoM / PERIMETRO_POR_RADIO / FACTOR_RODEO;
  const vertices = [0, 120, 240].map((giro) => destino(salida, (rumbo + giro) % 360, radio));
  return [salida, ...vertices, salida];
}

export function construirUrl(puntos: Punto[], perfil: string): string {
  const lonlats = puntos.map((p) => `${p.lon.toFixed(6)},${p.lat.toFixed(6)}`).join("|");
  return `${ENDPOINT}?lonlats=${lonlats}&profile=${perfil}&alternativeidx=0&format=geojson`;
}

type RespuestaBrouter = {
  features?: Array<{
    properties?: Record<string, string>;
    geometry?: { coordinates?: number[][] };
  }>;
};

/**
 * Deja el trazado en ~300 puntos. Un bucle de 10 km trae más de mil, y para
 * dibujarlo en un mapa de móvil sobran: lo único que consigue el resto es
 * engordar lo que viaja al navegador.
 */
const MAX_PUNTOS_DIBUJO = 300;

function adelgazar(coords: number[][]): Array<[number, number]> {
  const paso = Math.max(1, Math.ceil(coords.length / MAX_PUNTOS_DIBUJO));
  const salida: Array<[number, number]> = [];
  for (let i = 0; i < coords.length; i += paso) {
    // GeoJSON viene en [lon, lat]; Leaflet quiere [lat, lon].
    salida.push([coords[i][1], coords[i][0]]);
  }
  const ultimo = coords.at(-1);
  if (ultimo) salida.push([ultimo[1], ultimo[0]]);
  return salida;
}

export function parsearBucle(
  datos: RespuestaBrouter,
  objetivoM: number,
  rumbo: number,
): Bucle | null {
  const feature = datos.features?.[0];
  const largoM = Number.parseInt(feature?.properties?.["track-length"] ?? "", 10);
  if (!Number.isFinite(largoM) || largoM <= 0) return null;

  const desnivelM = Number.parseInt(feature?.properties?.["filtered ascend"] ?? "0", 10);
  const coords = feature?.geometry?.coordinates ?? [];

  return {
    id: `rumbo-${rumbo}`,
    largoM,
    desnivelM: Number.isFinite(desnivelM) ? desnivelM : 0,
    rumbo,
    desvioPct: Math.round(((largoM - objetivoM) / objetivoM) * 100),
    coords: adelgazar(coords),
  };
}

/**
 * Rumbos de salida que se prueban: los cuatro puntos cardinales.
 *
 * Empezó en seis y se bajó a cuatro a propósito. Cada rumbo es una llamada a un
 * servicio público y gratuito que no es nuestro, así que seis eran 600 llamadas
 * diarias con 100 búsquedas al día y cuatro son 400 — un tercio menos por un
 * bucle menos donde elegir. Con cuatro ya salen rutas bien distintas: el barrio
 * de cada lado no se parece.
 *
 * Es el dial obvio si algún día hay que apretar o soltar.
 */
const RUMBOS = [0, 90, 180, 270];

/**
 * Ancho de la banda de ajuste, en puntos de %. Dos bucles cuyo desvío cae en la
 * misma banda se consideran igual de buenos midiendo, y entonces decide el
 * viento (ver `ordenarBucles`).
 *
 * 3 % de una sesión de 10 km son 300 m: por debajo de eso, al atleta no le
 * cambia el entreno. Es un parámetro de doctrina — el entrenador lo aprieta o
 * lo suelta.
 */
const TOLERANCIA_AJUSTE_PCT = 3;

/**
 * Ordena por lo que le importa al atleta: primero que mida lo que tiene que
 * medir; a igualdad de ajuste, el que salga más de CARA (si hay dato de
 * viento); y a igualdad de eso, el más llano.
 *
 * El desnivel NO se usa para descartar. Un bucle con cuestas puede ser justo
 * lo que pide la sesión, y quien decide eso es la pantalla, que conoce el
 * entreno; aquí solo se ordena de forma sensata por defecto.
 *
 * `viento` es OPCIONAL a propósito: sin él, el orden es EXACTAMENTE el de
 * siempre (ajuste, luego desnivel) — nadie que ya llame a esto sin viento
 * nota el cambio. Con viento flojo (por debajo del umbral de
 * `puntuarRumboPorViento`) la puntuación es 0 para todos y tampoco cambia nada.
 *
 * POR QUÉ EL AJUSTE SE COMPARA POR BANDAS Y NO EXACTO. Si el viento solo
 * desempatara con el `desvioPct` idéntico, sería un criterio casi muerto: un
 * bucle al −1 % ganaría siempre a uno al −2 % y el viento no llegaría a opinar.
 * Y ese 1 % son 100 metros en una tirada de 10 km —da igual—, mientras que
 * salir a favor y volver de cara convierte el último tercio en otra sesión.
 * Así que los ajustes que caen en la MISMA banda se consideran igual de buenos
 * y ahí decide el viento.
 *
 * Se agrupa en bandas discretas, y NO se compara «si difieren en menos de X»,
 * porque un comparador con banda deslizante no es transitivo (a≈b, b≈c, pero
 * a<c) y produce ordenaciones inconsistentes.
 */
export function ordenarBucles(
  bucles: Bucle[],
  viento?: VientoEnRuta,
  toleranciaAjustePct: number = TOLERANCIA_AJUSTE_PCT,
): Bucle[] {
  const tolerancia = Math.max(1, toleranciaAjustePct);
  const banda = (b: Bucle) => Math.floor(Math.abs(b.desvioPct) / tolerancia);

  return [...bucles].sort((a, b) => {
    const porBanda = banda(a) - banda(b);
    if (porBanda !== 0) return porBanda;

    if (viento) {
      const porViento =
        puntuarRumboPorViento(b.rumbo, viento) -
        puntuarRumboPorViento(a.rumbo, viento);
      if (porViento !== 0) return porViento;
    }

    // Dentro de la misma banda y a igualdad de viento sigue mandando el ajuste
    // fino: entre dos igual de expuestos, el que mida mejor.
    return (
      Math.abs(a.desvioPct) - Math.abs(b.desvioPct) || a.desnivelM - b.desnivelM
    );
  });
}

export async function buscarBucles(opciones: {
  origen: Punto;
  objetivoM: number;
  perfil: string;
  consultar: (url: string) => Promise<RespuestaBrouter>;
  rumbos?: readonly number[];
  /** Opcional: si se conoce el viento en el punto de salida, desempata el orden hacia salir de cara. Ver `ordenarBucles`. */
  viento?: VientoEnRuta;
}): Promise<ResultadoBucles> {
  const { origen, objetivoM, perfil, consultar, rumbos = RUMBOS, viento } = opciones;

  const intentos = await Promise.all(
    rumbos.map(async (rumbo) => {
      try {
        const datos = await consultar(
          construirUrl(puntosDelBucle(origen, objetivoM, rumbo), perfil),
        );
        return parsearBucle(datos, objetivoM, rumbo);
      } catch {
        // Un rumbo que falla no tumba la búsqueda: con los otros cinco hay de
        // sobra. Solo se avisa si fallan TODOS.
        return null;
      }
    }),
  );

  const bucles = intentos.filter((b): b is Bucle => b !== null);
  if (bucles.length === 0) {
    return {
      estado: "error",
      motivo: "No se ha podido calcular ninguna ruta desde aquí ahora mismo.",
    };
  }

  return { estado: "ok", bucles: ordenarBucles(bucles, viento) };
}
