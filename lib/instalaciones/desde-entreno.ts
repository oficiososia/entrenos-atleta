import type { DisciplineCode } from "@/lib/design/tokens";

import type { TipoInstalacion } from "./tipos";

/**
 * De la sesión de hoy al tipo de instalación que hace falta.
 *
 * Es la pieza que convierte «dónde entrenar» de un buscador genérico en algo
 * que sabe qué te toca: el atleta abre Hoy, ve que tiene natación y llega a la
 * lista con las piscinas ya cargadas, sin elegir nada.
 *
 * El ciclismo devuelve `null` A PROPÓSITO, y no es un hueco por rellenar: a la
 * bici no se va a una instalación, se va a una carretera. Eso es la fase 2
 * —rutas que encajen con el entreno— y hasta que exista es más honesto no
 * enseñar banner que mandar al atleta a una lista donde no hay nada para él.
 */
export type SugerenciaInstalacion = {
  tipo: TipoInstalacion;
  /** Lo que toca hoy: «Hoy toca natación». */
  titulo: string;
  /** La acción, en la voz de la app: «Busca una piscina cerca». */
  detalle: string;
};

/**
 * La fuerza no está en `DisciplineCode` —que solo tiene natación, ciclismo y
 * carrera— sino en su propia lista de ejercicios. Por eso entra por separado.
 */
export type SesionDelDia = {
  discipline: DisciplineCode | null;
  ejerciciosDeFuerza: number;
};

const POR_DISCIPLINA: Partial<Record<DisciplineCode, SugerenciaInstalacion>> = {
  natacion: {
    tipo: "piscina",
    titulo: "Hoy toca natación",
    detalle: "Busca una piscina cerca, con su vaso",
  },
  carrera: {
    tipo: "pista-atletismo",
    titulo: "Hoy toca carrera",
    detalle: "Busca una pista de atletismo cerca",
  },
  // `ciclismo` no está, y es deliberado. Ver el comentario de arriba.
};

const FUERZA: SugerenciaInstalacion = {
  tipo: "gimnasio",
  titulo: "Hoy toca fuerza",
  detalle: "Busca un gimnasio cerca",
};

export function sugerenciaParaSesion(
  sesion: SesionDelDia | null,
): SugerenciaInstalacion | null {
  if (sesion === null) return null;

  // La disciplina manda sobre la fuerza: una sesión de natación con core al
  // final sigue siendo una sesión de natación, y lo que hace falta es la
  // piscina, no el gimnasio.
  if (sesion.discipline !== null) {
    return POR_DISCIPLINA[sesion.discipline] ?? null;
  }

  return sesion.ejerciciosDeFuerza > 0 ? FUERZA : null;
}
