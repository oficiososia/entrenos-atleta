import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";

import { describe, expect, it } from "vitest";

import { RELOJ_APAGADO } from "@/lib/intervals-icu/reloj-automatico";

import { RECORRIDO, recorridoSegun } from "./recorrido";

/** Todo el código de pantallas (app/ y components/), sin los tests. */
function fuentes(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const r = join(dir, n);
    if (statSync(r).isDirectory()) return fuentes(r);
    return /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) ? [r] : [];
  });
}

const archivos = [...fuentes(join(process.cwd(), "app")), ...fuentes(join(process.cwd(), "components"))].map((f) => ({
  ruta: f,
  texto: readFileSync(f, "utf8"),
}));
const codigo = archivos.map((a) => a.texto).join("\n");

/**
 * `data-tour="…"` en el elemento, o `tour="…"` en un componente que lo pone (las filas de Ajustes).
 * También condicional, como la semana en curso: `tour={actual ? "<ancla>" : undefined}`.
 */
const conAncla = (ancla: string) => new RegExp(`\\b(?:data-tour|tour)=(?:"|\\{[^}\\n]*")${ancla}"`);

/** Fuera comentarios: que un botón salga en uno no significa que siga en la pantalla. */
const sinComentarios = (texto: string) => texto.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");

/** El código de la pantalla de un ancla: los archivos de las carpetas donde está puesta. */
function pantallaDe(ancla: string): string {
  const carpetas = new Set(archivos.filter((a) => conAncla(ancla).test(a.texto)).map((a) => dirname(a.ruta)));
  return archivos.filter((a) => carpetas.has(dirname(a.ruta))).map((a) => sinComentarios(a.texto)).join("\n");
}

/** Los botones que cita un texto: lo que va entre «». */
const citados = (texto: string) => [...texto.matchAll(/«([^»]+)»/g)].map((m) => m[1]);

describe("el recorrido del tutorial", () => {
  it.each(RECORRIDO.map((p) => [p.ancla, p.ruta]))("el ancla «%s» (%s) existe en alguna pantalla", (ancla) => {
    expect(codigo).toMatch(conAncla(ancla));
  });

  it("cada botón que cita un paso sigue escrito en su pantalla, con el reloj automático y a mano", () => {
    const citas = [...RECORRIDO, ...recorridoSegun(RELOJ_APAGADO)].flatMap((p) => citados(p.texto).map((boton) => ({ boton, ancla: p.ancla })));
    expect(citas.length).toBeGreaterThan(0);
    for (const { boton, ancla } of citas) {
      expect(pantallaDe(ancla).includes(boton), `«${boton}» en la pantalla de ${ancla}`).toBe(true);
    }
  });

  it("cada ancla sale una sola vez en el recorrido y cada texto cabe en dos líneas de móvil", () => {
    const anclas = RECORRIDO.map((p) => p.ancla);
    expect(new Set(anclas).size).toBe(anclas.length);
    for (const p of RECORRIDO) expect(p.texto.length, p.ancla).toBeLessThanOrEqual(110);
  });
});
