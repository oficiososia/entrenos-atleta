/**
 * Ningún botón, campo o chip con un radio fuera de la escala
 * (`docs/marca/GUIA-ESTILO-UI.md` §1). Barre `app/` y `components/`: los
 * controles JSX (`<button>`, `<Button>`, `<input>`, `<select>`, `<textarea>`,
 * `<Link>`, `<a>`) y las reglas de CSS Modules cuyo selector nombra un control.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { radiosFueraEnControlesCss, radiosFueraEnControlesJsx, valorDeRadioEnEscala } from "./radios.mjs";

const RAIZ = path.resolve(__dirname, "../..");

function* ficheros(dir: string): Generator<string> {
  for (const nombre of readdirSync(dir)) {
    const ruta = path.join(dir, nombre);
    if (statSync(ruta).isDirectory()) yield* ficheros(ruta);
    else yield ruta;
  }
}

describe("detectores", () => {
  it("ve un rounded fuera de escala aunque el className venga detrás de un onClick con flecha", () => {
    const tsx = `<button\n  onClick={() => hacer(1)}\n  className={cn("flex rounded-lg", a && "x")}\n>hola</button>`;
    expect(radiosFueraEnControlesJsx(tsx)).toEqual(["3: rounded-lg"]);
  });

  it("deja pasar los de la escala y los que no son controles", () => {
    const tsx = `<div className="rounded-md" /><button className="rounded-full rounded-[var(--radio-control)]" /><Input className="rounded-[var(--radio-interior)]" />`;
    expect(radiosFueraEnControlesJsx(tsx)).toEqual([]);
  });

  it("caza rounded-none, rounded-sm y rounded-[12px] en un chip", () => {
    const tsx = `<Link className="rounded-none" /><a className="rounded-t-sm" /><select className="rounded-[12px]" />`;
    expect(radiosFueraEnControlesJsx(tsx)).toHaveLength(3);
  });

  it("valores de border-radius: tokens, píldora, círculo y 0 sí; píxeles sueltos no", () => {
    for (const v of ["var(--radio-pildora)", "999px", "50%", "0", "var(--radio-interior)", "0 0 var(--radio-tarjeta) var(--radio-tarjeta)", "var(--radius-sheet) var(--radius-sheet) 0 0", "max(calc(var(--radio-capsula) - 4px), var(--radio-minimo))"]) {
      expect(valorDeRadioEnEscala(v), v).toBe(true);
    }
    for (const v of ["12px", "8px 8px 0 0", "0.5rem", "var(--radius-md)"]) {
      expect(valorDeRadioEnEscala(v), v).toBe(false);
    }
  });

  it("en CSS solo mira las reglas de controles", () => {
    const css = `.chipActivo { border-radius: 12px; }\n.barra { border-radius: 2px; }\n.boton:hover, .x { border-radius: var(--radio-control); }`;
    expect(radiosFueraEnControlesCss(css)).toEqual(["1: .chipActivo → 12px"]);
  });
});

describe("la app", () => {
  it("ningún control con un radio fuera de la escala", () => {
    const fuera: string[] = [];
    for (const base of ["app", "components"]) {
      for (const f of ficheros(path.join(RAIZ, base))) {
        if (f.includes(".test.")) continue;
        const rel = path.relative(RAIZ, f).replace(/\\/g, "/");
        if (f.endsWith(".tsx")) {
          for (const x of radiosFueraEnControlesJsx(readFileSync(f, "utf8"))) fuera.push(`${rel}:${x}`);
        } else if (f.endsWith(".module.css")) {
          for (const x of radiosFueraEnControlesCss(readFileSync(f, "utf8"))) fuera.push(`${rel}:${x}`);
        }
      }
    }
    expect(fuera).toEqual([]);
  });
});
