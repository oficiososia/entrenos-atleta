/**
 * LO QUE SE DIBUJA de cada insignia: su silueta, su caja dentro de los
 * 120 × 120, su metal y el esmalte de su campo. Y el nombre que lee el lector
 * de pantalla cuando quien la pinta no pasa otro.
 *
 * Las CLAVES son las del catálogo del grupo (`lib/grupo-social/insignias.ts`,
 * hoy en la rama `claude/grupo-social`). TODO(grupo-social): al fusionarla,
 * `ClaveDeInsignia` pasa a ser su `ClaveInsignia`, `nombreDeInsignia` llama a
 * su `tituloDeInsignia` y se retiran de aquí `CLAVES_DE_INSIGNIA` y la tabla
 * `NOMBRES` (un concepto, un sitio).
 *
 * Pura. La usan `insignia.tsx` y `escenas.tsx`.
 */

import type { Caja, Forma } from "./formas";
import type { Esmalte, Metal } from "./materiales";

export const CLAVES_DE_INSIGNIA = [
  "semana_cumplida",
  "racha_4",
  "racha_8",
  "racha_12",
  "racha_26",
  "mes_constante",
  "vuelta",
  "agua_constante",
  "meta_del_grupo",
  "primera_distancia",
  "mes_record",
] as const;

export type ClaveDeInsignia = (typeof CLAVES_DE_INSIGNIA)[number];

export type DeporteDeDorsal = "natacion" | "carrera" | "ciclismo";

/** Lo que trae el catálogo del grupo en `detalle` (solo se lee lo que el dibujo necesita). */
export type DetalleDeInsignia = Readonly<Record<string, number | string>>;

export interface FichaVisual {
  forma: Forma;
  caja: Caja;
  metal: Exclude<Metal, "mate">;
  campo: Esmalte;
}

export const FICHAS: Record<ClaveDeInsignia, FichaVisual> = {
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
  deporte: DeporteDeDorsal | null;
  /** La cifra del dorsal: «2», «21,1», «160»; `null` si no llega distancia. */
  km: string | null;
}

const DEPORTES: readonly DeporteDeDorsal[] = ["natacion", "carrera", "ciclismo"];

/** Metros → «21,1» (coma decimal, una cifra como mucho). */
export function kmDeMetros(metros: number): string {
  const k = Math.round(metros / 100) / 10;
  return Number.isInteger(k) ? String(k) : String(k).replace(".", ",");
}

/** El dorsal de una «primera distancia» a partir de su `detalle` ({ deporte, metros }). */
export function dorsalDe(detalle: DetalleDeInsignia | undefined): Dorsal {
  const d = detalle?.deporte;
  const m = Number(detalle?.metros);
  return {
    deporte: typeof d === "string" && (DEPORTES as readonly string[]).includes(d) ? (d as DeporteDeDorsal) : null,
    km: Number.isFinite(m) && m > 0 ? kmDeMetros(m) : null,
  };
}

const NOMBRES: Record<ClaveDeInsignia, string> = {
  semana_cumplida: "Semana cumplida",
  racha_4: "4 semanas seguidas",
  racha_8: "8 semanas seguidas",
  racha_12: "12 semanas seguidas",
  racha_26: "26 semanas seguidas",
  mes_constante: "Mes constante",
  vuelta: "La vuelta",
  agua_constante: "Agua constante",
  meta_del_grupo: "Meta del grupo",
  primera_distancia: "Primera distancia",
  mes_record: "Mes récord",
};

const DEPORTE_EN_FRASE: Record<DeporteDeDorsal, string> = {
  natacion: "nadando",
  carrera: "corriendo",
  ciclismo: "en bici",
};

/** El nombre de la insignia: «8 semanas seguidas», «Primeros 21,1 km corriendo». */
export function nombreDeInsignia(clave: ClaveDeInsignia, detalle?: DetalleDeInsignia): string {
  if (clave === "primera_distancia") {
    const { deporte, km } = dorsalDe(detalle);
    if (deporte && km) return `Primeros ${km} km ${DEPORTE_EN_FRASE[deporte]}`;
  }
  return NOMBRES[clave];
}
