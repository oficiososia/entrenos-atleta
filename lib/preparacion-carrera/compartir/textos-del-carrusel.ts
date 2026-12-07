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
 * La 4 (7-dic, el dueño): con campaña, «Comenta SEVILLA y te paso la guía»
 * (`PALABRA_DE_CAMPANA`); sin ella, «El enlace, en mi bio».
 * La PORTADA (7-dic, el dueño: «que en una frase lo veas y coja el gancho»): solo
 * «la guía definitiva» y para quién es; Valencia y las cifras, a la 2.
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

/**
 * El gancho de la apertura por carrera (`clave` del catálogo), cuando hay campaña: el dueño, 6-dic,
 * «Después de Valencia, toca Sevilla» (el maratón de Valencia fue el domingo antes). Sin entrada, el genérico.
 */
export const GANCHO_DE_CAMPANA: Readonly<Record<string, string>> = {
  "media-sevilla": "Después de Valencia, toca Sevilla",
};

/**
 * El titular de la PORTADA por carrera, cuando hay campaña (7-dic, el dueño: «la guía definitiva»).
 * Sin entrada, «La guía definitiva de <la carrera>».
 */
export const PORTADA_DE_CAMPANA: Readonly<Record<string, string>> = {
  "media-sevilla": "La guía definitiva de la Media de Sevilla",
};

/**
 * La palabra que se comenta para recibir la guía, por carrera (7-dic, el dueño: «Comenta SEVILLA y te
 * paso la guía»). Sin entrada, la 4 manda al enlace de la bio.
 */
export const PALABRA_DE_CAMPANA: Readonly<Record<string, string>> = {
  "media-sevilla": "SEVILLA",
};

/** Una cifra con su fuente (revisada por pares): lo que estresa prepararlo todo. */
export interface DatoDelEstres {
  cifra: string;
  texto: string;
  fuente: string;
}

/**
 * Las cifras de la apertura (el dueño, 6-dic: el ESTRÉS DEL DÍA A DÍA, con fuente; las de maratón,
 * fuera). Solo estudios revisados por pares (comprobados en PubMed), sin estirar lo que dice cada uno.
 */
export const DATOS_DEL_ESTRES: readonly DatoDelEstres[] = [
  // Scheer, Valero, Valero, Weiss, Rosemann, Knechtle (2025) Front Psychol 16:1619220, doi:10.3389/fpsyg.2025.1619220:
  // 601 corredores de fondo; en los de MEDIA, el 25,2 % da positivo en el cribado de ansiedad (cuestionario, no diagnóstico).
  { cifra: "1 de 4", texto: "corredores de media maratón da positivo en ansiedad", fuente: "Scheer y cols., 2025" },
  // El mismo estudio: el 38,3 % de los de media da positivo en problemas de sueño (en general, no la víspera).
  { cifra: "38 %", texto: "de corredores de media maratón duerme mal", fuente: "Scheer y cols., 2025" },
  // Juliff, Halson, Peiffer (2015) J Sci Med Sport 18(1):13-8, doi:10.1016/j.jsams.2014.02.007: 283 deportistas de élite
  // de varios deportes (NO corredores: se dice «deportistas»); el 64 % durmió peor la víspera de una competición importante.
  { cifra: "2 de 3", texto: "deportistas duermen peor la noche antes de competir", fuente: "Juliff y cols., 2015" },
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

/** «domingo 13» (el día y su número): para «Si corres el domingo 13». */
export function diaCorto(fecha: string | null): string | null {
  return diaDeLaCarrera(fecha)?.split(" ").slice(0, 2).join(" ") ?? null;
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
  /** La 1, la portada: una frase que se lee de un vistazo y para quién es. */
  portada: { titulo: string; paraQuien: string; sello: string };
  /** La 2: el gancho de la campaña, lo que estresa prepararlo todo (con fuente) y el remate. */
  apertura: { gancho: string; entradilla: string; datos: readonly DatoDelEstres[]; remate: string };
  /** La 4: cómo pedir la guía (comentar `palabra`, o el enlace de la bio sin campaña) y lo que hay detrás. */
  enlace: { titulo: string; palabra: string | null; filas: Array<{ rotulo: string; texto: string }>; pie: string };
}

export function textosDelCarrusel(d: { clave: string; carrera: string; ciudad: string | null; fecha: string | null; entrenador: string }, g: GuiaParaElCarrusel | null): TextosDelCarrusel {
  const lugar = lugarCorto(d);
  const tramos = g?.tramos.length ?? 0;
  const ritmo = ritmoDeLaGuia(g?.tramos ?? []);
  const t = g?.tiempo ?? null;
  const palabra = PALABRA_DE_CAMPANA[d.clave] ?? null;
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
    portada: {
      titulo: PORTADA_DE_CAMPANA[d.clave] ?? `La guía definitiva de ${d.carrera}`,
      paraQuien: `Si corres ${diaCorto(d.fecha) ? `el ${diaCorto(d.fecha)}` : "esta carrera"}, necesitas esto`,
      sello: "Gratis",
    },
    apertura: {
      gancho: GANCHO_DE_CAMPANA[d.clave] ?? `${lugar}: que no se te escape nada`,
      entradilla: "Ya vas con el estrés del día a día. Prepararlo todo no debería sumar más:",
      datos: DATOS_DEL_ESTRES,
      remate: "Mi guía te lo deja hecho",
    },
    enlace: {
      titulo: palabra ? `Comenta ${palabra} y te paso la guía` : "El enlace, en mi bio",
      palabra,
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
