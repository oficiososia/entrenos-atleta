/**
 * EL GLOSARIO de Nexo: UN sitio para lo que la app dice con siglas (QA 9-nov,
 * «María»: «¿qué es TSB?»). Cada término lleva su nombre, una definición corta
 * en tuteo y, en una línea, de dónde sale (fórmula o fuente). Lo usan
 * `components/ayuda/ayuda-de-termino.tsx` (el «?» que abre la hoja), Analítica,
 * Actividades (la carga) y el recorrido de bienvenida
 * (`components/bienvenida/tutorial.tsx`). Los números de las fórmulas son los de
 * la app: CTL 42 días y ATL 7 (`lib/actividades/metrics.ts`).
 */

export type ClaveDeTermino =
  | "ctl"
  | "atl"
  | "tsb"
  | "tss"
  | "ftp"
  | "css"
  | "zonas"
  | "rpe"
  | "forma"
  | "mejor-hora";

export interface Termino {
  /** Cómo se escribe: «CTL», «Tu forma». */
  nombre: string;
  /** Su significado en llano: una o dos frases, tuteando. */
  definicion: string;
  /** De dónde sale, en una línea (fórmula o fuente). */
  fuente: string;
}

export const GLOSARIO: Readonly<Record<ClaveDeTermino, Termino>> = {
  ctl: {
    nombre: "CTL",
    definicion: "Tu forma de fondo: lo que has entrenado de media en las últimas semanas. Sube despacio y baja despacio.",
    fuente: "Media móvil exponencial del TSS diario con constante de 42 días.",
  },
  atl: {
    nombre: "ATL",
    definicion: "Tu fatiga reciente: lo cargados que vienen los últimos días. Sube y baja rápido.",
    fuente: "Media móvil exponencial del TSS diario con constante de 7 días.",
  },
  tsb: {
    nombre: "TSB",
    definicion: "Lo fresco que estás hoy. Positivo, vas descansado; muy negativo, vas cargado y conviene aflojar.",
    fuente: "TSB = CTL − ATL (los de ayer).",
  },
  tss: {
    nombre: "TSS",
    definicion: "Lo que te cuesta un entreno en un solo número. 100 es una hora al máximo ritmo que aguantarías una hora.",
    fuente: "Duración (h) × IF² × 100; el IF compara tu esfuerzo con tu umbral (FTP, ritmo o pulso).",
  },
  ftp: {
    nombre: "FTP",
    definicion: "La potencia que podrías mantener una hora en la bici. De ella salen tus zonas de ciclismo.",
    fuente: "Lo fija tu entrenador (test o modelo de tu curva de potencia), en vatios.",
  },
  css: {
    nombre: "CSS",
    definicion: "Tu ritmo de nado sostenible, por cada 100 m. De él salen tus zonas de natación.",
    fuente: "Test de 400 m y 200 m: (400 − 200) ÷ (t400 − t200) s por metro.",
  },
  zonas: {
    nombre: "Zonas Z1–Z8",
    definicion: "Escalones de intensidad: Z1 es suave y conversando; Z4, tu umbral; de Z5 para arriba, cada vez más fuerte y corto.",
    fuente: "Porcentajes de tu umbral (ritmo, vatios o pulso) que fija tu entrenador.",
  },
  rpe: {
    nombre: "RPE",
    definicion: "Cuánto te ha costado, de 0 a 10: 0 es nada, 10 es lo máximo que has sentido.",
    fuente: "Escala de esfuerzo percibido de Borg (CR-10).",
  },
  forma: {
    nombre: "Tu forma",
    definicion: "Un vistazo a cómo vienes: tu fondo (CTL), tu fatiga (ATL) y lo fresco que estás (TSB), con su cambio en 7 días.",
    fuente: "CTL, ATL y TSB de tus entrenos, calculados cada día.",
  },
  "mejor-hora": {
    nombre: "«Mejor de X a Y»",
    definicion: "El tramo del día con mejor tiempo para tu entreno al aire libre: sin lluvia y sin calor ni frío fuertes.",
    fuente: "Previsión por horas de Open-Meteo para tu localidad.",
  },
};

/** El término, o `undefined` si la clave no está (un typo no tumba la pantalla). */
export function terminoDe(clave: ClaveDeTermino): Termino {
  return GLOSARIO[clave];
}
