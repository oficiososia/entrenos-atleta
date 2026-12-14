import type { DisciplineCode } from "@/lib/design/tokens";
import type { Exigencia } from "@/lib/rutas/exigencia";

/**
 * De la sesión de hoy a dónde puede ir el atleta a hacerla.
 *
 * Es la pieza que convierte «dónde entrenar» de un buscador genérico en algo
 * que sabe qué te toca: se abre Hoy, hay natación, y se llega a la lista con
 * las piscinas cargadas sin elegir nada.
 *
 * Devuelve una LISTA porque hay un caso con dos respuestas legítimas: unas
 * series de carrera se pueden hacer en la pista de atletismo o en un tramo de
 * la calle, y esa es una decisión del atleta —según el día, el tiempo y las
 * ganas—, no algo que deba resolver la app por él. Cuando solo hay una
 * respuesta, no se pregunta nada.
 */

export type ClaveDestino = "piscina" | "gimnasio" | "pista" | "tramos";

export type Destino = {
  clave: ClaveDestino;
  href: string;
  /** Lo que se busca: «Una piscina cerca». */
  titulo: string;
  /** El matiz: «con su vaso», «de 783 m en llano». */
  detalle: string;
};

/**
 * La fuerza no está en `DisciplineCode` —que solo tiene natación, ciclismo y
 * carrera— sino en su propia lista de ejercicios, y por eso entra aparte.
 *
 * `exigencia` es lo que el terreno tiene que dar hoy; llega `null` cuando la
 * sesión no tiene series en zona alta, o cuando no se pueden dimensionar (el
 * caso del ciclismo: sus zonas son vatios y la potencia no da velocidad).
 * Sin exigencia NO se ofrecen tramos: mandar al atleta a una pantalla que va a
 * disculparse es peor que no ofrecerle nada.
 */
export type SesionDelDia = {
  discipline: DisciplineCode | null;
  ejerciciosDeFuerza: number;
  exigencia: Exigencia | null;
};

const PISCINA: Destino = {
  clave: "piscina",
  href: "/donde-entrenar?en=interior&tipo=piscina",
  titulo: "Una piscina cerca",
  detalle: "Con la medida de su vaso",
};

const GIMNASIO: Destino = {
  clave: "gimnasio",
  href: "/donde-entrenar?en=interior&tipo=gimnasio",
  titulo: "Un gimnasio cerca",
  detalle: "Con horario y tarifas",
};

const PISTA: Destino = {
  clave: "pista",
  href: "/donde-entrenar?en=interior&tipo=pista-atletismo",
  titulo: "Una pista de atletismo",
  detalle: "Distancias medidas y sin tráfico",
};

function tramos(exigencia: Exigencia): Destino {
  const terreno =
    exigencia.pendiente == null
      ? "en cualquier terreno"
      : exigencia.pendiente.min < 0
        ? "en llano"
        : `en cuesta del ${exigencia.pendiente.min} al ${exigencia.pendiente.max}%`;

  return {
    clave: "tramos",
    href: "/donde-entrenar?en=aire-libre",
    titulo: "Un tramo en la calle",
    detalle: `De ${exigencia.largoM} m ${terreno}`,
  };
}

/** El encabezado del banner: qué toca hoy. */
export function tituloDeSesion(sesion: SesionDelDia | null): string | null {
  if (sesion === null) return null;

  if (sesion.discipline === "natacion") return "Hoy toca natación";
  if (sesion.discipline === "ciclismo") return "Hoy toca bici";
  if (sesion.discipline === "carrera") {
    return sesion.exigencia ? `Hoy toca carrera: ${sesion.exigencia.etiqueta}` : "Hoy toca carrera";
  }
  return sesion.ejerciciosDeFuerza > 0 ? "Hoy toca fuerza" : null;
}

export function destinosParaSesion(sesion: SesionDelDia | null): Destino[] {
  if (sesion === null) return [];

  switch (sesion.discipline) {
    case "natacion":
      return [PISCINA];

    // La carrera es el único caso con dos respuestas buenas: la pista da
    // distancias medidas y cero coches; el tramo de calle está más cerca y no
    // aburre. Solo se pregunta cuando hay series que colocar — para un rodaje
    // suave la pista sola es la respuesta.
    case "carrera":
      return sesion.exigencia ? [PISTA, tramos(sesion.exigencia)] : [PISTA];

    // A la bici no se va a una instalación. Si la sesión no se puede
    // dimensionar, no hay nada honesto que ofrecer y no se pinta banner.
    case "ciclismo":
      return sesion.exigencia ? [tramos(sesion.exigencia)] : [];

    default:
      return sesion.ejerciciosDeFuerza > 0 ? [GIMNASIO] : [];
  }
}
