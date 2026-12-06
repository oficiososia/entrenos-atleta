/**
 * LO QUE DICE EL CARRUSEL DE INSTAGRAM (4 diapositivas de 1080 × 1350,
 * `components/preparacion-carrera/carrusel.tsx`): en la voz del entrenador,
 * en primera persona y tuteando al corredor, como la portada del formulario.
 * Las cifras salen de la guía publicada (`guia-para-el-carrusel.ts`); sin el
 * dato, la línea va sin cifra (nunca una inventada).
 *
 * Lo que NO dice (decisiones del dueño): nada de que el plan esté o no esté
 * revisado (4-dic, VALIDACION-DATOS §14); ningún consejo de comer o beber
 * atribuido a nadie con título; nada que la app no haga (Sevilla no publica
 * cajones ni oleadas: el plan no da un cajón, así que no se promete).
 * Puro. Test al lado.
 */
import { fmtFecha } from "../informe";
import type { GuiaParaElCarrusel } from "./guia-para-el-carrusel";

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

export interface TextosDelCarrusel {
  gancho: string;
  /** La nota del viento bajo el mapa (la previsión cambia: se dice cuándo se consultó). */
  notaDelViento: string | null;
  guia: { titulo: string; filas: Array<{ cifra: string; texto: string }>; pie: string };
  plan: { titulo: string; subtitulo: string; filas: string[] };
  cierre: { comenta: string; palabra: string; resto: string; detalle: string };
}

export function textosDelCarrusel(d: { carrera: string; ciudad: string | null; fecha: string | null; entrenador: string }, g: GuiaParaElCarrusel | null): TextosDelCarrusel {
  const lugar = lugarCorto(d);
  const tramos = g?.tramos.length ?? 0;
  const conViento = (g?.tramos ?? []).some((t) => t.viento !== "flojo");
  return {
    gancho: `Tu ritmo km a km para ${lugar} según el viento ${delDia(d.fecha)}`,
    notaDelViento: g?.consultada && conViento ? `Viento de la previsión consultada el ${g.consultada}: puede cambiar hasta el día de la carrera.` : null,
    guia: {
      titulo: `Mi guía de ${lugar}, gratis`,
      filas: [
        { cifra: tramos > 1 ? String(tramos) : "", texto: conViento ? "tramos, cada uno con su viento y cuánto apretar o aflojar" : "tramos, y cuánto apretar o aflojar en cada uno" },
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
