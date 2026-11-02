import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { cieloDe, type MomentoDelDia } from "@/lib/meteo/cielo";
import type { IconoDelTiempo } from "@/lib/meteo/tiempo-de-la-sesion";

/**
 * LAS RAYAS DE LLUVIA del cielo de «El tiempo» (`cielo.module.css`): solo con
 * lluvia o tormenta, de día y de noche; nunca con un cielo despejado, con
 * nubes o con niebla. Se comprueba en las dos mitades: el icono → el estado
 * (`cieloDe`) y el estado → la capa que pinta las rayas (`.fondo::before`).
 */

const CSS = fs.readFileSync(path.join(__dirname, "cielo.module.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Los selectores de todas las reglas que pintan la capa de las rayas. */
function selectoresDeLasRayas(): string[] {
  const reglas = [...CSS.matchAll(/([^{}]+)\{/g)].map((m) => m[1]!.trim());
  return reglas.filter((s) => s.includes(".fondo::before"));
}

/** Los estados que encienden las rayas, según los selectores. */
function estadosConRayas(): Set<string> {
  const estados = new Set<string>();
  for (const s of selectoresDeLasRayas()) {
    for (const m of s.matchAll(/data-estado="([^"]+)"/g)) estados.add(m[1]!);
  }
  return estados;
}

const MOMENTOS: MomentoDelDia[] = ["amanecer", "dia", "atardecer", "noche"];

function hayRayas(icono: IconoDelTiempo, momento: MomentoDelDia): boolean {
  return estadosConRayas().has(cieloDe(icono, momento).estado);
}

describe("las rayas de lluvia del cielo", () => {
  it("la capa de las rayas existe y siempre va atada a un estado, nunca al momento", () => {
    const selectores = selectoresDeLasRayas();
    expect(selectores.length).toBeGreaterThan(0);
    for (const s of selectores) {
      expect(s).toMatch(/data-estado=/);
      expect(s).not.toMatch(/data-momento=/);
    }
  });

  it("solo lluvia y tormenta encienden las rayas", () => {
    expect([...estadosConRayas()].sort()).toEqual(["lluvia", "tormenta"]);
  });

  for (const momento of MOMENTOS) {
    it(`${momento}: despejado, nubes, cubierto y niebla, sin rayas`, () => {
      for (const icono of ["sol", "luna", "sol-nubes", "luna-nubes", "nubes", "niebla"] as const) {
        expect(hayRayas(icono, momento), `${icono} de ${momento}`).toBe(false);
      }
    });

    it(`${momento}: llovizna, lluvia y tormenta, con rayas`, () => {
      for (const icono of ["llovizna", "lluvia", "tormenta"] as const) {
        expect(hayRayas(icono, momento), `${icono} de ${momento}`).toBe(true);
      }
    });
  }
});
