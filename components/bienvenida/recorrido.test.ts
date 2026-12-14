import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { RECORRIDO } from "./recorrido";

/** Todo el código de pantallas (app/ y components/), sin los tests. */
function fuentes(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const r = join(dir, n);
    if (statSync(r).isDirectory()) return fuentes(r);
    return /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) ? [r] : [];
  });
}

const codigo = [...fuentes(join(process.cwd(), "app")), ...fuentes(join(process.cwd(), "components"))]
  .map((f) => readFileSync(f, "utf8"))
  .join("\n");

describe("el recorrido del tutorial", () => {
  it.each(RECORRIDO.map((p) => [p.ancla, p.ruta]))("el ancla «%s» (%s) existe en alguna pantalla", (ancla) => {
    // `data-tour="…"` en el elemento, o `tour="…"` en un componente que lo pone (las filas de Ajustes).
    // También condicional, como la semana en curso: `tour={actual ? "<ancla>" : undefined}`.
    expect(codigo).toMatch(new RegExp(`\\b(?:data-tour|tour)=(?:"|\\{[^}\\n]*")${ancla}"`));
  });

  it("cada ancla sale una sola vez en el recorrido y cada texto cabe en dos líneas de móvil", () => {
    const anclas = RECORRIDO.map((p) => p.ancla);
    expect(new Set(anclas).size).toBe(anclas.length);
    for (const p of RECORRIDO) expect(p.texto.length, p.ancla).toBeLessThanOrEqual(110);
  });

  it("es corto: cuatro pasos como mucho (QA 14-dic, hallazgo 1)", () => {
    expect(RECORRIDO.length).toBeLessThanOrEqual(4);
  });
});
