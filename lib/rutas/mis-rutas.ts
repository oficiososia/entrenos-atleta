/**
 * «MIS RUTAS» — el modelo de una ruta guardada del atleta (tabla
 * `athlete_routes`, migración `entrenos-online` 20261118100000): sus topes, de
 * la fila de la base a lo que usa la app (`rutaDeFila`, que decodifica la
 * forma con `forma-de-la-ruta.ts`) y la VELOCIDAD EN LLANO con la que se abre
 * su horario (`velocidadHabitual`: la de sus últimas salidas al aire libre, o
 * una por defecto; siempre se puede cambiar en pantalla).
 *
 * Lo usan la lectura (`rutas-queries.ts`), las actions
 * (`app/(app)/rutas/actions.ts`) y las pantallas de `/rutas`
 * (`components/rutas/`).
 *
 * PURO, con su test al lado.
 */
import { decodificarRuta } from "./forma-de-la-ruta";
import type { PuntoDeRuta } from "./gpx";
import type { DeporteDeRuta } from "./paso-por-la-ruta";
import type { PuebloDePaso } from "./pueblos";

/** Como mucho estas rutas guardadas por atleta (lo hace cumplir la base). */
export const MAX_RUTAS = 50;
/** El nombre, de 1 a 80 letras (lo hace cumplir la base). */
export const NOMBRE_MAX = 80;
/** El GPX más grande que se lee en el navegador. */
export const GPX_MAX_BYTES = 5 * 1024 * 1024;
/** De 2 a 4 rutas en la comparativa. */
export const MIN_COMPARADAS = 2;
export const MAX_COMPARADAS = 4;

/** `trazada`: tocando puntos en el mapa (`/rutas/trazar`, 20-dic-2026; necesita la migración 20261220100000). */
export type OrigenDeRuta = "gpx" | "pueblos" | "trazada";

export const DEPORTES_DE_RUTA: readonly DeporteDeRuta[] = ["bici", "carrera"];
export const NOMBRE_DEL_DEPORTE: Record<DeporteDeRuta, string> = { bici: "Bici", carrera: "Carrera" };

/** Lo que pinta la lista: sin los puntos. */
export interface RutaResumen {
  id: string;
  nombre: string;
  deporte: DeporteDeRuta;
  origen: OrigenDeRuta;
  largoM: number;
  subidaM: number;
  enLineaRecta: boolean;
}

/** Una ruta con su forma, lista para el horario. */
export interface RutaGuardada extends RutaResumen {
  puntos: PuntoDeRuta[];
  pueblos: PuebloDePaso[] | null;
}

/** La fila de `athlete_routes` tal como llega de PostgREST (con o sin la forma). */
export interface FilaDeRuta {
  id: string;
  nombre: string;
  deporte: string;
  origen: string;
  largo_m: number;
  subida_m: number;
  en_linea_recta: boolean;
  puntos?: string | null;
  alturas?: number[] | null;
  pueblos?: unknown;
}

const esDeporte = (x: string): x is DeporteDeRuta => x === "bici" || x === "carrera";
const esOrigen = (x: string): x is OrigenDeRuta => x === "gpx" || x === "pueblos" || x === "trazada";

export function resumenDeFila(f: FilaDeRuta): RutaResumen | null {
  if (!esDeporte(f.deporte) || !esOrigen(f.origen)) return null;
  return {
    id: f.id,
    nombre: f.nombre,
    deporte: f.deporte,
    origen: f.origen,
    largoM: f.largo_m,
    subidaM: f.subida_m,
    enLineaRecta: f.en_linea_recta,
  };
}

function pueblosDe(x: unknown): PuebloDePaso[] | null {
  if (!Array.isArray(x)) return null;
  const pueblos = x.filter(
    (p): p is PuebloDePaso =>
      typeof p === "object" &&
      p !== null &&
      typeof (p as PuebloDePaso).nombre === "string" &&
      Number.isFinite((p as PuebloDePaso).lat) &&
      Number.isFinite((p as PuebloDePaso).lon),
  );
  return pueblos.length > 0 ? pueblos : null;
}

/** La fila completa → la ruta; `null` si no se entiende (o su forma no tiene ni dos puntos). */
export function rutaDeFila(f: FilaDeRuta): RutaGuardada | null {
  const resumen = resumenDeFila(f);
  if (!resumen || !f.puntos) return null;
  const puntos = decodificarRuta(f.puntos, f.alturas ?? null);
  if (puntos.length < 2) return null;
  return { ...resumen, puntos, pueblos: pueblosDe(f.pueblos) };
}

/** «42,3 km». */
export function kmDe(m: number): string {
  return `${(m / 1000).toLocaleString("es-ES", { maximumFractionDigits: m < 10_000 ? 1 : 0 })} km`;
}

// ─────────────────────────────────────────────── La velocidad en llano

/** Sin salidas que mirar. NO VERIFICADO: una media de grupeta y un rodaje cómodo. */
export const VELOCIDAD_POR_DEFECTO_KMH: Record<DeporteDeRuta, number> = { bici: 26, carrera: 11 };

/** Lo que se puede escribir en pantalla (y lo que se acepta de sus salidas). */
export const VELOCIDAD_LIMITES_KMH: Record<DeporteDeRuta, readonly [number, number]> = {
  bici: [10, 50],
  carrera: [5, 22],
};

/**
 * Qué salidas cuentan: las de carretera al aire libre y de una distancia de
 * entreno. Ni MTB, ni trail, ni e-bike, ni rodillo, ni cinta: su velocidad no
 * es la de una ruta por carretera. Valores nuestros.
 */
export const SALIDAS_QUE_CUENTAN = {
  tipos: { bici: ["Ride", "GravelRide"], carrera: ["Run"] } as Record<DeporteDeRuta, readonly string[]>,
  distanciaMinM: { bici: 20_000, carrera: 5_000 } as Record<DeporteDeRuta, number>,
  /** Se mira la mediana de como mucho estas, las más recientes. */
  cuantas: 10,
  /** Y como mucho de estos días atrás. */
  dias: 90,
};

export interface SalidaHecha {
  tipo: string | null;
  distanciaM: number | null;
  enMovimientoS: number | null;
  rodillo: boolean | null;
}

export interface VelocidadHabitual {
  kmh: number;
  /** Cuántas salidas la dan; 0 = la de por defecto. */
  salidas: number;
}

/**
 * La mediana de la velocidad media de sus últimas salidas que cuentan (en el
 * orden en que llegan: de la más reciente a la más antigua), redondeada a
 * medio km/h y dentro de los límites; sin ninguna, la de por defecto.
 *
 * Es su MEDIA, con sus cuestas y sus paradas: algo menos que su velocidad en
 * llano. Mejor quedarse corto que prometer una hora de llegada que no llega.
 */
export function velocidadHabitual(salidas: readonly SalidaHecha[], deporte: DeporteDeRuta): VelocidadHabitual {
  const [min, max] = VELOCIDAD_LIMITES_KMH[deporte];
  const v = salidas
    .filter(
      (s) =>
        s.tipo != null &&
        SALIDAS_QUE_CUENTAN.tipos[deporte].includes(s.tipo) &&
        s.rodillo !== true &&
        (s.distanciaM ?? 0) >= SALIDAS_QUE_CUENTAN.distanciaMinM[deporte] &&
        (s.enMovimientoS ?? 0) > 0,
    )
    .slice(0, SALIDAS_QUE_CUENTAN.cuantas)
    .map((s) => (s.distanciaM! / s.enMovimientoS!) * 3.6)
    .filter((kmh) => kmh >= min && kmh <= max)
    .sort((a, b) => a - b);
  if (v.length === 0) return { kmh: VELOCIDAD_POR_DEFECTO_KMH[deporte], salidas: 0 };
  const mitad = Math.floor(v.length / 2);
  const mediana = v.length % 2 ? v[mitad] : (v[mitad - 1] + v[mitad]) / 2;
  return { kmh: Math.round(mediana * 2) / 2, salidas: v.length };
}
