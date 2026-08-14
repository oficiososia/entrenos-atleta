import { distanciaHaversineM, type Punto } from "@/lib/geo";

import type { Exigencia } from "../exigencia";
import { traerRedViaria, RADIO_POR_DEFECTO_M, type RedViaria } from "./consulta";
import { contraerTramos, type TramoOsm } from "./grafo";
import { perfilesDeAlturas } from "./elevacion";
import {
  desnivelAcumuladoM,
  desnivelPorKm,
  largoDeTramo,
  muestrear,
  pendienteNetaPct,
  sinuosidad,
} from "./metricas";
import { calidadDeVia } from "./vias";

/**
 * Encuentra tramos donde cabe el esfuerzo de hoy, construidos desde
 * OpenStreetMap y medidos con la elevación del IGN.
 *
 * Sustituye a los segmentos de Strava, que dejan de estar disponibles el
 * 1 de septiembre de 2026 (su `segments/explore` pasa a ser solo para
 * aplicaciones de más de 10.000 usuarios). Esto no tiene tope, ni caducidad,
 * ni cláusulas sobre lo que puedes hacer con el dato.
 */

export type TramoEncontrado = {
  id: string;
  nombre: string | null;
  largoM: number;
  /** En línea recta desde el atleta hasta la punta más cercana. */
  distanciaM: number;
  /** `null` cuando no se pudo medir la altura: desconocido, no llano. */
  desnivelPorKm: number | null;
  pendienteMediaPct: number | null;
  sinuosidad: number;
  superficie: string | null;
  coords: Punto[];
  sirve: boolean;
  motivo: string | null;
};

export type ResultadoTramosOsm =
  | { estado: "ok"; tramos: TramoEncontrado[] }
  | { estado: "error"; motivo: string };

/**
 * Sinuosidad máxima. Por encima de 1,15 el tramo serpentea lo bastante como
 * para que haya que frenar en las curvas, y una serie a ritmo constante deja
 * de serlo.
 */
const SINUOSIDAD_MAXIMA = 1.15;

/**
 * Desnivel acumulado que separa «llano» de «tobogán», en metros por kilómetro.
 * Por debajo de 15 el terreno no manda sobre el ritmo.
 */
const LLANO_MAX_M_KM = 15;

/**
 * Cuántos candidatos se miden en altura.
 *
 * El filtro barato (largo, rectitud, tipo de vía) es gratis y se aplica a
 * todos; el caro —pedirle el perfil al CNIG— solo a los mejores. Doce dan de
 * sobra para llenar una pantalla y mantienen la espera en un par de segundos.
 */
const CANDIDATOS_A_MEDIR = 12;

function distanciaAlAtleta(coords: readonly Punto[], atleta: Punto): number {
  return Math.min(
    distanciaHaversineM(atleta, coords[0]),
    distanciaHaversineM(atleta, coords[coords.length - 1]),
  );
}

/**
 * ¿Cumple este tramo lo que pide la sesión? Devuelve el motivo cuando no, que
 * es lo que permite enseñarlo igual en vez de hacerlo desaparecer.
 */
function evaluar(
  tramo: TramoEncontrado,
  exigencia: Exigencia,
): { sirve: boolean; motivo: string | null } {
  if (tramo.largoM < exigencia.largoM) {
    return { sirve: false, motivo: `Se queda corto: faltan ${exigencia.largoM - tramo.largoM} m` };
  }

  if (tramo.desnivelPorKm === null) {
    return { sirve: false, motivo: "No se ha podido medir su desnivel" };
  }

  // Una exigencia de llano se juzga por el desnivel ACUMULADO, no por la
  // pendiente entre las puntas: 19 de los 94 tramos largos de Madrid pasaban
  // el filtro de pendiente neta siendo sube-y-baja.
  const pideLlano = exigencia.pendiente.min < 0;

  if (pideLlano) {
    return tramo.desnivelPorKm <= LLANO_MAX_M_KM
      ? { sirve: true, motivo: null }
      : { sirve: false, motivo: `Sube y baja: ${tramo.desnivelPorKm} m por km` };
  }

  const media = tramo.pendienteMediaPct ?? 0;
  if (media < exigencia.pendiente.min) {
    return { sirve: false, motivo: `Sube solo al ${media}%` };
  }
  if (media > exigencia.pendiente.max) {
    return { sirve: false, motivo: `Demasiado dura: ${media}%` };
  }
  return { sirve: true, motivo: null };
}

/**
 * Nota barata, sin salir a pedir alturas. Sirve para elegir a quién merece la
 * pena medir: los que llegan al largo pedido, van rectos y son de buena vía.
 */
function notaPrevia(tramo: TramoOsm, largoM: number, exigencia: Exigencia): number {
  if (largoM < exigencia.largoM) return 0;

  const rectitud = Math.max(0, 2 - sinuosidad(tramo.coords));
  // No premia ser gigantesco: pasado el doble de lo que pide, sobra sitio.
  const holgura = Math.min(largoM / exigencia.largoM, 2);

  return calidadDeVia(tramo.tags) * rectitud * holgura;
}

/** Los que sirven primero y, dentro, el más cercano. */
function ordenar(tramos: TramoEncontrado[]): TramoEncontrado[] {
  return [...tramos].sort(
    (a, b) => Number(b.sirve) - Number(a.sirve) || a.distanciaM - b.distanciaM,
  );
}

export async function buscarTramosOsm(opciones: {
  atleta: Punto;
  exigencia: Exigencia;
  radioM?: number;
  traerRed?: (centro: Punto, radioM: number) => ReturnType<typeof traerRedViaria>;
  perfiles?: typeof perfilesDeAlturas;
}): Promise<ResultadoTramosOsm> {
  const {
    atleta,
    exigencia,
    radioM = RADIO_POR_DEFECTO_M,
    traerRed = traerRedViaria,
    perfiles = perfilesDeAlturas,
  } = opciones;

  const red = await traerRed(atleta, radioM);
  if (red.estado === "error") return red;

  const candidatos = prepararCandidatos(red.red, exigencia);
  if (candidatos.length === 0) {
    return { estado: "ok", tramos: [] };
  }

  const alturas = await perfiles(candidatos.map((c) => muestrear(c.tramo.coords)));

  const tramos = candidatos.map(({ tramo, largoM }, i) => {
    const perfil = alturas[i];
    const desnivel = perfil ? desnivelAcumuladoM(perfil) : null;

    const encontrado: TramoEncontrado = {
      id: tramo.id,
      nombre: tramo.nombre,
      largoM,
      distanciaM: distanciaAlAtleta(tramo.coords, atleta),
      desnivelPorKm: desnivel === null ? null : desnivelPorKm(desnivel, largoM),
      pendienteMediaPct: perfil ? pendienteNetaPct(perfil, largoM) : null,
      sinuosidad: Math.round(sinuosidad(tramo.coords) * 100) / 100,
      superficie: tramo.tags.surface ?? null,
      coords: tramo.coords,
      sirve: false,
      motivo: null,
    };

    return { ...encontrado, ...evaluar(encontrado, exigencia) };
  });

  return { estado: "ok", tramos: ordenar(tramos) };
}

/**
 * Cose la red, descarta lo que no llega y se queda con los mejores para medir.
 * Se exporta para poder probar la cadena entera sin red.
 */
export function prepararCandidatos(
  red: RedViaria,
  exigencia: Exigencia,
): Array<{ tramo: TramoOsm; largoM: number; nota: number }> {
  return contraerTramos(red.ways, red.nodos, red.obstaculos)
    .map((tramo) => {
      const largoM = largoDeTramo(tramo.coords);
      return { tramo, largoM, nota: notaPrevia(tramo, largoM, exigencia) };
    })
    .filter((c) => c.nota > 0 && sinuosidad(c.tramo.coords) <= SINUOSIDAD_MAXIMA)
    .sort((a, b) => b.nota - a.nota)
    .slice(0, CANDIDATOS_A_MEDIR);
}
