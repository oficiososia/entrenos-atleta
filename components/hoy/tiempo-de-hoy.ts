/**
 * EL TIEMPO DE «HOY» (dirección A · Sesión, mockup del 23-dic-2026): lo que
 * pinta el bloque del tiempo, el primero de la pantalla. PURO, con su test al
 * lado (`tiempo-de-hoy.test.ts`); lo llama `tiempo-de-hoy-servidor.tsx` con
 * las franjas de la MISMA petición de 7 días que ya usa el resto de la app
 * (`leerElTiempoCompleto`, media hora de caché): aquí no se sabe de Open-Meteo.
 *
 *  · Ahora: la temperatura, el cielo en palabras y, a la derecha, máxima y
 *    mínima, la lluvia que viene y el viento con su rumbo.
 *  · La tira de 8 horas con icono, temperatura y viento. Empieza en la hora de
 *    ahora; si la sesión de hoy no cabe entera, empieza dos horas antes que ella.
 *  · La sesión, como una banda sobre sus horas («Tu bici, 10:00»).
 *  · La puesta de sol (lo que la dirección A toma de la B), como una marca en
 *    la tira cuando cae dentro.
 *  · Una frase para vestirse, con reglas sencillas de temperatura, viento,
 *    lluvia y luz a la hora de la sesión. Sin IA.
 *
 * Los cortes (5, 10, 15 y 25 grados; 15 km/h de viento; 40 % de lluvia) son
 * nuestros, de sentido común de club, no de literatura.
 */
import type { LuzDelDia } from "@/lib/meteo/luz-del-dia";
import type { FranjaHoraria } from "@/lib/meteo/prevision-del-dia";
import { cardinalDe } from "@/lib/meteo/cardinal";
import { iconoDe, palabrasDelCodigo, type IconoDelTiempo } from "@/lib/meteo/tiempo-de-la-sesion";
import type { DisciplineCode } from "@/lib/workouts/stringify";

/** Cuántas horas tiene la tira. */
export const HORAS_DE_LA_TIRA = 8;
/** A partir de esta probabilidad, una hora «llueve». */
export const LLUVIA_RELEVANTE_PCT = 40;
/** Por debajo de esta probabilidad, ni se menciona. */
export const LLUVIA_MINIMA_PCT = 20;
/** A partir de aquí el viento entra en el consejo. */
export const VIENTO_EN_EL_CONSEJO_KMH = 15;

/** Una sesión de hoy que sale a la calle, con su hora. */
export interface SesionEnLaTira {
  /** «10:00:00» o «10:00». */
  hora: string;
  duracionS: number | null;
  /** La que pinta la banda (la primera, en un encadenado). */
  disciplina: DisciplineCode;
  /** Bici seguida de carrera: «Tu encadenado». */
  encadenado: boolean;
}

export interface HoraDeLaTira {
  /** Inicio UTC: clave estable. */
  clave: string;
  /** «9». */
  hora: string;
  icono: IconoDelTiempo | null;
  temperatura: number;
  vientoKmh: number;
  /** Hacia DÓNDE sopla, en grados (la flecha apunta ahí). */
  vientoHacia: number;
  /** «9:00, 6 grados, intervalos de nubes, viento de 18 km/h». */
  etiqueta: string;
}

export interface BandaDeLaSesion {
  /**
   * 0..1 desde el borde izquierdo de la tira, siempre en el borde de una hora:
   * la banda pinta columnas enteras, nunca corta un icono ni una cifra.
   */
  desde: number;
  /** 0..1 del ancho, en horas enteras. */
  ancho: number;
  /**
   * Cuánto de cada hora pintada ocupa la sesión (0..1], de izquierda a
   * derecha. Una hora a medias (14:00 a 15:30 → la de las 15 al 0,5) va con
   * un tinte más claro.
   */
  cubre: number[];
  disciplina: DisciplineCode;
  /** «Tu bici, 10:00». */
  texto: string;
}

export interface TiempoDeHoy {
  /** «Logroño» · «Donde estás». */
  lugar: string;
  temperatura: number;
  /** «Intervalos de nubes»; `null` sin código. */
  cielo: string | null;
  icono: IconoDelTiempo | null;
  maxima: number;
  minima: number;
  /** «30 % a las 17:00» · «Sin lluvia». */
  lluvia: string;
  /** «Noroeste, 18 km/h». */
  viento: string;
  /** Hacia dónde sopla ahora, en grados. */
  vientoHacia: number;
  horas: HoraDeLaTira[];
  banda: BandaDeLaSesion | null;
  /** La puesta de sol sobre la tira, si cae dentro. */
  puesta: { posicion: number; hora: string } | null;
  /** La frase de abajo, en trozos: los `fuerte` van en negrita. */
  consejo: TrozoDeConsejo[];
}

export interface TrozoDeConsejo {
  texto: string;
  fuerte?: boolean;
}

const NOMBRE_DE_DEPORTE: Record<DisciplineCode, string> = {
  ciclismo: "bici",
  carrera: "carrera",
  natacion: "natación",
};

/** «10:00:00» → 10,0; «7:30» → 7,5. `null` si no se entiende. */
export function horaDecimal(hora: string | null | undefined): number | null {
  if (!hora) return null;
  const m = /^(\d{1,2}):(\d{2})/.exec(hora);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h + min / 60;
}

/** 10,25 → «10:15». */
export function textoDeHora(decimal: number): string {
  const total = Math.round(decimal * 60);
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return `${h}:${String(m).padStart(2, "0")}`;
}

/** «7:58» de un instante UTC, en hora de Madrid. */
function horaDeMadrid(instanteUtc: string): number | null {
  const t = Date.parse(instanteUtc);
  if (Number.isNaN(t)) return null;
  const partes = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Madrid",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(t));
  const h = Number(partes.find((p) => p.type === "hour")?.value);
  const m = Number(partes.find((p) => p.type === "minute")?.value);
  return Number.isFinite(h) && Number.isFinite(m) ? h + m / 60 : null;
}

/**
 * Dónde empieza la tira: en la hora de ahora, salvo que la sesión no quepa
 * entera; entonces dos horas antes que ella. Nunca tan tarde que no quepan
 * las 8 horas en el día.
 */
export function inicioDeLaTira(horaAhora: number, sesion: { inicio: number; fin: number } | null): number {
  const ultimoInicio = 24 - HORAS_DE_LA_TIRA;
  let inicio = Math.floor(horaAhora);
  if (sesion && sesion.fin > horaAhora && Math.ceil(sesion.fin) > inicio + HORAS_DE_LA_TIRA) {
    inicio = Math.max(inicio, Math.floor(sesion.inicio) - 2);
  }
  return Math.max(0, Math.min(ultimoInicio, inicio));
}

/** La ropa según la temperatura y el deporte. Cortes de club. */
export function ropaPara(temperatura: number, disciplina: DisciplineCode | null): string {
  const bici = disciplina === "ciclismo";
  if (temperatura < 5) return bici ? "guantes largos, braga de cuello y chaqueta" : "guantes, braga de cuello y manga larga";
  if (temperatura < 10) return bici ? "manguitos y chaleco cortavientos" : "manga larga y guantes finos";
  if (temperatura < 15) return bici ? "manguitos" : "manga larga fina";
  if (temperatura < 25) return "manga corta";
  return "manga corta, gorra y agua de sobra";
}

/**
 * ¿Moja esta franja? Por su probabilidad o porque el propio cielo es de
 * llovizna, lluvia o tormenta: Open-Meteo puede dar «llovizna débil» con un
 * 10 % de probabilidad, y decir «sin lluvia» bajo un icono de lluvia engaña.
 */
export function franjaQueMoja(f: Pick<FranjaHoraria, "probLluviaPct" | "codigoTiempo">): boolean {
  const c = f.codigoTiempo;
  const deLluvia = c != null && ((c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95);
  return deLluvia || (f.probLluviaPct ?? 0) >= LLUVIA_RELEVANTE_PCT;
}

function redondo(n: number): number {
  return Math.round(n);
}

/**
 * El consejo de la frase de abajo. Con sesión: la temperatura y el viento a
 * su hora, la ropa, y la lluvia o la luz si cuentan. Sin sesión: cuándo llueve.
 */
export function consejoDelDia(opciones: {
  franjas: readonly FranjaHoraria[];
  horaAhora: number;
  sesion: { inicio: number; fin: number; disciplina: DisciplineCode } | null;
  puesta: number | null;
}): TrozoDeConsejo[] {
  const { franjas, horaAhora, sesion, puesta } = opciones;
  const porHora = (h: number) => franjas.find((f) => f.horaLocal === Math.floor(h)) ?? null;
  const proximaLluvia = (desde: number) =>
    franjas.find((f) => f.horaLocal >= Math.floor(desde) && franjaQueMoja(f)) ?? null;

  if (sesion && sesion.fin > horaAhora) {
    const f = porHora(Math.max(sesion.inicio, horaAhora)) ?? porHora(horaAhora);
    if (!f) return [];
    const t = redondo(f.temperaturaC);
    const v = redondo(f.vientoKmh);
    const trozos: TrozoDeConsejo[] = [{ texto: "Sales con " }];
    trozos.push({
      texto: v >= VIENTO_EN_EL_CONSEJO_KMH ? `${t}° y viento de ${v} km/h` : `${t}°`,
      fuerte: true,
    });
    trozos.push({ texto: `: ${ropaPara(t, sesion.disciplina)}.` });

    const durante = franjas.filter(
      (x) => x.horaLocal >= Math.floor(sesion.inicio) && x.horaLocal < Math.ceil(sesion.fin),
    );
    if (durante.some(franjaQueMoja)) {
      trozos.push({ texto: " Puede llover mientras entrenas: " }, { texto: "chubasquero", fuerte: true }, { texto: "." });
    } else {
      const luego = proximaLluvia(Math.ceil(sesion.fin));
      if (luego) trozos.push({ texto: ` No llueve hasta las ${luego.horaLocal}:00.` });
    }
    if (puesta != null && sesion.fin > puesta - 0.5) {
      trozos.push({ texto: " Se pone el sol a las " }, { texto: textoDeHora(puesta), fuerte: true }, { texto: ": luces." });
    }
    return trozos;
  }

  const lluvia = proximaLluvia(horaAhora);
  if (lluvia) {
    if (lluvia.horaLocal <= Math.floor(horaAhora)) return [{ texto: "Llueve ahora. Si sales, " }, { texto: "chubasquero", fuerte: true }, { texto: "." }];
    return [{ texto: "Buen rato para moverse: " }, { texto: `no llueve hasta las ${lluvia.horaLocal}:00`, fuerte: true }, { texto: "." }];
  }
  return [{ texto: "Hoy no se espera lluvia." }];
}

/** La vista del bloque del tiempo. `null` si el día no trae franjas. */
export function tiempoDeHoy(opciones: {
  franjas: readonly FranjaHoraria[];
  luz: LuzDelDia | null;
  ahora: Date;
  lugar: string;
  sesiones: readonly SesionEnLaTira[];
}): TiempoDeHoy | null {
  const { franjas, luz, ahora, lugar } = opciones;
  if (franjas.length === 0) return null;
  const horaAhora = horaDeMadrid(ahora.toISOString()) ?? franjas[0].horaLocal;
  const actual = franjas.find((f) => f.horaLocal === Math.floor(horaAhora)) ?? franjas[0];

  // La sesión que manda en la tira: la primera que aún no ha acabado.
  const sesiones = opciones.sesiones
    .map((s) => {
      const inicio = horaDecimal(s.hora);
      if (inicio == null) return null;
      const fin = inicio + Math.max(0.5, (s.duracionS ?? 3600) / 3600);
      return { ...s, inicio, fin };
    })
    .filter((s): s is NonNullable<typeof s> => s !== null)
    .sort((a, b) => a.inicio - b.inicio);
  const sesion = sesiones.find((s) => s.fin > horaAhora) ?? null;

  const inicio = inicioDeLaTira(horaAhora, sesion);
  const horas: HoraDeLaTira[] = [];
  for (let h = inicio; h < inicio + HORAS_DE_LA_TIRA; h++) {
    const f = franjas.find((x) => x.horaLocal === h);
    if (!f) continue;
    const icono = iconoDe(f.codigoTiempo, f.deDia);
    const t = redondo(f.temperaturaC);
    const v = redondo(f.vientoKmh);
    horas.push({
      clave: f.inicioUtc,
      hora: String(h),
      icono,
      temperatura: t,
      vientoKmh: v,
      vientoHacia: (f.vientoDirGrados + 180) % 360,
      etiqueta: [`${h}:00`, `${t} grados`, palabrasDelCodigo(f.codigoTiempo)?.toLowerCase(), `viento de ${v} km/h`]
        .filter(Boolean)
        .join(", "),
    });
  }

  let banda: BandaDeLaSesion | null = null;
  if (sesion && horas.length > 0) {
    const desde = Math.max(sesion.inicio, inicio);
    const hasta = Math.min(sesion.fin, inicio + horas.length);
    if (hasta > desde) {
      const que = sesion.encadenado ? "encadenado" : NOMBRE_DE_DEPORTE[sesion.disciplina];
      // Columnas enteras: de la hora en que empieza a la hora en que acaba.
      const primera = Math.floor(desde);
      const ultima = Math.ceil(hasta);
      const cubre: number[] = [];
      for (let h = primera; h < ultima; h++) {
        cubre.push(Math.round((Math.min(h + 1, hasta) - Math.max(h, desde)) * 100) / 100);
      }
      banda = {
        desde: (primera - inicio) / horas.length,
        ancho: (ultima - primera) / horas.length,
        cubre,
        disciplina: sesion.disciplina,
        texto: `Tu ${que}, ${textoDeHora(sesion.inicio)}`,
      };
    }
  }

  const horaPuesta = luz ? horaDeMadrid(luz.atardecerUtc) : null;
  const puesta =
    horaPuesta != null && horaPuesta > inicio && horaPuesta < inicio + horas.length
      ? { posicion: (horaPuesta - inicio) / horas.length, hora: textoDeHora(horaPuesta) }
      : null;

  const temperaturas = franjas.map((f) => f.temperaturaC);
  const restantes = franjas.filter((f) => f.horaLocal >= Math.floor(horaAhora));
  const masProbable = restantes.reduce<FranjaHoraria | null>(
    (mejor, f) => ((f.probLluviaPct ?? 0) > (mejor?.probLluviaPct ?? 0) ? f : mejor),
    null,
  );
  const lluvia = franjaQueMoja(actual)
    ? "Lloviendo ahora"
    : masProbable && (masProbable.probLluviaPct ?? 0) >= LLUVIA_MINIMA_PCT
      ? `${masProbable.probLluviaPct} % a las ${masProbable.horaLocal}:00`
      : "Sin lluvia";
  const rumbo = cardinalDe(actual.vientoDirGrados);

  return {
    lugar,
    temperatura: redondo(actual.temperaturaC),
    cielo: palabrasDelCodigo(actual.codigoTiempo),
    icono: iconoDe(actual.codigoTiempo, actual.deDia),
    maxima: redondo(Math.max(...temperaturas)),
    minima: redondo(Math.min(...temperaturas)),
    lluvia,
    viento: `${rumbo.charAt(0).toUpperCase()}${rumbo.slice(1)}, ${redondo(actual.vientoKmh)} km/h`,
    vientoHacia: (actual.vientoDirGrados + 180) % 360,
    horas,
    banda,
    puesta,
    consejo: consejoDelDia({
      franjas,
      horaAhora,
      sesion: sesion ? { inicio: sesion.inicio, fin: sesion.fin, disciplina: sesion.disciplina } : null,
      puesta: horaPuesta,
    }),
  };
}
