/**
 * Red de seguridad de reduced-motion: ningún `@keyframes` de la app puede
 * desplazar, escalar o girar con un valor suelto.
 *
 * `app/globals.css` pone a 0 las distancias (`--mov-*`) con
 * `prefers-reduced-motion: reduce`; un keyframe que escriba `translateY(12px)`
 * a mano se saltaría esa regla y seguiría moviéndose. CSS no puede detectarlo,
 * así que lo vigila este test sobre todas las hojas de `app/` y `components/`.
 * Permitido: nada (`none`), la identidad (`translateY(0)`, `scale(1)`) o un
 * valor que pase por `var(--mov-…)`.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function hojasCss(dir: string, acc: string[] = []): string[] {
  for (const nombre of readdirSync(dir)) {
    if (nombre === "node_modules" || nombre === ".next") continue;
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) hojasCss(ruta, acc);
    else if (nombre.endsWith(".css")) acc.push(ruta);
  }
  return acc;
}

/** Cuerpos de cada `@keyframes`, con comentarios fuera y llaves emparejadas. */
function keyframes(css: string): { nombre: string; cuerpo: string }[] {
  const limpio = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const res: { nombre: string; cuerpo: string }[] = [];
  const re = /@keyframes\s+([\w-]+)\s*\{/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(limpio))) {
    let prof = 1;
    let i = re.lastIndex;
    while (i < limpio.length && prof > 0) {
      if (limpio[i] === "{") prof++;
      else if (limpio[i] === "}") prof--;
      i++;
    }
    res.push({ nombre: m[1], cuerpo: limpio.slice(re.lastIndex, i - 1) });
  }
  return res;
}

const IDENTIDAD = /^(none|translate[XY]?\(0(px|%)?\)|scale\(1\))$/;

describe("keyframes y reduced-motion", () => {
  const hojas = ["app", "components"].flatMap((d) => hojasCss(d));

  it("encuentra hojas que revisar", () => {
    expect(hojas.length).toBeGreaterThan(5);
  });

  for (const hoja of hojas) {
    const css = readFileSync(hoja, "utf8");
    for (const { nombre, cuerpo } of keyframes(css)) {
      it(`${hoja} · ${nombre}: sus desplazamientos pasan por --mov-*`, () => {
        const sueltos: string[] = [];
        for (const d of cuerpo.matchAll(/(?:^|[;{\s])(transform|translate|scale|rotate)\s*:\s*([^;}]+)/g)) {
          const valor = d[2].trim();
          if (IDENTIDAD.test(valor) || valor.includes("var(--mov-")) continue;
          sueltos.push(`${d[1]}: ${valor}`);
        }
        expect(sueltos).toEqual([]);
      });
    }
  }
});
