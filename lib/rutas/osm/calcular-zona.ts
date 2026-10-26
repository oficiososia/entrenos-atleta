import type { Punto } from "@/lib/geo";

import { traerRedViaria } from "./consulta";
import { perfilesDeAlturas } from "./elevacion";
import { contraerTramos } from "./grafo";
import {
  desnivelAcumuladoM,
  desnivelPorKm,
  largoDeTramo,
  muestrear,
  pendienteNetaPct,
  sinuosidad,
} from "./metricas";
import type { TramoGuardado } from "./zonas";

/**
 * Calcula los tramos de UNA zona: trae la red viaria de Overpass, la cose en
 * tramos sin cruces, se queda con los largos y rectos y les mide la altura en
 * el CNIG. Es el trabajo caro (30-80 s de Overpass y ~10 s de alturas), y por
 * eso nunca corre delante del atleta: lo lanza `zonas-queries.ts` en segundo
 * plano con `after()` y lo usa `scripts/precalcular-tramos.ts`.
 *
 * Lo que sale se guarda tal cual en `tramos_zonas.tramos`; la evaluación contra
 * la sesión de cada día (`zonas.ts`) es aparte y barata.
 */

/** Solo se guardan tramos que puedan servir para algo. */
const LARGO_MINIMO_M = 500;
const SINUOSIDAD_MAXIMA = 1.25;
/** Un punto cada 50 m basta para dibujar el tramo en un móvil. */
const PASO_DIBUJO_M = 50;

export type ResultadoCalculo =
  | { estado: "lista"; tramos: TramoGuardado[] }
  | { estado: "fallida"; motivo: string };

/** Deja un punto cada ~50 m: el trazado completo engorda la fila sin aportar. */
function adelgazar(coords: readonly Punto[]): Array<[number, number]> {
  return muestrear(coords, PASO_DIBUJO_M).map((p) => [
    Number(p.lat.toFixed(6)),
    Number(p.lon.toFixed(6)),
  ]);
}

export async function calcularTramosDeZona(
  centro: Punto,
  radioM: number,
  deps: {
    traerRed?: typeof traerRedViaria;
    perfiles?: typeof perfilesDeAlturas;
  } = {},
): Promise<ResultadoCalculo> {
  const { traerRed = traerRedViaria, perfiles = perfilesDeAlturas } = deps;

  const red = await traerRed(centro, radioM);
  if (red.estado === "error") return { estado: "fallida", motivo: red.motivo };

  const candidatos = contraerTramos(red.red.ways, red.red.nodos, red.red.obstaculos)
    .map((tramo) => ({ tramo, largoM: largoDeTramo(tramo.coords), sinu: sinuosidad(tramo.coords) }))
    .filter((c) => c.largoM >= LARGO_MINIMO_M && c.sinu <= SINUOSIDAD_MAXIMA)
    .sort((a, b) => b.largoM - a.largoM);

  // Una zona sin tramos aprovechables (campo, mar, un polígono) es un
  // resultado, no un fallo: se guarda vacía y no se vuelve a pedir.
  if (candidatos.length === 0) return { estado: "lista", tramos: [] };

  const alturas = await perfiles(candidatos.map((c) => muestrear(c.tramo.coords)));

  const tramos: TramoGuardado[] = [];
  candidatos.forEach(({ tramo, largoM, sinu }, i) => {
    const perfil = alturas[i];
    // Sin altura no se guarda: un tramo sin desnivel medido no se puede juzgar,
    // y guardarlo como si fuera llano sería inventar.
    if (!perfil) return;
    tramos.push({
      id: tramo.id,
      nombre: tramo.nombre,
      largoM,
      desnivelPorKm: desnivelPorKm(desnivelAcumuladoM(perfil), largoM),
      pendienteMediaPct: pendienteNetaPct(perfil, largoM),
      sinuosidad: Math.round(sinu * 100) / 100,
      superficie: tramo.tags.surface ?? null,
      coords: adelgazar(tramo.coords),
    });
  });

  // Había tramos y NINGUNO trajo altura: el IGN no respondió o la zona cae
  // fuera del MDT05 (Portugal, Andorra). No se guarda vacía como si no hubiera
  // nada: se marca fallida y se reintenta.
  if (tramos.length === 0) {
    return { estado: "fallida", motivo: "No se ha podido medir la altura de ningún tramo." };
  }

  return { estado: "lista", tramos };
}
