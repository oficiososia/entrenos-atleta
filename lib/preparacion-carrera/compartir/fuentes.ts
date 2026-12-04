/**
 * LA LETRA de las imágenes para compartir: Schibsted Grotesk, la de Nexo y la
 * de la guía, en TTF estático (Satori no lee woff2 ni fuentes variables; los
 * woff2 de `app/fonts/` son variables). 600, 700 y 900, de Google Fonts, licencia
 * SIL OFL 1.1 (`fuentes/OFL.txt`). Se leen del disco una vez por proceso.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export interface FuenteDeLaImagen {
  name: string;
  data: ArrayBuffer;
  weight: 600 | 700 | 900;
  style: "normal";
}

/** El nombre de la familia en el dibujo (`fontFamily`). */
export const FAMILIA = "Nexo";

let fuentes: Promise<FuenteDeLaImagen[]> | null = null;

async function leer(nombre: string): Promise<ArrayBuffer> {
  const b = await readFile(join(process.cwd(), "lib/preparacion-carrera/compartir/fuentes", nombre));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
}

export function fuentesDeLaImagen(): Promise<FuenteDeLaImagen[]> {
  fuentes ??= Promise.all([
    leer("schibsted-grotesk-600.ttf").then((data) => ({ name: FAMILIA, data, weight: 600 as const, style: "normal" as const })),
    leer("schibsted-grotesk-700.ttf").then((data) => ({ name: FAMILIA, data, weight: 700 as const, style: "normal" as const })),
    leer("schibsted-grotesk-900.ttf").then((data) => ({ name: FAMILIA, data, weight: 900 as const, style: "normal" as const })),
  ]).catch((e) => {
    fuentes = null;
    throw e;
  });
  return fuentes;
}
