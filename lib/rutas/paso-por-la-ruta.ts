/**
 * POR DÓNDE VAS Y A QUÉ HORA: de los puntos de una ruta (un GPX, la traza de
 * una actividad, un bucle de «Dónde entrenar») y la velocidad en llano que pone
 * el atleta, el tiempo que tarda en cada metro —más lento al subir, más rápido
 * al bajar— y los TRAMOS de la ruta, uno por cada ~media hora de recorrido
 * (decisión del 2-nov-2026: la previsión es horaria, más tramos repetirían la
 * misma hora). Lo usa «El tiempo en tu ruta» (`lib/meteo/tiempo-en-ruta.ts`
 * pone la previsión de cada tramo).
 *
 * Cómo se hace:
 *   1. la ruta se remuestrea cada `pasoM` metros (interpolando la posición y la
 *      altitud) y la altitud se suaviza con la media móvil de
 *      `lib/actividades/altitud.ts` (el GPS tiembla y cada temblor sería una
 *      pendiente);
 *   2. la velocidad de cada paso sale de su pendiente: en BICI, a POTENCIA
 *      constante (la que sostiene la velocidad en llano con el modelo de
 *      Martin et al. 1998: aire + rodadura + gravedad); a PIE, a gasto
 *      metabólico constante con el coste por pendiente de Minetti et al. 2002
 *      (J Appl Physiol 93:1039-1046);
 *   3. el tiempo total se parte en tramos iguales de al menos `tramoMinS`
 *      (como mucho `maxTramos`: una ruta larga alarga los tramos), y de cada
 *      uno se guarda su punto medio en el tiempo (donde se pide la previsión),
 *      sus km, su desnivel y su rumbo medio (para el viento de cara o de
 *      espalda).
 *
 * EL VIENTO (18-nov-2026, «Mis rutas»). Si se pasa la previsión
 * (`opciones.viento`: el viento que hace en un punto a un segundo dado de la
 * salida), cada paso va también más lento de cara y más rápido a favor:
 *   · en BICI, con el mismo modelo de potencia: el aire que frena es el
 *     relativo (`|v_aire| · (v + w_frontal)`, la misma corrección que
 *     `puntuarRumboPorViento` de `viento.ts`, así que el costado también
 *     cuesta);
 *   · a PIE, poco: `vientoCaraA20` más lento con 20 km/h de cara (crece con
 *     el cuadrado) y a favor solo una fracción de eso. La literatura de
 *     carrera no está zanjada (Pugh 1971, Davies 1980 y Yamashita 2024 se
 *     separan un factor 3, ver `viento.ts`): se toma el extremo bajo,
 *     Yamashita. NO VERIFICADO.
 * Sin previsión, sin viento: el horario de siempre.
 *
 * Los parámetros físicos son VARIABLES (`PARAMETROS_PASO_POR_DEFECTO`), no
 * verdades: el atleta no pone su peso ni su posición; lo que importa es que la
 * subida tarde más que el llano en una proporción razonable.
 *
 * Lo llaman «Mis rutas» (`lib/meteo/salida-en-ruta.ts`: el horario de cada
 * sentido y de cada hora de salida) y el guardado de una ruta (su largo y su
 * desnivel, `lib/rutas/forma-de-la-ruta.ts`).
 *
 * PURO, con su test al lado.
 */
import { desnivel, suavizar } from "@/lib/actividades/altitud";
import { distanciaM } from "@/lib/actividades/traza";
import { rumboHacia } from "@/lib/geo";

import type { PuntoDeRuta } from "./gpx";

export type DeporteDeRuta = "bici" | "carrera";

export interface ParametrosPaso {
  /** Cada cuántos metros se remuestrea la ruta. */
  pasoM: number;
  /** Ancho (m) de la media móvil de la altitud. */
  suavizadoM: number;
  /** Pendiente máxima que se cree (el GPS da picos de 40 % en un puente). */
  pendienteMax: number;
  /** El tramo más corto (s): media hora. */
  tramoMinS: number;
  /** Como mucho, estos tramos (es lo que se pide a Open-Meteo en UNA llamada). */
  maxTramos: number;
  bici: {
    /** Ciclista + bici (kg). NO VERIFICADO: un adulto medio con bici de carretera. */
    masaKg: number;
    /** Área frontal por coeficiente (m²), en manetas. Martin 1998 mide 0,26-0,30 en acoples; 0,32 es arriba. */
    cdA: number;
    /** Coeficiente de rodadura, asfalto y cubierta de carretera. */
    crr: number;
    /** Densidad del aire (kg/m³) a nivel del mar y 15-20 °C. */
    rho: number;
    /** Tope en bajada (km/h): nadie baja un puerto sin frenar. NO VERIFICADO. */
    maxKmh: number;
  };
  carrera: {
    /** Cuánto más rápido como mucho en bajada (×). Minetti daría ×2 a −20 %: nadie lo corre. NO VERIFICADO. */
    maxFactor: number;
    /**
     * Cuánto más lento (fracción) con 20 km/h de viento DE CARA; crece con el
     * cuadrado del viento. 0,05 = los +12 s/km a 4:00/km de Yamashita et al.
     * 2024 (J Appl Physiol 137:554-568), el extremo bajo de la literatura.
     * NO VERIFICADO.
     */
    vientoCaraA20: number;
    /** El viento a favor ayuda esta fracción de lo que el de cara frena (Pugh 1971: bastante menos). NO VERIFICADO. */
    vientoFavorFraccion: number;
  };
}

export const PARAMETROS_PASO_POR_DEFECTO: ParametrosPaso = {
  pasoM: 25,
  suavizadoM: 150,
  pendienteMax: 0.25,
  tramoMinS: 30 * 60,
  maxTramos: 24,
  bici: { masaKg: 80, cdA: 0.32, crr: 0.005, rho: 1.2, maxKmh: 55 },
  carrera: { maxFactor: 1.15, vientoCaraA20: 0.05, vientoFavorFraccion: 0.5 },
};

/** El viento en un punto: de dónde VIENE (0 = norte, como Open-Meteo) y cuánto. */
export interface VientoEnUnPunto {
  kmh: number;
  dirGrados: number;
}

/** El viento que hace en `lat`,`lon` a los `segundos` de salir; `null` = sin dato (se va como sin viento). */
export type VientoEnElCamino = (lat: number, lon: number, segundos: number) => VientoEnUnPunto | null;

export interface OpcionesPaso {
  parametros?: ParametrosPaso;
  viento?: VientoEnElCamino;
}

/** El viento respecto a la marcha (m/s): `frontal` > 0 de cara, < 0 a favor; `lateral`, solo su tamaño. */
export interface VientoRelativo {
  frontal: number;
  lateral: number;
}

/** El viento `w` respecto a un rumbo de marcha (grados). */
export function vientoRelativo(rumbo: number, w: VientoEnUnPunto): VientoRelativo {
  const d = ((rumbo - w.dirGrados) * Math.PI) / 180;
  const ms = w.kmh / 3.6;
  return { frontal: ms * Math.cos(d), lateral: Math.abs(ms * Math.sin(d)) };
}

export interface TramoDeRuta {
  /** Del km… al km… (m desde la salida). */
  desdeM: number;
  hastaM: number;
  /** Segundos desde la salida en que entras y sales del tramo. */
  desdeS: number;
  hastaS: number;
  /** Donde estás a mitad del tramo (en tiempo): ahí se pide la previsión. */
  medio: { lat: number; lon: number };
  /** Segundos desde la salida en el punto medio. */
  medioS: number;
  /** Rumbo medio (0 = norte); `null` si el tramo va y vuelve (no hay UN rumbo). */
  rumbo: number | null;
  subidaM: number;
  bajadaM: number;
}

export interface PasoPorLaRuta {
  largoM: number;
  duracionS: number;
  subidaM: number;
  bajadaM: number;
  /** La ruta traía altitud (si no, se calcula como llana). */
  conAltura: boolean;
  tramos: TramoDeRuta[];
}

const G = 9.81;

const SIN_VIENTO: VientoRelativo = { frontal: 0, lateral: 0 };

/**
 * Potencia (W) para ir a `v` (m/s) con pendiente `s` en bici, con el viento
 * `w`: el aire frena con el viento RELATIVO, `|v_aire| · (v + w_frontal)`
 * (Martin et al. 1998; la misma corrección que `viento.ts`).
 */
function potencia(v: number, s: number, b: ParametrosPaso["bici"], w: VientoRelativo = SIN_VIENTO): number {
  const contra = v + w.frontal;
  return 0.5 * b.rho * b.cdA * Math.hypot(contra, w.lateral) * contra * v + b.masaKg * G * (b.crr + s) * v;
}

/** La velocidad (m/s) en bici con pendiente `s` (y viento `w`) a la potencia que da `v0` en llano y sin viento. */
export function velocidadEnBici(
  v0: number,
  s: number,
  b: ParametrosPaso["bici"] = PARAMETROS_PASO_POR_DEFECTO.bici,
  w: VientoRelativo = SIN_VIENTO,
): number {
  const objetivo = potencia(v0, 0, b);
  const tope = b.maxKmh / 3.6;
  // La potencia crece con v en el tramo que importa: bisección entre casi
  // parado y el tope.
  let lo = 0.3;
  let hi = tope;
  if (potencia(hi, s, b, w) <= objetivo) return tope;
  if (potencia(lo, s, b, w) >= objetivo) return lo;
  for (let k = 0; k < 40; k++) {
    const mid = (lo + hi) / 2;
    if (potencia(mid, s, b, w) < objetivo) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Coste de correr (J/kg/m) con pendiente `i` (−0,45..0,45), Minetti et al. 2002. */
function costeMinetti(i: number): number {
  const x = Math.max(-0.45, Math.min(0.45, i));
  return 155.4 * x ** 5 - 30.4 * x ** 4 - 43.3 * x ** 3 + 46.3 * x ** 2 + 19.5 * x + 3.6;
}

/** La velocidad (m/s) a pie con pendiente `s` (y viento `w`) al mismo gasto que `v0` en llano y sin viento. */
export function velocidadCorriendo(
  v0: number,
  s: number,
  c: ParametrosPaso["carrera"] = PARAMETROS_PASO_POR_DEFECTO.carrera,
  w: VientoRelativo = SIN_VIENTO,
): number {
  const porPendiente = v0 * Math.min(c.maxFactor, costeMinetti(0) / costeMinetti(s));
  // De cara frena con el cuadrado del viento; a favor ayuda una fracción.
  const r = (w.frontal * 3.6) / 20;
  const frena = (w.frontal >= 0 ? 1 : -c.vientoFavorFraccion) * c.vientoCaraA20 * r * r;
  return porPendiente / Math.max(0.85, Math.min(1.5, 1 + frena));
}

interface Muestra {
  m: number;
  lat: number;
  lon: number;
  ele: number;
}

/** La ruta cada `paso` metros, con la altitud rellena (interpolada) donde falte. */
function remuestrear(puntos: readonly PuntoDeRuta[], paso: number): { muestras: Muestra[]; conAltura: boolean } | null {
  const limpios: PuntoDeRuta[] = [];
  for (const p of puntos) {
    const ultimo = limpios.at(-1);
    if (ultimo && ultimo.lat === p.lat && ultimo.lon === p.lon) continue;
    limpios.push(p);
  }
  if (limpios.length < 2) return null;
  const acumulada = [0];
  for (let i = 1; i < limpios.length; i++) {
    acumulada.push(acumulada[i - 1] + distanciaM([limpios[i - 1].lat, limpios[i - 1].lon], [limpios[i].lat, limpios[i].lon]));
  }
  const largo = acumulada.at(-1)!;
  if (largo < paso * 4) return null;

  // Con menos de la mitad de los puntos con altitud, no se fía: llana.
  const conEle = limpios.filter((p) => p.ele != null).length;
  const conAltura = conEle >= limpios.length / 2;
  const eles: number[] = limpios.map((p) => p.ele ?? Number.NaN);
  if (conAltura) {
    // Rellena los huecos con la más cercana conocida (hacia atrás y adelante).
    let previa = eles.find((e) => Number.isFinite(e))!;
    for (let i = 0; i < eles.length; i++) {
      if (Number.isFinite(eles[i])) previa = eles[i];
      else eles[i] = previa;
    }
  }

  const muestras: Muestra[] = [];
  let j = 0;
  const n = Math.ceil(largo / paso);
  for (let k = 0; k <= n; k++) {
    const m = Math.min(largo, k * paso);
    while (j < acumulada.length - 2 && acumulada[j + 1] < m) j++;
    const tramo = acumulada[j + 1] - acumulada[j];
    const f = tramo > 0 ? (m - acumulada[j]) / tramo : 0;
    const a = limpios[j];
    const b = limpios[j + 1];
    muestras.push({
      m,
      lat: a.lat + (b.lat - a.lat) * f,
      lon: a.lon + (b.lon - a.lon) * f,
      ele: conAltura ? eles[j] + (eles[j + 1] - eles[j]) * f : 0,
    });
  }
  return { muestras, conAltura };
}

/** El índice `k` tal que `valores[k] <= x < valores[k+1]` (por bisección; `valores` crece). */
function indiceDe(valores: readonly number[], x: number): number {
  let lo = 0;
  let hi = valores.length - 1;
  if (x >= valores[hi]) return hi - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (valores[mid] <= x) lo = mid;
    else hi = mid;
  }
  return lo;
}

/**
 * La ruta con su horario y sus tramos. `null` si no hay ruta (menos de 100 m)
 * o la velocidad no vale.
 */
export function pasoPorLaRuta(
  puntos: readonly PuntoDeRuta[],
  deporte: DeporteDeRuta,
  velocidadLlanoKmh: number,
  opciones: OpcionesPaso = {},
): PasoPorLaRuta | null {
  const p = opciones.parametros ?? PARAMETROS_PASO_POR_DEFECTO;
  const viento = opciones.viento;
  if (!Number.isFinite(velocidadLlanoKmh) || velocidadLlanoKmh <= 0) return null;
  const r = remuestrear(puntos, p.pasoM);
  if (!r) return null;
  const { muestras, conAltura } = r;
  const eles = conAltura ? suavizar(muestras.map((x) => x.ele), Math.max(1, Math.round(p.suavizadoM / p.pasoM))) : muestras.map(() => 0);

  // El reloj en cada muestra.
  const v0 = velocidadLlanoKmh / 3.6;
  const t = [0];
  for (let k = 1; k < muestras.length; k++) {
    const largo = muestras[k].m - muestras[k - 1].m;
    const s = largo > 0 ? Math.max(-p.pendienteMax, Math.min(p.pendienteMax, (eles[k] - eles[k - 1]) / largo)) : 0;
    const a = muestras[k - 1];
    const w = viento?.(a.lat, a.lon, t[k - 1]);
    const rel = w && largo > 0 ? vientoRelativo(rumboHacia(a, muestras[k]), w) : SIN_VIENTO;
    const v = deporte === "bici" ? velocidadEnBici(v0, s, p.bici, rel) : velocidadCorriendo(v0, s, p.carrera, rel);
    t.push(t[k - 1] + largo / v);
  }
  const duracionS = t.at(-1)!;
  const metros = muestras.map((x) => x.m);

  // Interpola la muestra a los `s` segundos.
  const en = (s: number) => {
    const k = indiceDe(t, s);
    const dt = t[k + 1] - t[k];
    const f = dt > 0 ? Math.max(0, Math.min(1, (s - t[k]) / dt)) : 0;
    const a = muestras[k];
    const b = muestras[k + 1];
    return { k, m: a.m + (b.m - a.m) * f, lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f };
  };

  const n = Math.max(1, Math.min(p.maxTramos, Math.round(duracionS / p.tramoMinS)));
  const duracionTramo = duracionS / n;
  const tramos: TramoDeRuta[] = [];
  for (let i = 0; i < n; i++) {
    const desdeS = i * duracionTramo;
    const hastaS = i === n - 1 ? duracionS : (i + 1) * duracionTramo;
    const desde = en(desdeS);
    const hasta = i === n - 1 ? { k: muestras.length - 1, m: muestras.at(-1)!.m } : en(hastaS);
    const medio = en((desdeS + hastaS) / 2);

    // Rumbo medio: la suma de los pasos del tramo como vectores (cada uno, su
    // largo). Si se anulan (ida y vuelta), no hay rumbo.
    let x = 0;
    let y = 0;
    let largo = 0;
    const kDesde = indiceDe(metros, desde.m);
    const kHasta = Math.max(kDesde + 1, hasta.k);
    for (let k = kDesde; k < kHasta && k < muestras.length - 1; k++) {
      const d = muestras[k + 1].m - muestras[k].m;
      const rumbo = (rumboHacia(muestras[k], muestras[k + 1]) * Math.PI) / 180;
      x += Math.sin(rumbo) * d;
      y += Math.cos(rumbo) * d;
      largo += d;
    }
    const neto = Math.hypot(x, y);
    const rumbo = largo > 0 && neto / largo >= 0.35 ? ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360 : null;

    const { subida, bajada } = conAltura ? desnivel(eles.slice(kDesde, kHasta + 1)) : { subida: 0, bajada: 0 };
    tramos.push({
      desdeM: desde.m,
      hastaM: hasta.m,
      desdeS,
      hastaS,
      medio: { lat: medio.lat, lon: medio.lon },
      medioS: (desdeS + hastaS) / 2,
      rumbo,
      subidaM: Math.round(subida),
      bajadaM: Math.round(bajada),
    });
  }

  const total = conAltura ? desnivel(eles) : { subida: 0, bajada: 0 };
  return {
    largoM: muestras.at(-1)!.m,
    duracionS,
    subidaM: Math.round(total.subida),
    bajadaM: Math.round(total.bajada),
    conAltura,
    tramos,
  };
}
