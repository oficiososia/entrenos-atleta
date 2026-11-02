/**
 * LO QUE SE DIBUJA de cada insignia: su silueta, su caja dentro de los
 * 120 × 120, su metal y el esmalte de su campo. Las claves, los nombres y el
 * periodo son del catálogo del grupo (`lib/grupo-social/insignias.ts`, ESPEJO
 * de entrenos-online): aquí solo se lee de él, no se copia.
 *
 * `detalleDeInsignia` es el ÚNICO sitio que traduce lo que guarda la base (el
 * `periodo`) a lo que necesita el dibujo (el `detalle`): la «primera
 * distancia» guarda «deporte-metros» («carrera-21097») y el dorsal pinta el
 * deporte y los kilómetros.
 *
 * Pura. La usan `insignia.tsx`, `escenas.tsx` y la sección Grupo
 * (`components/grupo-social/`).
 */

import {
  periodoDeDistancia,
  tituloDeInsignia,
  type ClaveInsignia,
  type DeporteDeHito,
} from "@/lib/grupo-social/insignias";

import type { Caja, Forma } from "./formas";
import type { Esmalte, Metal } from "./materiales";

/** Lo que lee el dibujo: la «primera distancia», `deporte` y `metros`. */
export type DetalleDeInsignia = Readonly<Record<string, number | string>>;

export interface FichaVisual {
  forma: Forma;
  caja: Caja;
  metal: Exclude<Metal, "mate">;
  campo: Esmalte;
}

export const FICHAS: Record<ClaveInsignia, FichaVisual> = {
  semana_cumplida: { forma: "pastilla", caja: { x: 6, y: 29, w: 108, h: 60 }, metal: "oro", campo: "noche" },
  mes_constante: { forma: "hoja", caja: { x: 22, y: 22, w: 76, h: 82 }, metal: "oro", campo: "papel" },
  vuelta: { forma: "arco", caja: { x: 20, y: 14, w: 80, h: 90 }, metal: "oro", campo: "papel" },
  agua_constante: { forma: "ola", caja: { x: 16, y: 18, w: 88, h: 86 }, metal: "plata", campo: "natacion" },
  meta_del_grupo: { forma: "escudo", caja: { x: 20, y: 16, w: 80, h: 90 }, metal: "oro", campo: "noche" },
  mes_record: { forma: "cumbre", caja: { x: 18, y: 12, w: 84, h: 92 }, metal: "oro", campo: "noche" },
  racha_4: { forma: "disco", caja: { x: 20, y: 16, w: 80, h: 80 }, metal: "cobre", campo: "noche" },
  racha_8: { forma: "disco", caja: { x: 20, y: 16, w: 80, h: 80 }, metal: "plata", campo: "noche" },
  racha_12: { forma: "disco", caja: { x: 23, y: 15, w: 74, h: 74 }, metal: "oro", campo: "noche" },
  racha_26: { forma: "disco", caja: { x: 25, y: 16, w: 70, h: 70 }, metal: "oro", campo: "noche" },
  primera_distancia: { forma: "dorsal", caja: { x: 12, y: 28, w: 96, h: 66 }, metal: "plata", campo: "papel" },
};

export interface Dorsal {
  deporte: DeporteDeHito | null;
  /** La cifra del dorsal: «2», «21,1», «160»; `null` si no llega distancia. */
  km: string | null;
}

const DEPORTES: readonly DeporteDeHito[] = ["natacion", "carrera", "ciclismo"];

const esDeporte = (x: unknown): x is DeporteDeHito => typeof x === "string" && (DEPORTES as readonly string[]).includes(x);

/** Metros → «21,1» (coma decimal, una cifra como mucho): la cifra impresa en el dorsal. */
export function kmDeMetros(metros: number): string {
  const k = Math.round(metros / 100) / 10;
  return Number.isInteger(k) ? String(k) : String(k).replace(".", ",");
}

/** El dorsal de una «primera distancia» a partir de su `detalle` ({ deporte, metros }). */
export function dorsalDe(detalle: DetalleDeInsignia | undefined): Dorsal {
  const m = Number(detalle?.metros);
  return {
    deporte: esDeporte(detalle?.deporte) ? detalle.deporte : null,
    km: Number.isFinite(m) && m > 0 ? kmDeMetros(m) : null,
  };
}

/**
 * El `periodo` que guarda la base → el `detalle` del dibujo. Solo la «primera
 * distancia» lleva algo que pintar: «carrera-21097» → { deporte: "carrera",
 * metros: 21097 }. Lo demás (y un periodo sin esa forma) no lleva detalle.
 */
export function detalleDeInsignia(clave: ClaveInsignia, periodo: string | null | undefined): DetalleDeInsignia | undefined {
  if (clave !== "primera_distancia" || !periodo) return undefined;
  const m = /^([a-z]+)-(\d+)$/.exec(periodo);
  if (!m || !esDeporte(m[1])) return undefined;
  const metros = Number(m[2]);
  return metros > 0 ? { deporte: m[1], metros } : undefined;
}

/** El nombre de la insignia, el del catálogo del grupo: «8 semanas seguidas», «Primeros 21,1 km corriendo». */
export function nombreDeInsignia(clave: ClaveInsignia, detalle?: DetalleDeInsignia): string {
  const { deporte } = dorsalDe(detalle);
  const metros = Number(detalle?.metros);
  const periodo = deporte && metros > 0 ? periodoDeDistancia(deporte, metros) : "";
  return tituloDeInsignia(clave, periodo);
}
