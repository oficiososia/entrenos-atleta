import "server-only";

import type { Instalacion, TipoInstalacion } from "./tipos";

/**
 * Capa de COBERTURA: qué instalaciones hay alrededor del atleta, según
 * OpenStreetMap. Aquí no se busca la ficha (horario, precio, medida del vaso)
 * —eso vive en `./municipal.ts`— sino el mapa: dónde hay algo.
 *
 * Se usa Overpass y no Google Places por tres razones que se sostienen solas:
 * es gratis y sin clave, cubre el pueblo igual que la capital, y su licencia
 * (ODbL) permite enseñar los datos con atribución. Lo que NO da es la ficha:
 * medido sobre España el 2026-08-13, `fee` está en 20 de 3.329 gimnasios y en
 * UNA de las 1.173 pistas de atletismo.
 */

const ENDPOINT = "https://overpass-api.de/api/interpreter";

/**
 * La instancia pública limita por IP y penaliza las ráfagas. 25 s cubre de
 * sobra una consulta de radio pequeño; más allá, es mejor fallar y decirlo
 * que dejar al atleta mirando un spinner.
 */
const TIMEOUT_MS = 25_000;

/**
 * `null` significa «la consulta falló», y NO se puede confundir con «no hay
 * nada cerca». Es exactamente el fallo que este proyecto ya tiene fichado:
 * consultas rotas presentadas como ausencia de datos. Quien pinte esto tiene
 * que poder decir «no he podido mirar» en vez de «no hay piscinas».
 */
export type ResultadoBusqueda =
  | { estado: "ok"; instalaciones: Instalacion[] }
  | { estado: "error"; motivo: string };

/**
 * Filtros por tipo. El de piscinas es el más delicado de todo el módulo.
 *
 * `leisure=swimming_pool` a secas devuelve 417.093 objetos en España, y la
 * inmensa mayoría son piscinas de chalet: alguien las dibuja al mapear su
 * urbanización. Sin el filtro de `access`, la primera «piscina cerca» que
 * vería el atleta sería el jardín de un vecino. Por eso solo entran las
 * marcadas como públicas (5.546) más los polideportivos con natación (1.930),
 * que son los que de verdad se pueden usar.
 */
const FILTROS: Record<TipoInstalacion, string[]> = {
  gimnasio: [
    'nwr[leisure=fitness_centre]',
    'nwr[leisure=sports_centre][sport~"fitness|gym"]',
  ],
  piscina: [
    'nwr[leisure=sports_centre][sport~"swimming"]',
    'nwr[leisure=swimming_pool][access~"^(yes|public|customers|permissive)$"]',
  ],
  "pista-atletismo": [
    'nwr[leisure=track][sport~"athletics|running"]',
    'nwr[leisure=pitch][sport~"athletics"]',
  ],
};

type ElementoOverpass = {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

const RADIO_TIERRA_M = 6_371_000;

/** Distancia en línea recta. No es distancia de camino, y se dice así arriba. */
export function distanciaHaversineM(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * RADIO_TIERRA_M * Math.asin(Math.sqrt(s)));
}

/**
 * Rejilla a la que se redondea el centro de la consulta: 0,001° ≈ 111 m.
 *
 * Hace dos trabajos de una vez. El primero es la CACHÉ: sin redondear, dos
 * atletas del mismo barrio —o el mismo atleta dos minutos después— generan
 * URLs distintas y cada búsqueda vuelve a pegarle a una API pública gratuita.
 * Con la rejilla, todo el barrio comparte respuesta. Que hace falta no es
 * teoría: la verificación en vivo se comió un 429 «servicio saturado» por
 * cuatro búsquedas seguidas.
 *
 * El segundo es privacidad: a Overpass, que es un tercero, se le manda una
 * casilla de 111 m y no el portal de casa del atleta.
 *
 * Las distancias que ve el atleta NO se calculan desde este punto redondeado
 * sino desde su coordenada real, así que no pierden precisión.
 */
const REJILLA_GRADOS = 0.001;
/** Margen que compensa el desplazamiento del centro al caer en la rejilla. */
const MARGEN_REJILLA_M = 160;

function aRejilla(grado: number): number {
  return Math.round(grado / REJILLA_GRADOS) * REJILLA_GRADOS;
}

export function construirConsulta(
  lat: number,
  lon: number,
  radioM: number,
  tipos: readonly TipoInstalacion[],
): string {
  const centroLat = aRejilla(lat).toFixed(3);
  const centroLon = aRejilla(lon).toFixed(3);
  const radio = radioM + MARGEN_REJILLA_M;

  const cuerpo = tipos
    .flatMap((tipo) =>
      FILTROS[tipo].map((filtro) => `${filtro}(around:${radio},${centroLat},${centroLon});`),
    )
    .join("\n  ");

  // `out center` da un punto también para ways y relations: una piscina suele
  // estar mapeada como polígono, y sin esto no tendría coordenada.
  return `[out:json][timeout:${Math.floor(TIMEOUT_MS / 1000)}];
(
  ${cuerpo}
);
out center tags;`;
}

/**
 * Deportes que en OSM se etiquetan como `leisure=fitness_centre` pero NO son
 * un sitio donde hacer una sesión de fuerza.
 *
 * No es una lista defensiva: en 3 km alrededor de Sol, de los 111 «gimnasios»
 * que devuelve Overpass hay 14 de yoga, 6 de pilates, 2 de boxeo, 1 de barre,
 * 1 de entrenamiento personal y 2 de `safety_training` (formación en
 * prevención de riesgos, que no es ni deporte). Si entran todos, el atleta
 * abre la lista buscando dónde levantar y la mitad son estudios sin un disco.
 *
 * Solo se descarta cuando el sitio es SOLO eso: un `sport=fitness;yoga` sigue
 * siendo un gimnasio con sala de yoga, y se queda.
 */
const NO_SON_GIMNASIO = /^(yoga|pilates|barre|dance|safety_training|martial_arts)$/;

function esGimnasioUtil(sport: string): boolean {
  if (sport === "") return true; // `fitness_centre` a secas: gimnasio normal.
  const deportes = sport.split(";").map((s) => s.trim());
  return deportes.some((d) => !NO_SON_GIMNASIO.test(d));
}

function tipoDeElemento(tags: Record<string, string>): TipoInstalacion | null {
  const { leisure = "", sport = "" } = tags;

  if (leisure === "track" || (leisure === "pitch" && /athletics/.test(sport))) {
    return "pista-atletismo";
  }
  if (leisure === "swimming_pool" || /swimming/.test(sport)) return "piscina";
  if (leisure === "fitness_centre" || /fitness|gym/.test(sport)) {
    return esGimnasioUtil(sport) ? "gimnasio" : null;
  }
  return null;
}

function numeroONull(valor: string | undefined): number | null {
  if (!valor) return null;
  const n = Number.parseInt(valor, 10);
  return Number.isFinite(n) ? n : null;
}

/**
 * `fee` de OSM al modelo. Casi nunca viene —y por eso existe la capa
 * municipal—, pero cuando viene es fiable y no hay razón para tirarlo.
 */
function accesoDesdeTags(tags: Record<string, string>): Instalacion["acceso"] {
  if (tags.fee === "no" || tags.access === "yes") return "libre";
  if (tags.fee === "yes") return "pago";
  if (tags.access === "customers" || tags.access === "members") return "socios";
  return "desconocido";
}

export function mapearElemento(
  el: ElementoOverpass,
  origen: { lat: number; lon: number },
  leidoEn: string,
): Instalacion | null {
  const tags = el.tags ?? {};
  const tipo = tipoDeElemento(tags);
  if (tipo === null) return null;

  const lat = el.lat ?? el.center?.lat;
  const lon = el.lon ?? el.center?.lon;
  if (typeof lat !== "number" || typeof lon !== "number") return null;

  const ref = `${el.type}/${el.id}`;

  return {
    id: `osm:${ref}`,
    tipo,
    nombre: tags.name ?? null,
    lat,
    lon,
    distanciaM: distanciaHaversineM(origen, { lat, lon }),
    acceso: accesoDesdeTags(tags),
    web: tags.website ?? tags["contact:website"] ?? null,
    telefono: tags.phone ?? tags["contact:phone"] ?? null,
    horario: tags.opening_hours ?? null,
    // OSM tiene `length` en 368 piscinas de 417.093. Cuando está, vale; el
    // resto lo tiene que poner la capa municipal.
    vasos:
      numeroONull(tags.length) !== null
        ? [
            {
              largoM: numeroONull(tags.length),
              uso: "nado",
              cubierto: tags.covered === "yes" ? true : tags.covered === "no" ? false : null,
              cantidad: 1,
            },
          ]
        : [],
    superficie: tags.surface ?? null,
    calles: numeroONull(tags.lanes),
    fuentes: [{ origen: "osm", ref, leidoEn }],
  };
}

export async function buscarInstalaciones(opciones: {
  lat: number;
  lon: number;
  radioM: number;
  tipos: readonly TipoInstalacion[];
}): Promise<ResultadoBusqueda> {
  const { lat, lon, radioM, tipos } = opciones;
  if (tipos.length === 0) return { estado: "ok", instalaciones: [] };

  const consulta = construirConsulta(lat, lon, radioM, tipos);

  let respuesta: Response;
  try {
    // GET y no POST: `next.revalidate` solo cachea GET, y sin caché cada
    // búsqueda golpea a Overpass. La coordenada ya va redondeada a la rejilla
    // por `construirConsulta`, así que la URL no lleva la posición exacta.
    respuesta = await fetch(`${ENDPOINT}?data=${encodeURIComponent(consulta)}`, {
      headers: {
        // OBLIGATORIO. La política de uso de OSM exige un User-Agent que
        // identifique a la aplicación, y `fetch` en el servidor no manda uno
        // útil: la primera prueba en vivo se comió un 406 mientras la MISMA
        // consulta por curl respondía 200. Si esto se quita, vuelve el 406.
        "User-Agent": "entrenos-atleta/0.1 (app de entrenamiento; contacto vía github)",
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      // Las instalaciones no se mueven. Una hora de caché sobre la casilla de
      // la rejilla quita casi toda la carga sobre una API que no es nuestra.
      next: { revalidate: 3600 },
    });
  } catch (error) {
    const motivo =
      error instanceof Error && error.name === "TimeoutError"
        ? "El servicio de mapas ha tardado demasiado en responder."
        : "No se ha podido contactar con el servicio de mapas.";
    return { estado: "error", motivo };
  }

  if (!respuesta.ok) {
    // 429 y 504 son lo habitual en la instancia pública cuando va cargada.
    return {
      estado: "error",
      motivo:
        respuesta.status === 429
          ? "El servicio de mapas está saturado ahora mismo. Prueba en un minuto."
          : `El servicio de mapas ha respondido ${respuesta.status}.`,
    };
  }

  let datos: { elements?: ElementoOverpass[] };
  try {
    datos = await respuesta.json();
  } catch {
    return { estado: "error", motivo: "El servicio de mapas ha devuelto algo ilegible." };
  }

  const leidoEn = new Date().toISOString();
  const origen = { lat, lon };
  const instalaciones = (datos.elements ?? [])
    .map((el) => mapearElemento(el, origen, leidoEn))
    .filter((i): i is Instalacion => i !== null)
    .sort((a, b) => a.distanciaM - b.distanciaM);

  return { estado: "ok", instalaciones };
}
