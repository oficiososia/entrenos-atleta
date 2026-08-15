import type { Punto } from "@/lib/geo";

/**
 * Perfil de alturas del CNIG, sobre el MDT05 del PNOA.
 *
 * OpenStreetMap no tiene altura utilizable en las vías: la etiqueta `incline`
 * está en el **0,65%** de los 265 millones de ways con `highway`, y de ese
 * poco el 85% es cualitativo («up», «steep») y va sobre todo en escaleras. O
 * sea que la topología la pone OSM y la altura hay que traerla de otro sitio.
 *
 * Ese otro sitio es el Instituto Geográfico Nacional. Su modelo tiene celdas
 * de **5 metros**, y eso importa: con un modelo de 30 m (SRTM, Copernicus) el
 * error de pendiente en tramos de medio kilómetro es de ~5 puntos —peor que
 * promediar trazas de GPS de móvil— y encima son modelos de SUPERFICIE, o sea
 * que en un camino de bosque te dan la copa del árbol y aparecen repechos de
 * 20 m que no existen. El MDT05 es del terreno.
 *
 * Gratis, sin clave y sin registro, con licencia CC-BY 4.0 que permite uso
 * comercial. La atribución es obligatoria y va en la pantalla.
 */

const ENDPOINT = "https://api-processes.idee.es/processes/elevationProfile/execution";
const TIMEOUT_MS = 20_000;

/**
 * Cuántos perfiles se piden a la vez.
 *
 * Ocho es el punto dulce medido: con 8 hilos los 94 tramos de Madrid salieron
 * en 12,3 s (94 de 94). Con 16 bajó a 6,7 s **pero se perdieron 2 por conexión
 * cortada**. Un servicio público gratuito no se aprieta hasta que rompe.
 *
 * Se usa 6 porque aquí solo se perfilan los mejores candidatos, no 94, y con
 * ese número la latencia ya no la marca la concurrencia.
 */
const CONCURRENCIA = 6;

/** Respuesta real: `{"id":"ElevationProfile","crs":4326,"values":[[lon,lat,ele],…]}`. */
type RespuestaCnig = { values?: number[][] };

function aWkt(puntos: readonly Punto[]): string {
  const pares = puntos.map((p) => `(${p.lon.toFixed(6)} ${p.lat.toFixed(6)})`).join(",");
  return `MULTIPOINT(${pares})`;
}

async function perfilDeUno(
  puntos: readonly Punto[],
  consultar: (cuerpo: unknown) => Promise<RespuestaCnig>,
): Promise<number[] | null> {
  if (puntos.length < 2) return null;

  try {
    const datos = await consultar({
      inputs: {
        geom: aWkt(puntos),
        formato: "wkt",
        crs: 4326,
        // 25 m: el modelo tiene celdas de 5 m, así que pedir más fino no añade
        // información y multiplica el tamaño de la respuesta.
        distance: 25,
        withCoord: true,
      },
    });

    // Cada valor es [lon, lat, altura]; solo interesa la tercera.
    const alturas = (datos.values ?? [])
      .map((v) => v[2])
      .filter((a): a is number => typeof a === "number" && Number.isFinite(a));

    return alturas.length >= 2 ? alturas : null;
  } catch {
    // Un perfil que falla deja su tramo sin altura. Se marca como desconocido
    // aguas arriba en vez de darlo por llano, que sería inventar.
    return null;
  }
}

/**
 * Perfiles de varios tramos, de seis en seis. Devuelve un array del mismo
 * tamaño y en el mismo orden; `null` donde no se pudo medir.
 */
export async function perfilesDeAlturas(
  tramos: ReadonlyArray<readonly Punto[]>,
  consultar: (cuerpo: unknown) => Promise<RespuestaCnig> = consultarCnig,
): Promise<Array<number[] | null>> {
  const salida: Array<number[] | null> = new Array(tramos.length).fill(null);

  for (let i = 0; i < tramos.length; i += CONCURRENCIA) {
    const lote = tramos.slice(i, i + CONCURRENCIA);
    const perfiles = await Promise.all(lote.map((p) => perfilDeUno(p, consultar)));
    perfiles.forEach((perfil, j) => {
      salida[i + j] = perfil;
    });
  }

  return salida;
}

async function consultarCnig(cuerpo: unknown): Promise<RespuestaCnig> {
  const respuesta = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": "entrenos-atleta/0.1 (app de entrenamiento; contacto vía github)",
    },
    body: JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    // El terreno no cambia. Un mes de caché es conservador.
    next: { revalidate: 2_592_000 },
  });

  if (!respuesta.ok) throw new Error(`cnig ${respuesta.status}`);
  return respuesta.json();
}

/** Atribución obligatoria de la licencia CC-BY 4.0 del IGN. */
export const ATRIBUCION_CNIG = "Obra derivada de MDT05 CC-BY 4.0 scne.es";
