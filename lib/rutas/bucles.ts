import type { Punto } from "@/lib/geo";

import { puntuarRumboPorViento, type VientoEnRuta } from "./viento";

/**
 * Genera BUCLES: rutas circulares que salen de donde está el atleta, miden lo
 * que pide su sesión de hoy y vuelven al mismo sitio. Y, de paso, es el sitio
 * de lo que comparte todo lo que se le pide a BRouter (la URL, leer su
 * respuesta, los km por carretera principal): lo usa también `puertos.ts`.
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
 *
 * Lo llaman `app/(app)/donde-entrenar/acciones-rutas.ts` (bucles) y
 * `lib/rutas/puertos.ts` (lo compartido de BRouter).
 */

/** Perímetro de un triángulo equilátero inscrito en un círculo de radio r. */
const PERIMETRO_POR_RADIO = 3 * Math.sqrt(3);

const ENDPOINT = "https://brouter.de/brouter";

/** Las dos disciplinas que salen a la calle. La natación tiene su pantalla. */
export type TipoActividad = "running" | "riding";

/**
 * Factor de rodeo: las calles no van en línea recta, así que el camino real
 * entre dos vía-puntos es más largo que la cuerda.
 *
 * A PIE, 1,315 no es un número inventado: es lo que salió al medir seis bucles
 * en Madrid con objetivos de 5, 8 y 12 km — desvíos de +30, +29, +32, +33, +33
 * y +31%. Aplicándolo, la PRIMERA llamada ya cae dentro del ±3,2% del objetivo.
 *
 * EN BICI ES MAYOR, NO MENOR. Se esperaba que en campo abierto el rodeo bajara,
 * y medido el 26-oct-2026 desde Madrid con `fastbike-lowtraffic` (bucles de 60,
 * 100, 120, 160 y 200 km, cuatro rumbos) sale lo contrario: factores reales de
 * 1,40 a 1,71, mediana 1,47. El perfil de poco tráfico esquiva las carreteras
 * directas y rodea por las secundarias, y a 50 km del centro ya no hay calles
 * que acorten. Con el 1,315 de ciudad, un bucle de 80 km salía de 90 y uno de
 * 160 de 188. Lo que aun así se va de largo lo recoge el segundo intento
 * (`REINTENTO_SI_DESVIO_PCT`).
 *
 * Son los números que hay que recalibrar si algún día fallan, y van aquí
 * solos, con su porqué, para que se pueda.
 */
export const FACTOR_RODEO: Record<TipoActividad, number> = {
  running: 1.315,
  riding: 1.48,
};

/**
 * Perfiles de BRouter por disciplina. `hiking-beta` es el de a pie.
 *
 * En bici, `fastbike-lowtraffic`: bici de carretera que huye del tráfico.
 * Medido el 26-oct-2026 en bucles de 80 km desde Madrid (rumbos 0 y 300):
 * `trekking` (el de antes) a veces ni responde —lo mata el vigilante de
 * BRouter—, `fastbike` mete un 9-19 % por carretera principal,
 * `fastbike-verylowtraffic` un 6-7 % y hasta un 5 % por autovía, y este un
 * 0-2 % y ninguna autovía. Es el que pide el atleta: puertos y carreteras de
 * ciclistas, sin meterle en una carretera principal.
 */
export const PERFIL: Record<TipoActividad, string> = {
  running: "hiking-beta",
  riding: "fastbike-lowtraffic",
};

export type Bucle = {
  id: string;
  /** Longitud real que ha devuelto el motor, en metros. */
  largoM: number;
  /** Desnivel positivo acumulado, en metros. Lo da el propio motor. */
  desnivelM: number;
  /**
   * Metros por carretera principal (ver `metrosPorPrincipal`). No descarta nada: se avisa
   * en la ficha y se ordena prefiriendo menos (decisión del atleta, 26-oct).
   */
  principalM: number;
  /** Rumbo de salida en grados, 0 = norte. */
  rumbo: number;
  /** Cuánto se desvía del objetivo, en %. Negativo = se queda corto. */
  desvioPct: number;
  /** Trazado en orden [lat, lon], listo para Leaflet. */
  coords: Array<[number, number]>;
};

/**
 * Lo que se le puede pedir al motor. Por debajo de 1 km no es una ruta.
 *
 * El tope es por disciplina. A pie, 60 km: más que eso no es una salida de
 * entreno. En bici, 200 km: medido el 26-oct-2026, la instancia pública de
 * BRouter responde en 2-6 s bucles de 80 a 200 km, así que el tope de 60 que
 * había no tenía razón técnica — y dar vueltas a un bucle corto no es lo que
 * quiere un ciclista. Lo valida `acciones-rutas.ts` y lo respeta la pantalla.
 */
export const BUCLE_MIN_M = 1_000;
export const BUCLE_MAX_M: Record<TipoActividad, number> = {
  running: 60_000,
  riding: 200_000,
};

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

/** Rumbo inicial de `a` hacia `b`, en grados (0 = norte, 90 = este). */
export function rumboHacia(a: Punto, b: Punto): number {
  const rad = Math.PI / 180;
  const y = Math.sin((b.lon - a.lon) * rad) * Math.cos(b.lat * rad);
  const x =
    Math.cos(a.lat * rad) * Math.sin(b.lat * rad) -
    Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos((b.lon - a.lon) * rad);
  return (Math.atan2(y, x) / rad + 360) % 360;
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

/** La salida ya redondeada: lo ÚNICO del origen que llega a BRouter. */
export function salidaEnRejilla(origen: Punto): Punto {
  return { lat: aRejilla(origen.lat), lon: aRejilla(origen.lon) };
}

/**
 * Los cinco puntos que se le pasan al motor: la salida, tres vértices y otra
 * vez la salida. Cerrar donde se empieza es lo que lo convierte en bucle.
 */
export function puntosDelBucle(
  origen: Punto,
  objetivoM: number,
  rumbo: number,
  factorRodeo: number = FACTOR_RODEO.running,
): Punto[] {
  const salida = salidaEnRejilla(origen);
  const radio = objetivoM / PERIMETRO_POR_RADIO / factorRodeo;
  const vertices = [0, 120, 240].map((giro) => destino(salida, (rumbo + giro) % 360, radio));
  return [salida, ...vertices, salida];
}

export function construirUrl(puntos: Punto[], perfil: string): string {
  const lonlats = puntos.map((p) => `${p.lon.toFixed(6)},${p.lat.toFixed(6)}`).join("|");
  return `${ENDPOINT}?lonlats=${lonlats}&profile=${perfil}&alternativeidx=0&format=geojson`;
}

export type RespuestaBrouter = {
  features?: Array<{
    properties?: Record<string, unknown>;
    geometry?: { coordinates?: number[][] };
  }>;
};

/**
 * Lo que cuenta como CARRETERA PRINCIPAL (decisión del atleta, 26-oct-2026): `trunk` y
 * `primary`, con sus ramales. `motorway` no debería salir con un perfil de
 * bici, pero si sale se cuenta igual: es aún peor.
 *
 * En España `primary` no es solo la N-: también las autonómicas de primer
 * orden (la M-607, la M-601). Para quien va en bici son lo mismo —tráfico
 * rápido—, y así lo pidió el atleta.
 */
const RE_PRINCIPAL = /(?:^|\s)highway=(?:motorway|trunk|primary)(?:_link)?(?:\s|$)/;

/**
 * Metros por carretera principal de una ruta, sacados de `properties.messages` del
 * GeoJSON de BRouter: una tabla cuya primera fila son las cabeceras y en la
 * que cada fila trae `Distance` (metros desde la fila anterior) y `WayTags`
 * (las etiquetas OSM de la vía). Medido el 26-oct-2026: viene sin pedir
 * `timode`, con una fila por cambio de vía.
 *
 * Sin la tabla, o sin esas columnas, devuelve 0: es un aviso, no puede tumbar
 * una ruta que por lo demás está bien.
 */
export function metrosPorPrincipal(messages: unknown): number {
  if (!Array.isArray(messages) || messages.length < 2 || !Array.isArray(messages[0])) return 0;
  const cabecera = messages[0] as unknown[];
  const iDistancia = cabecera.indexOf("Distance");
  const iVia = cabecera.indexOf("WayTags");
  if (iDistancia < 0 || iVia < 0) return 0;

  let metros = 0;
  for (const fila of messages.slice(1)) {
    if (!Array.isArray(fila)) continue;
    const d = Number(fila[iDistancia]);
    if (Number.isFinite(d) && d > 0 && RE_PRINCIPAL.test(String(fila[iVia] ?? ""))) metros += d;
  }
  return Math.round(metros);
}

/**
 * Deja el trazado en ~300 puntos. Un bucle de 10 km trae más de mil, y para
 * dibujarlo en un mapa de móvil sobran: lo único que consigue el resto es
 * engordar lo que viaja al navegador.
 */
const MAX_PUNTOS_DIBUJO = 300;

export function adelgazar(coords: number[][]): Array<[number, number]> {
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

/** Lo que se lee de cualquier respuesta de BRouter, sea bucle o subida a un puerto. */
export type Trazado = {
  largoM: number;
  desnivelM: number;
  principalM: number;
  /** El trazado ENTERO, tal cual viene: [lon, lat, ele?]. */
  coords: number[][];
};

export function parsearTrazado(datos: RespuestaBrouter): Trazado | null {
  const feature = datos.features?.[0];
  const props = feature?.properties ?? {};
  const largoM = Number.parseInt(String(props["track-length"] ?? ""), 10);
  if (!Number.isFinite(largoM) || largoM <= 0) return null;

  const desnivelM = Number.parseInt(String(props["filtered ascend"] ?? "0"), 10);
  return {
    largoM,
    desnivelM: Number.isFinite(desnivelM) ? desnivelM : 0,
    principalM: metrosPorPrincipal(props.messages),
    coords: feature?.geometry?.coordinates ?? [],
  };
}

export function parsearBucle(
  datos: RespuestaBrouter,
  objetivoM: number,
  rumbo: number,
): Bucle | null {
  const t = parsearTrazado(datos);
  if (!t) return null;

  return {
    id: `rumbo-${rumbo}`,
    largoM: t.largoM,
    desnivelM: t.desnivelM,
    principalM: t.principalM,
    rumbo,
    desvioPct: Math.round(((t.largoM - objetivoM) / objetivoM) * 100),
    coords: adelgazar(t.coords),
  };
}

/**
 * Corre las tareas de `n` en `n`. Lo necesita la bici: medido el 26-oct-2026,
 * con cuatro rutas largas a la vez la instancia pública de BRouter mata la
 * mitad («operation killed by thread-priority-watchdog»); de dos en dos casi
 * ninguna, y de una en una ninguna. A pie las rutas son cortas y van todas a
 * la vez, como siempre.
 */
export async function enTandas<T>(tareas: Array<() => Promise<T>>, n: number): Promise<T[]> {
  const salida: T[] = [];
  const ancho = Math.max(1, n);
  for (let i = 0; i < tareas.length; i += ancho) {
    salida.push(...(await Promise.all(tareas.slice(i, i + ancho).map((t) => t()))));
  }
  return salida;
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
 * Banda de km por carretera principal, en metros. A igualdad de ajuste se prefiere la
 * ruta con menos carretera principal, pero 300 m frente a 600 m es lo mismo para quien va
 * en bici (cruzar una rotonda): se compara por kilómetros enteros para que el
 * viento siga pudiendo opinar. Mismo porqué de bandas que el ajuste.
 */
const BANDA_PRINCIPAL_M = 1_000;

/**
 * Ordena por lo que le importa al atleta: primero que mida lo que tiene que
 * medir; a igualdad de ajuste, el que vaya menos por carretera principal; luego el que
 * salga más de CARA (si hay dato de viento); y a igualdad de eso, el más llano.
 *
 * Ni el desnivel ni la carretera principal se usan para descartar. Un bucle con cuestas
 * puede ser justo lo que pide la sesión, y unos km por carretera principal pueden ser el
 * único paso; quien decide es el atleta, que lo ve en la ficha. Aquí solo se
 * ordena de forma sensata por defecto.
 *
 * `viento` es OPCIONAL a propósito: sin él, el orden es el de siempre (ajuste,
 * luego desnivel). Con viento flojo (por debajo del umbral de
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
  const bandaPrincipal = (b: Bucle) => Math.floor(b.principalM / BANDA_PRINCIPAL_M);

  return [...bucles].sort((a, b) => {
    const porBanda = banda(a) - banda(b);
    if (porBanda !== 0) return porBanda;

    const porPrincipal = bandaPrincipal(a) - bandaPrincipal(b);
    if (porPrincipal !== 0) return porPrincipal;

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

/**
 * Por encima de este desvío, en bici se hace un SEGUNDO intento en ese rumbo
 * con el triángulo corregido por lo que salió (factor × largo/objetivo).
 * Medido el 26-oct-2026: a 200 km un rumbo salió +15 % y a 60 km otro +12 %,
 * mientras los demás caían en ±5 %. El rodeo de cada rumbo depende del terreno
 * que pisa, y lo que devuelve el primer intento dice cuál es el de ese rumbo.
 */
const REINTENTO_SI_DESVIO_PCT = 8;

export async function buscarBucles(opciones: {
  origen: Punto;
  objetivoM: number;
  perfil: string;
  consultar: (url: string) => Promise<RespuestaBrouter>;
  rumbos?: readonly number[];
  /** Opcional: si se conoce el viento en el punto de salida, desempata el orden hacia salir de cara. Ver `ordenarBucles`. */
  viento?: VientoEnRuta;
  /** El de la disciplina (`FACTOR_RODEO`). Por defecto, el de a pie. */
  factorRodeo?: number;
  /** Cuántas rutas se piden a la vez (ver `enTandas`). Por defecto, todas. */
  concurrencia?: number;
  /**
   * Bici: reintenta UNA vez lo que falla (el vigilante de BRouter mata rutas
   * largas al azar) y lo que se desvía más de `REINTENTO_SI_DESVIO_PCT`.
   */
  segundoIntento?: boolean;
}): Promise<ResultadoBucles> {
  const {
    origen,
    objetivoM,
    perfil,
    consultar,
    rumbos = RUMBOS,
    viento,
    factorRodeo = FACTOR_RODEO.running,
    concurrencia = rumbos.length,
    segundoIntento = false,
  } = opciones;

  const pedir = async (rumbo: number, factor: number): Promise<Bucle | null> => {
    try {
      const datos = await consultar(construirUrl(puntosDelBucle(origen, objetivoM, rumbo, factor), perfil));
      return parsearBucle(datos, objetivoM, rumbo);
    } catch {
      // Un rumbo que falla no tumba la búsqueda: con los otros hay de sobra.
      // Solo se avisa si fallan TODOS.
      return null;
    }
  };

  const primeros = await enTandas(
    rumbos.map((rumbo) => () => pedir(rumbo, factorRodeo)),
    concurrencia,
  );

  let bucles = primeros;
  if (segundoIntento) {
    bucles = await enTandas(
      primeros.map((b, i) => async () => {
        if (b && Math.abs(b.desvioPct) <= REINTENTO_SI_DESVIO_PCT) return b;
        // Sin primero: el mismo triángulo algo más cerrado, que saca los
        // vértices de la «isla» (un recinto cerrado) donde hubieran caído.
        const factor = b ? factorRodeo * (b.largoM / objetivoM) : factorRodeo * 1.08;
        const otro = await pedir(rumbos[i], factor);
        if (!otro) return b;
        if (!b) return otro;
        return Math.abs(otro.desvioPct) < Math.abs(b.desvioPct) ? otro : b;
      }),
      concurrencia,
    );
  }

  const validos = bucles.filter((b): b is Bucle => b !== null);
  if (validos.length === 0) {
    return {
      estado: "error",
      motivo: "No se ha podido calcular ninguna ruta desde aquí ahora mismo.",
    };
  }

  return { estado: "ok", bucles: ordenarBucles(validos, viento) };
}
