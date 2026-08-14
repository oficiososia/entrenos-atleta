import { cajaAlrededor, distanciaHaversineM, type Punto } from "@/lib/geo";

import type { Exigencia } from "./exigencia";

/**
 * Busca TRAMOS donde quepa el esfuerzo de hoy, usando los segmentos de Strava.
 *
 * Por qué segmentos y no rutas: los endpoints de `routes` de Strava devuelven
 * solo las rutas del propio atleta. `segments/explore` es el único que consulta
 * datos de la COMUNIDAD por zona geográfica — y un segmento es exactamente lo
 * que buscamos: un tramo con nombre que la gente repite, con su distancia y su
 * pendiente media ya medidas.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * CONTRATO DE USO — LEER ANTES DE TOCAR NADA DE ESTE FICHERO
 * ─────────────────────────────────────────────────────────────────────────
 *
 * Esta función cumple los términos de Strava (API Policy, versión vigente en
 * agosto de 2026) POR CÓMO ESTÁ CONSTRUIDA, no por casualidad. Cuatro
 * propiedades la sostienen, y cada una responde a una cláusula distinta:
 *
 *   1. Se consulta EN VIVO, por petición del atleta. No hay catálogo propio de
 *      segmentos. → §5.7, que prohíbe agregar, cachear o almacenar información
 *      de geolocalización.
 *   2. NO SE PERSISTE NADA. Lo que devuelve viaja a la pantalla y se olvida.
 *      → §6.2, que topa la caché en siete días.
 *   3. Se le enseña SOLO al atleta que autenticó su cuenta. → §2.3 y §6.2.
 *   4. NO ENTRA EN NINGÚN PROMPT. → §5.3, que prohíbe el uso de sus datos en
 *      la operación de cualquier aplicación de IA, nombrando explícitamente
 *      *grounding*, *embeddings*, RAG y «ingestion into a context window».
 *
 * Lo que ROMPERÍA el contrato, y por tanto NO se puede hacer aquí ni aguas
 * abajo: guardar estos tramos en Supabase, enseñárselos al ENTRENADOR, pasarlos
 * al copiloto, o precalcular un índice con ellos.
 *
 * Y un techo que no es legal sino comercial: desde el 1 de junio de 2026 el
 * Standard Tier de Strava topa en DIEZ ATLETAS. Pasar de ahí exige solicitar el
 * Extended Access. Por eso esto es un ATAJO PARA VALIDAR y no la arquitectura
 * final: el sustituto es el índice propio sobre OSM + elevación del CNIG, que
 * no depende de nadie y no tiene tope.
 */

/** Lo que devuelve `segments/explore`, recortado a lo que se usa. */
export type SegmentoStrava = {
  id: number;
  name: string;
  distance: number;
  avg_grade: number;
  elev_difference: number;
  climb_category: number;
  start_latlng: [number, number];
};

export type Tramo = {
  id: number;
  nombre: string;
  largoM: number;
  pendienteMedia: number;
  /** En línea recta desde el atleta. No es distancia de camino. */
  distanciaM: number;
  sirve: boolean;
  /** Por qué NO sirve. `null` cuando sirve. */
  motivo: string | null;
};

export type ResultadoTramos =
  | { estado: "ok"; tramos: Tramo[]; tope: boolean }
  | { estado: "sin-strava" }
  | { estado: "error"; motivo: string };

/**
 * Strava devuelve como mucho DIEZ segmentos por consulta y no pagina, da igual
 * lo grande que sea la caja. No es un detalle de implementación: significa que
 * la lista nunca es exhaustiva, y la interfaz tiene que decirlo en vez de dejar
 * creer que eso es todo lo que hay alrededor.
 */
export const TOPE_STRAVA = 10;

export type TipoActividad = "running" | "riding";

/**
 * ¿Cabe el esfuerzo en este tramo?
 *
 * Dos condiciones, y el orden del mensaje importa: primero se mira el largo,
 * porque «se queda corto» es lo que el atleta puede juzgar de un vistazo, y
 * después la pendiente.
 *
 * El tramo puede ser MÁS largo de lo pedido sin problema —se recorre la parte
 * que haga falta—, pero nunca más corto: partir una serie en dos por llegar al
 * final del tramo es exactamente lo que se intenta evitar.
 */
export function evaluarTramo(
  segmento: SegmentoStrava,
  exigencia: Exigencia,
  origen: Punto,
): Tramo {
  const largoM = Math.round(segmento.distance);
  const pendienteMedia = segmento.avg_grade;

  const corto = largoM < exigencia.largoM;
  const fueraDePendiente =
    pendienteMedia < exigencia.pendiente.min || pendienteMedia > exigencia.pendiente.max;

  let motivo: string | null = null;
  if (corto) {
    motivo = `Se queda corto: faltan ${exigencia.largoM - largoM} m`;
  } else if (fueraDePendiente) {
    motivo =
      pendienteMedia > exigencia.pendiente.max
        ? `Sube al ${pendienteMedia}%`
        : `Baja al ${pendienteMedia}%`;
  }

  return {
    id: segmento.id,
    nombre: segmento.name,
    largoM,
    pendienteMedia,
    distanciaM: distanciaHaversineM(origen, {
      lat: segmento.start_latlng[0],
      lon: segmento.start_latlng[1],
    }),
    sirve: motivo === null,
    motivo,
  };
}

/**
 * Los que sirven primero y, dentro de cada grupo, el más cercano.
 *
 * Los que no sirven NO se tiran: enseñarlos con su motivo («se queda corto:
 * faltan 180 m») le dice al atleta que sí se ha mirado por ahí, y le deja
 * decidir si le vale igual. Una lista vacía no distingue «no hay nada» de «no
 * he buscado bien».
 */
export function ordenarTramos(tramos: Tramo[]): Tramo[] {
  return [...tramos].sort(
    (a, b) => Number(b.sirve) - Number(a.sirve) || a.distanciaM - b.distanciaM,
  );
}

export function construirRutaExplore(
  centro: Punto,
  radioM: number,
  tipo: TipoActividad,
): string {
  const { sw, ne } = cajaAlrededor(centro, radioM);
  const bounds = [sw.lat, sw.lon, ne.lat, ne.lon].map((n) => n.toFixed(5)).join(",");
  return `/segments/explore?bounds=${bounds}&activity_type=${tipo}`;
}

/**
 * `consultar` se inyecta para que este módulo no dependa del cliente de Strava
 * —que es `server-only` y necesita la sesión— y se pueda probar entero sin red.
 */
export async function buscarTramos(opciones: {
  centro: Punto;
  radioM: number;
  tipo: TipoActividad;
  exigencia: Exigencia;
  consultar: (ruta: string) => Promise<{ segments?: SegmentoStrava[] }>;
}): Promise<ResultadoTramos> {
  const { centro, radioM, tipo, exigencia, consultar } = opciones;

  let respuesta: { segments?: SegmentoStrava[] };
  try {
    respuesta = await consultar(construirRutaExplore(centro, radioM, tipo));
  } catch (error) {
    // El error se propaga con su motivo. Devolver una lista vacía convertiría
    // «no he podido preguntar» en «no hay tramos», que es el fallo que este
    // proyecto ya tiene fichado.
    return {
      estado: "error",
      motivo:
        error instanceof Error && /401|403/.test(error.message)
          ? "Tu conexión con Strava ha caducado. Vuelve a vincularla desde Ajustes."
          : "No se ha podido consultar los tramos en Strava.",
    };
  }

  const segmentos = respuesta.segments ?? [];
  const tramos = ordenarTramos(segmentos.map((s) => evaluarTramo(s, exigencia, centro)));

  return { estado: "ok", tramos, tope: segmentos.length >= TOPE_STRAVA };
}
