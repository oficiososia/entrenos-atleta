/**
 * LOS TEXTOS DEL RELOJ, en las dos posiciones del interruptor
 * (`lib/intervals-icu/reloj-automatico.ts`). PURO, para el servidor y el
 * cliente. Se eligen con `EstadoDelReloj`: lo que habla de un botón de mandar
 * (el paso `hoy-reloj`), con `automatico`; lo que explica cómo conectarse,
 * con `conectable`. Encendido el interruptor, las dos son verdad.
 *
 *  - `automatico`: los de siempre, cuando intervals.icu manda los entrenos al
 *    reloj y trae lo hecho. Vuelven tal cual al encender el interruptor.
 *  - `aMano`: los de hoy (21-dic-2026). Sin prometer nada que no pase: la
 *    conexión automática «llegará pronto» y, mientras, lo que sí funciona
 *    — «Descargar para mi reloj» (.FIT/.ZWO) y «Subir actividad» (.FIT).
 *
 * Mismas palabras en todas partes: «Descargar para mi reloj», «Subir
 * actividad», «conexión automática». Tuteo, frases cortas (estilo iPhone).
 */

export interface AvisoDelReloj {
  titulo: string;
  /** La ventana que sale sola en Hoy. */
  texto: string;
  /** La fila de la campana: cabe en dos líneas a 390. */
  resumen: string;
  accion: { href: string; texto: string };
}

export interface PasoDelTutorial {
  titulo: string;
  texto: string;
}

export interface TextosDelReloj {
  avisoDeHoy: AvisoDelReloj;
  /** El paso del tutorial que señala el botón del reloj en Hoy (`hoy-reloj`). */
  tutorialHoy: PasoDelTutorial;
  /** El paso del tutorial que señala Integraciones en Ajustes (`ajustes-integraciones`). */
  tutorialAjustes: PasoDelTutorial;
  /** La frase bajo el título de Integraciones. */
  integraciones: string;
  /** Los puntos de «Tu reloj» en la guía (`lib/ayuda/guia.ts`). */
  guia: { ruta: { href: string; texto: string }; puntos: readonly string[] };
  /** Los puntos de «Actividades» en la guía: cómo llega lo hecho. */
  guiaActividades: readonly string[];
  /** La fila de Integraciones en Ajustes (con el reloj automático, seguida de su estado). */
  filaDeAjustes: string;
}

export const TEXTOS_DEL_RELOJ: { automatico: TextosDelReloj; aMano: TextosDelReloj } = {
  automatico: {
    avisoDeHoy: {
      titulo: "Conecta tu reloj",
      texto: "Con intervals.icu tus entrenos llegan solos al reloj y lo que haces vuelve aquí.",
      resumen: "Tus entrenos llegan solos al reloj y lo hecho vuelve aquí.",
      accion: { href: "/integraciones", texto: "Conectar mi reloj" },
    },
    tutorialHoy: {
      titulo: "Mándalo a tu reloj",
      texto: "Con tu reloj conectado, desde aquí le mandas el entreno de hoy o lo que queda de semana.",
    },
    tutorialAjustes: {
      titulo: "Conecta tu reloj",
      texto: "Se hace una vez, paso a paso: tus entrenos llegan al reloj y lo que hagas vuelve aquí.",
    },
    integraciones:
      "Tu reloj (Garmin, COROS, Wahoo o Suunto) se conecta a través de intervals.icu, un servicio gratuito que hace de puente: tus entrenos llegan al reloj y lo que haces vuelve aquí.",
    guia: {
      ruta: { href: "/integraciones", texto: "Conectar tu reloj" },
      puntos: [
        "Funciona con Garmin, COROS, Wahoo y Suunto.",
        "El reloj se conecta a través de intervals.icu, un servicio gratuito que hace de puente: te creas una cuenta allí una vez y no tienes que volver.",
        "Cada paso dice qué vas a ver y qué pulsar, y «Paso 2 de 4» te dice por dónde vas.",
        "Sin reloj puedes usar Nexo igual: marca tus entrenos a mano.",
      ],
    },
    guiaActividades: [
      "Lo que has hecho de verdad, tal como llega de tu reloj, ordenado por días.",
      "«Traer ahora» pide lo último que has grabado sin esperar a mañana.",
      "Se llega desde Ajustes → «Actividades».",
    ],
    filaDeAjustes: "Garmin, COROS, Wahoo o Suunto",
  },
  aMano: {
    avisoDeHoy: {
      titulo: "Tu reloj, a mano por ahora",
      texto: "La conexión automática llegará pronto. Mientras, descarga cada entreno para tu reloj y sube lo que hagas en .FIT.",
      resumen: "Descarga el entreno y sube lo que hagas en .FIT.",
      accion: { href: "/integraciones", texto: "Ver cómo" },
    },
    tutorialHoy: {
      titulo: "Llévalo a tu reloj",
      texto: "Descarga el entreno de hoy en .FIT o .ZWO e impórtalo en tu reloj o en Zwift.",
    },
    tutorialAjustes: {
      titulo: "Tu reloj",
      texto: "La conexión automática llegará pronto. Mientras, descarga cada entreno y sube lo que hagas en .FIT.",
    },
    integraciones:
      "La conexión automática con tu reloj (Garmin, COROS, Wahoo o Suunto) llegará pronto. Mientras, descarga cada entreno para tu reloj y sube lo que hagas en .FIT.",
    guia: {
      ruta: { href: "/integraciones", texto: "Ver tu reloj" },
      puntos: [
        "La conexión automática con el reloj (Garmin, COROS, Wahoo y Suunto) llegará pronto. Hasta entonces, nada llega solo.",
        "Cada entreno pendiente tiene «Descargar para mi reloj»: un .FIT para el reloj o un .ZWO para Zwift, con tus zonas.",
        "Lo que hagas, súbelo desde Actividades con «Subir actividad» (.FIT): se casa con su sesión y la marca hecha.",
        "Sin reloj puedes usar Nexo igual: marca tus entrenos a mano.",
      ],
    },
    guiaActividades: [
      "Lo que has hecho de verdad, ordenado por días.",
      "«Subir actividad» añade el .FIT de tu reloj o de Garmin Connect y lo casa con su sesión.",
      "Se llega desde Ajustes → «Actividades».",
    ],
    filaDeAjustes: "Descarga entrenos y sube actividades",
  },
};

/** `true` = los de siempre (`automatico`); `false` = los de hoy (`aMano`). */
export function textosDelReloj(deSiempre: boolean): TextosDelReloj {
  return deSiempre ? TEXTOS_DEL_RELOJ.automatico : TEXTOS_DEL_RELOJ.aMano;
}

/** La descripción de la app (metadatos y manifiesto): cierta con el interruptor en las dos posiciones. */
export const DESCRIPCION_DE_LA_APP = "Los entrenos que te asigna tu entrenador, listos para tu reloj.";
