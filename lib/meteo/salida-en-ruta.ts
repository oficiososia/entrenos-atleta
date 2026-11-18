/**
 * A QUÉ HORA Y EN QUÉ SENTIDO SALIR POR UNA RUTA («Mis rutas», 18-nov-2026):
 * con la ruta, el deporte, la velocidad en llano y la previsión de su rejilla
 * (`rejilla-de-la-ruta.ts`, UNA petición), todo lo que decide el atleta:
 *
 *   · `analizarSalida`: saliendo a una hora, el horario (`pasoPorLaRuta`, con
 *     el viento de la previsión), las filas de la tabla y su resumen
 *     (`tiempo-en-ruta.ts`) y lo que se compara: minutos con el viento de
 *     cara, con lluvia, de noche y sin previsión; la temperatura más baja y el
 *     WBGT más alto.
 *   · `barridoDeSalidas`: lo mismo saliendo a cada hora en punto de
 *     `SALIDA.primera` a `SALIDA.ultima`, y cuál es la MEJOR.
 *   · `compararSentidos`: la ruta en los dos sentidos a la misma hora.
 *   · `mejorDe`: la mejor de varias salidas (las rutas de la comparativa).
 *
 * LA REGLA, adaptada de la mejor hora de un sitio (`mejor-hora.ts`): ES NUESTRA,
 * NO DE LITERATURA, y sus escalones están en `SALIDA`. Se ordena por, en este
 * orden (lo primero que desempata, manda):
 *   1. con previsión en toda la ruta antes que sin ella en algún tramo;
 *   2. con luz toda la ruta antes que con algún tramo de noche (`deDia` de la
 *      franja; como «la mejor hora», que solo mira horas con luz);
 *   3. MENOS LLUVIA (minutos con lluvia, en escalones de `pasoLluviaMin`);
 *   4. MENOS VIENTO DE CARA (la parte del tiempo de cara, en escalones de
 *      `pasoCaraFraccion`);
 *   5. MENOS FRÍO (lo que le falta a la hora más fría para `umbralFrioC`, en
 *      escalones de `toleranciaFrioC`, los de `MEJOR_HORA`) y, en carrera,
 *      MENOS CALOR (el WBGT sobre el umbral del aviso de calor, en escalones
 *      de `toleranciaWbgtC`);
 *   6. MENOS TIEMPO (escalones de `pasoDuracionMin`: el viento ya lo alarga);
 *   7. la más TEMPRANA.
 *
 * PURO, con su test al lado. Vale en el cliente: la pantalla lo recalcula al
 * cambiar la hora, el sentido o la velocidad, sin volver al servidor.
 */
import type { PuntoDeRuta } from "@/lib/rutas/gpx";
import { pasoPorLaRuta, type DeporteDeRuta, type PasoPorLaRuta } from "@/lib/rutas/paso-por-la-ruta";

import { MEJOR_HORA } from "./mejor-hora";
import { franjasDeLosTramos, vientoDeLaPrevision, type PrevisionIndexada } from "./rejilla-de-la-ruta";
import { fechaYHoraEnMadrid, filasDeLaRuta, instanteDeMadrid, resumenDeLaRuta, type FilaDeRuta, type ResumenDeLaRuta } from "./tiempo-en-ruta";

export const SALIDA = {
  /** El barrido de horas de salida, de las 6 a las 21 en punto. */
  primera: 6,
  ultima: 21,
  /** Otro día que no es hoy, la ruta se abre saliendo a esta hora. */
  porDefecto: 9,
  /** Dos salidas cuya lluvia difiere menos que esto empatan en lluvia. */
  pasoLluviaMin: 10,
  /** Dos salidas cuya parte de cara difiere menos que esto (10 %) empatan en viento. */
  pasoCaraFraccion: 0.1,
  /** Dos salidas cuya duración difiere menos que esto empatan en tiempo. */
  pasoDuracionMin: 5,
} as const;

export type Sentido = "ida" | "vuelta";

/** Los puntos de la ruta en el sentido pedido (la vuelta, al revés). */
export function enSentido(puntos: readonly PuntoDeRuta[], sentido: Sentido): PuntoDeRuta[] {
  return sentido === "ida" ? [...puntos] : [...puntos].reverse();
}

export interface SalidaPorLaRuta {
  salidaMs: number;
  /** «13:45». */
  llegada: string;
  duracionS: number;
  paso: PasoPorLaRuta;
  filas: FilaDeRuta[];
  resumen: ResumenDeLaRuta;
  deCaraMin: number;
  lluviaMin: number;
  nocheMin: number;
  sinPrevisionMin: number;
  tempMinC: number | null;
  wbgtMaxC: number | null;
}

/** La ruta saliendo a `salidaMs`, con el viento de la previsión en el horario. `null` si no es una ruta. */
export function analizarSalida(
  puntos: readonly PuntoDeRuta[],
  deporte: DeporteDeRuta,
  kmh: number,
  salidaMs: number,
  prevision: PrevisionIndexada,
): SalidaPorLaRuta | null {
  const paso = pasoPorLaRuta(puntos, deporte, kmh, { viento: vientoDeLaPrevision(prevision, salidaMs) });
  if (!paso) return null;
  const franjas = franjasDeLosTramos(paso.tramos, salidaMs, prevision);
  const filas = filasDeLaRuta(paso.tramos, salidaMs, franjas);
  let deCaraMin = 0;
  let lluviaMin = 0;
  let nocheMin = 0;
  let sinPrevisionMin = 0;
  let tempMinC: number | null = null;
  let wbgtMaxC: number | null = null;
  paso.tramos.forEach((t, i) => {
    const min = (t.hastaS - t.desdeS) / 60;
    const f = franjas[i];
    const fila = filas[i];
    if (!f) {
      sinPrevisionMin += min;
      return;
    }
    if (fila.viento?.tipo === "de-cara") deCaraMin += min;
    if (fila.llueve) lluviaMin += min;
    if (f.deDia === false) nocheMin += min;
    tempMinC = tempMinC == null ? f.temperaturaC : Math.min(tempMinC, f.temperaturaC);
    if (f.wbgt) wbgtMaxC = wbgtMaxC == null ? f.wbgt.c : Math.max(wbgtMaxC, f.wbgt.c);
  });
  return {
    salidaMs,
    llegada: fechaYHoraEnMadrid(salidaMs + paso.duracionS * 1000).hora.replace(/^0(\d)/, "$1"),
    duracionS: paso.duracionS,
    paso,
    filas,
    resumen: resumenDeLaRuta(filas),
    deCaraMin: Math.round(deCaraMin),
    lluviaMin: Math.round(lluviaMin),
    nocheMin: Math.round(nocheMin),
    sinPrevisionMin: Math.round(sinPrevisionMin),
    tempMinC,
    wbgtMaxC,
  };
}

/** La clave de orden de una salida (menor = mejor), con la regla de la cabecera. */
export function claveDeSalida(s: SalidaPorLaRuta, deporte: DeporteDeRuta): number[] {
  const duracionMin = s.duracionS / 60;
  const frio = s.tempMinC == null ? 0 : Math.max(0, MEJOR_HORA.umbralFrioC - s.tempMinC);
  const calor = deporte === "carrera" && s.wbgtMaxC != null ? Math.max(0, s.wbgtMaxC - MEJOR_HORA.umbralCalorWbgtC) : 0;
  return [
    s.sinPrevisionMin > 0 ? 1 : 0,
    s.nocheMin > 0 ? 1 : 0,
    Math.floor(s.lluviaMin / SALIDA.pasoLluviaMin),
    Math.floor((duracionMin > 0 ? s.deCaraMin / duracionMin : 0) / SALIDA.pasoCaraFraccion),
    Math.ceil(frio / MEJOR_HORA.toleranciaFrioC) + Math.ceil(calor / MEJOR_HORA.toleranciaWbgtC),
    Math.floor(duracionMin / SALIDA.pasoDuracionMin),
    s.salidaMs,
  ];
}

function compararClaves(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

/** El índice de la mejor de varias salidas (`null` si no hay ninguna). */
export function mejorDe(salidas: ReadonlyArray<SalidaPorLaRuta | null>, deporte: DeporteDeRuta): number | null {
  let mejor: number | null = null;
  let clave: number[] | null = null;
  salidas.forEach((s, i) => {
    if (!s) return;
    const c = claveDeSalida(s, deporte);
    if (clave == null || compararClaves(c, clave) < 0) {
      mejor = i;
      clave = c;
    }
  });
  return mejor;
}

export type EstadoDeLaHora = "pasada" | "sin-prevision" | "noche" | "lluvia" | "seca";

export interface HoraDeSalida {
  /** 6..21. */
  hora: number;
  salidaMs: number;
  estado: EstadoDeLaHora;
  salida: SalidaPorLaRuta | null;
}

export interface BarridoDeSalidas {
  horas: HoraDeSalida[];
  /** La hora (6..21) de la mejor salida; `null` si ninguna se puede (todas pasadas o sin previsión). */
  mejor: number | null;
}

/**
 * Saliendo a cada hora en punto de `SALIDA.primera` a `SALIDA.ultima` del día
 * `fecha` (Madrid). Las que ya han pasado (`ahoraMs`) no cuentan; las que no
 * tienen previsión en algún tramo, tampoco para la mejor.
 */
export function barridoDeSalidas(
  puntos: readonly PuntoDeRuta[],
  deporte: DeporteDeRuta,
  kmh: number,
  fecha: string,
  prevision: PrevisionIndexada,
  ahoraMs: number,
): BarridoDeSalidas {
  const horas: HoraDeSalida[] = [];
  for (let h = SALIDA.primera; h <= SALIDA.ultima; h++) {
    const salidaMs = instanteDeMadrid(fecha, `${String(h).padStart(2, "0")}:00`);
    if (salidaMs == null) continue;
    if (salidaMs < ahoraMs) {
      horas.push({ hora: h, salidaMs, estado: "pasada", salida: null });
      continue;
    }
    const salida = analizarSalida(puntos, deporte, kmh, salidaMs, prevision);
    const estado: EstadoDeLaHora = !salida || salida.sinPrevisionMin > 0
      ? "sin-prevision"
      : salida.nocheMin > 0
        ? "noche"
        : salida.lluviaMin > 0
          ? "lluvia"
          : "seca";
    horas.push({ hora: h, salidaMs, estado, salida });
  }
  const candidatas = horas.map((h) => (h.estado === "pasada" || h.estado === "sin-prevision" ? null : h.salida));
  const i = mejorDe(candidatas, deporte);
  return { horas, mejor: i == null ? null : horas[i].hora };
}

export interface SentidosDeLaRuta {
  ida: SalidaPorLaRuta | null;
  vuelta: SalidaPorLaRuta | null;
  /** El mejor por la regla; `null` si empatan en todo (o falta alguno). */
  mejor: Sentido | null;
}

/** La ruta en los dos sentidos, saliendo a la misma hora. */
export function compararSentidos(
  puntos: readonly PuntoDeRuta[],
  deporte: DeporteDeRuta,
  kmh: number,
  salidaMs: number,
  prevision: PrevisionIndexada,
): SentidosDeLaRuta {
  const ida = analizarSalida(enSentido(puntos, "ida"), deporte, kmh, salidaMs, prevision);
  const vuelta = analizarSalida(enSentido(puntos, "vuelta"), deporte, kmh, salidaMs, prevision);
  if (!ida || !vuelta) return { ida, vuelta, mejor: null };
  const c = compararClaves(claveDeSalida(ida, deporte), claveDeSalida(vuelta, deporte));
  return { ida, vuelta, mejor: c < 0 ? "ida" : c > 0 ? "vuelta" : null };
}

/** «2 h 35 min» · «45 min». */
export function duracionTexto(s: number): string {
  const min = Math.round(s / 60);
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h === 0 ? `${m} min` : m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/**
 * La hora de salida con la que se abre una ruta: otro día, las `SALIDA.porDefecto`;
 * hoy, la próxima hora en punto (si ya pasó la de por defecto), sin bajar de
 * `SALIDA.primera` ni subir de `SALIDA.ultima`.
 */
export function salidaPorDefecto(fecha: string, hoy: string, ahoraMs: number): string {
  const porDefecto = `${String(SALIDA.porDefecto).padStart(2, "0")}:00`;
  if (fecha !== hoy) return porDefecto;
  const ahora = fechaYHoraEnMadrid(ahoraMs).hora;
  const siguiente = Math.min(SALIDA.ultima, Math.max(SALIDA.porDefecto, Number(ahora.slice(0, 2)) + 1));
  return `${String(siguiente).padStart(2, "0")}:00`;
}
