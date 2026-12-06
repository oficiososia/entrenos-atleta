/**
 * LO QUE DICE EL CARRUSEL DE INSTAGRAM (4 diapositivas de 1080 × 1350,
 * `components/preparacion-carrera/carrusel.tsx`): en la voz del entrenador,
 * en primera persona y tuteando al corredor, como la portada del formulario.
 * Las cifras salen de la guía publicada (`guia-para-el-carrusel.ts`); sin el
 * dato, la línea va sin cifra (nunca una inventada).
 *
 * El gancho es el TIEMPO, no el viento (6-dic): la guía se vuelve a publicar
 * con cada previsión (6, 10 y 12 de diciembre) y el carrusel tiene que valer
 * con viento que marca tramos y en calma. Lo que depende del viento sale de
 * `ritmoDeLaGuia`: «viento» (leyenda de colores), «desnivel» o «parejo»
 * (sin leyenda ni píldoras: «Poco viento: ritmo parejo…»).
 *
 * Lo que NO dice (decisiones del dueño): nada de que el plan esté o no esté
 * revisado (4-dic, VALIDACION-DATOS §14); ningún consejo de comer o beber
 * atribuido a nadie con título; nada que la app no haga (Sevilla no publica
 * cajones ni oleadas: el plan no da un cajón, así que no se promete).
 * Puro. Test al lado.
 */
import { fmtFecha } from "../informe";
import { ritmoDeLaGuia, type GuiaParaElCarrusel, type RitmoDeLaGuia } from "./guia-para-el-carrusel";

export const DIAPOSITIVAS = [1, 2, 3, 4] as const;
export type Diapositiva = (typeof DIAPOSITIVAS)[number];

/** «1.png» → 1; lo demás, null (404). */
export function diapositivaDe(segmento: string): Diapositiva | null {
  const m = /^([1-4])\.png$/.exec(segmento);
  return m ? (Number(m[1]) as Diapositiva) : null;
}

/** «Borja Langarica Gines» → «Borja». */
export const nombreDePila = (nombre: string) => nombre.trim().split(/\s+/)[0] || nombre;

/** «Medio Maratón de Sevilla» → «Sevilla»: la ciudad para el gancho; sin ciudad, el nombre de la carrera. */
export function lugarCorto(d: { ciudad: string | null; carrera: string }): string {
  return d.ciudad?.trim() || d.carrera;
}

/** «domingo 13 de diciembre» (sin el año: el post es de esa semana). */
export function diaDeLaCarrera(fecha: string | null): string | null {
  if (!fecha) return null;
  return fmtFecha(fecha).replace(/ de \d{4}$/, "");
}

/** «del domingo», «del sábado»… para el gancho; sin fecha, «del día de la carrera». */
export function delDia(fecha: string | null): string {
  const dia = diaDeLaCarrera(fecha)?.split(" ")[0];
  return dia ? `del ${dia}` : "del día de la carrera";
}

/** Una cifra de la franja del tiempo: «5,7–14,1 °C» sobre «aire». */
export interface CifraDelTiempo {
  cifra: string;
  rotulo: string;
}

export interface TextosDelCarrusel {
  gancho: string;
  /** Cómo sale el ritmo en la guía (null: no trae la tabla de tramos). */
  ritmo: RitmoDeLaGuia | null;
  /** La línea en el sitio de la leyenda cuando el viento no marca; null con viento (va la leyenda) o sin tramos. */
  sinViento: string | null;
  /** La franja del tiempo bajo el mapa: solo las cifras que trae la guía, y cuándo se consultó. Null sin previsión. */
  tiempo: { cifras: CifraDelTiempo[]; consulta: string | null } | null;
  /** El crédito de la previsión (Open-Meteo, CC BY 4.0), si la franja sale. */
  creditoDelTiempo: string | null;
  guia: { titulo: string; filas: Array<{ cifra: string; texto: string }>; pie: string };
  plan: { titulo: string; subtitulo: string; filas: string[] };
  cierre: { comenta: string; palabra: string; resto: string; detalle: string };
}

/** La primera fila de la diapositiva 2 (el ritmo), según cómo sale en la guía. */
function filaDelRitmo(ritmo: RitmoDeLaGuia | null, tramos: number): { cifra: string; texto: string } {
  if (ritmo === "parejo") return { cifra: "Parejo", texto: "ritmo parejo, y si el tiempo cambia te lo actualizo" };
  if (ritmo === "viento" && tramos > 1) return { cifra: String(tramos), texto: "tramos según el viento y el desnivel" };
  if (ritmo === "desnivel" && tramos > 1) return { cifra: String(tramos), texto: "tramos según el desnivel" };
  return { cifra: "", texto: "tu ritmo por tramos, y si el tiempo cambia te lo actualizo" };
}

export function textosDelCarrusel(d: { carrera: string; ciudad: string | null; fecha: string | null; entrenador: string }, g: GuiaParaElCarrusel | null): TextosDelCarrusel {
  const lugar = lugarCorto(d);
  const tramos = g?.tramos.length ?? 0;
  const ritmo = ritmoDeLaGuia(g?.tramos ?? []);
  const t = g?.tiempo ?? null;
  const cifras: CifraDelTiempo[] = t
    ? [
        ...(t.aire ? [{ cifra: t.aire, rotulo: "aire" }] : []),
        ...(t.viento ? [{ cifra: t.viento, rotulo: "viento" }] : []),
        ...(t.lluvia === null ? [] : [t.lluvia ? { cifra: "Lluvia", rotulo: "posible" } : { cifra: "Sin lluvia", rotulo: "prevista" }]),
      ]
    : [];
  return {
    gancho: `Tu ritmo para ${lugar} según el tiempo ${delDia(d.fecha)}`,
    ritmo,
    sinViento: ritmo === "parejo" ? "Poco viento: ritmo parejo de principio a fin" : ritmo === "desnivel" ? "Poco viento: el ritmo solo cambia con el desnivel" : null,
    tiempo: cifras.length > 0 ? { cifras, consulta: g?.consultada ? `Previsión del ${g.consultada}: la actualizo antes de la carrera` : null } : null,
    creditoDelTiempo: cifras.length > 0 && t?.openMeteo ? "Tiempo: Open-Meteo.com (CC BY 4.0)." : null,
    guia: {
      titulo: `Mi guía de ${lugar}, gratis`,
      filas: [
        filaDelRitmo(ritmo, tramos),
        { cifra: g?.puestosDeAgua ? String(g.puestosDeAgua) : "", texto: "puestos de agua: en qué kilómetro y qué dan" },
        { cifra: g?.salida ?? "", texto: g?.salida ? "la salida, y antes tu mañana hora a hora" : "tu mañana de carrera hora a hora hasta la salida" },
        { cifra: "PDF", texto: "para el móvil o para imprimir, con el tiempo y qué llevar" },
      ],
      pie: "Sin registrarte y sin dar tu correo",
    },
    plan: {
      titulo: "Y si me das tus datos, te preparo tu plan",
      subtitulo: "Gratis y sin cuenta",
      filas: [
        "Tu ritmo de cada tramo en minutos por kilómetro, a partir de tu tiempo objetivo o de tu última marca",
        "Cuántos hidratos tomar y en qué kilómetro, según lo que ya tomas cuando entrenas",
        "Con los geles y la bebida que tú usas, si me dices cuáles",
      ],
    },
    cierre: {
      comenta: "Comenta",
      palabra: (lugar.split(/\s+/)[0] ?? lugar).toLocaleUpperCase("es-ES"),
      resto: "y te paso la guía",
      detalle: "Te la mando por mensaje privado",
    },
  };
}
