/**
 * LO QUE DICE EL CARRUSEL DE INSTAGRAM (3 diapositivas de 1080 × 1350,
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

export const DIAPOSITIVAS = [1, 2, 3] as const;
export type Diapositiva = (typeof DIAPOSITIVAS)[number];

/** «1.png» → 1; lo demás, null (404). */
export function diapositivaDe(segmento: string): Diapositiva | null {
  const m = /^([1-3])\.png$/.exec(segmento);
  return m ? (Number(m[1]) as Diapositiva) : null;
}

/**
 * El gancho de la apertura por carrera (`clave` del catálogo), cuando hay campaña: el dueño, 6-dic,
 * «Después de Valencia, toca Sevilla» (el maratón de Valencia fue el domingo antes). Sin entrada, el genérico.
 */
export const GANCHO_DE_CAMPANA: Readonly<Record<string, string>> = {
  "media-sevilla": "Después de Valencia, toca Sevilla",
};

/** Una cifra con su fuente (revisada por pares): lo que estresa prepararlo todo. */
export interface DatoDelEstres {
  cifra: string;
  texto: string;
  fuente: string;
}

/**
 * Las cifras de la apertura (el dueño, 6-dic: «datos clave del estrés que supone prepararlo todo»,
 * con fuente). Solo estudios revisados por pares, la frase sin estirar lo que dice cada uno.
 */
export const DATOS_DEL_ESTRES: readonly DatoDelEstres[] = [
  // Nikolaidis, Ćuk, Knechtle (2019) Medicina 55(1):14, doi:10.3390/medicina55010014: 7.258 que acabaron la
  // media de Liubliana 2017; frenada progresiva, cada tramo más lento que el anterior y sin acelerón final.
  { cifra: "7.258", texto: "corredores de media maratón: de media, cada tramo más lento que el anterior", fuente: "Nikolaidis y cols., 2019" },
  // Pugh y cols. (2018) Nutrients 10(7):811, doi:10.3390/nu10070811: 96 populares de Liverpool y Dublín 2017,
  // el 27 % con síntomas digestivos moderados en carrera. MARATÓN: se dice.
  { cifra: "27 %", texto: "de maratonianos populares, con molestias de estómago en carrera", fuente: "Pugh y cols., 2018" },
  // Smyth (2021) PLoS One 16(5):e0251513, doi:10.1371/journal.pone.0251513: >4 millones de registros; «muro»
  // definido por el ritmo (hundimiento al final), 28 % de hombres y 17 % de mujeres. MARATÓN: se dice.
  { cifra: "28 %", texto: "de los hombres se hunden al final del maratón (el 17 % de ellas)", fuente: "Smyth, 2021" },
];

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
  /** La 1: el gancho, lo que estresa prepararlo todo (con fuente) y el remate. */
  apertura: { gancho: string; entradilla: string; datos: readonly DatoDelEstres[]; remate: string };
  /** La 3: el enlace, en la bio; lo que hay detrás (la guía y el plan). */
  enlace: { titulo: string; filas: Array<{ rotulo: string; texto: string }>; pie: string };
}

export function textosDelCarrusel(d: { clave: string; carrera: string; ciudad: string | null; fecha: string | null; entrenador: string }, g: GuiaParaElCarrusel | null): TextosDelCarrusel {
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
    apertura: {
      gancho: GANCHO_DE_CAMPANA[d.clave] ?? `${lugar}: que no se te escape nada`,
      entradilla: "Prepararlo todo estresa. Y es fácil fallar en algo:",
      datos: DATOS_DEL_ESTRES,
      remate: "Mi guía te lo deja hecho",
    },
    enlace: {
      titulo: "El enlace, en mi bio",
      filas: [
        {
          rotulo: "La guía, gratis",
          texto: [
            cifras.length > 0 ? "el tiempo del día" : "el tiempo",
            g?.puestosDeAgua ? `los ${g.puestosDeAgua} puestos de agua` : "los puestos de agua",
            "tu mañana hora a hora",
            "en PDF",
          ].join(", ").replace(/, en PDF$/, " y en PDF"),
        },
        { rotulo: "Tu plan, gratis", texto: "tu ritmo por kilómetro, tus hidratos y tus geles" },
      ],
      pie: "Sin registrarte y sin cuenta",
    },
  };
}
