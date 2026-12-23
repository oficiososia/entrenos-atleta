import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { MARCAS, MARCA_DE_ESTE_REPO, MARCA_POR_DEFECTO, cssDeMarca, marcaDelEntorno, variablesDeEstilo, variablesDeMarca } from "./index";
import { LOGOS } from "./logos";

const raiz = join(__dirname, "..");
const globals = readFileSync(join(raiz, "app", "globals.css"), "utf8");

describe("kits de marca", () => {
  it("los valores de serie de globals.css son los de Nexo", () => {
    const nexo = variablesDeMarca(MARCAS[MARCA_POR_DEFECTO]);
    for (const [variable, valor] of Object.entries(nexo)) {
      if (!variable.startsWith("--marca-")) continue;
      expect(globals, variable).toMatch(new RegExp(`${variable}:\\s*${valor};`, "i"));
    }
  });

  it("globals.css usa todas las primitivas (ninguna sobra)", () => {
    for (const variable of Object.keys(variablesDeMarca(MARCAS[MARCA_POR_DEFECTO]))) {
      expect(globals, variable).toContain(`var(${variable})`);
    }
  });

  it.each(Object.values(MARCAS))("$id: id = clave, logo registrado e iconos en public/", (kit) => {
    expect(MARCAS[kit.id]).toBe(kit);
    expect(LOGOS[kit.id], `falta su logo en marcas/logos.tsx`).toBeDefined();
    for (const url of Object.values(kit.iconos)) {
      expect(existsSync(join(raiz, "public", url)) || url === "/favicon.ico", url).toBe(true);
    }
    expect(cssDeMarca(kit)).toMatch(new RegExp(`^:root\\[data-marca="${kit.id}"\\]\\{`));
  });

  it("sin NEXT_PUBLIC_MARCA, Nexo; con un id desconocido, error", () => {
    expect(marcaDelEntorno(undefined).id).toBe("nexo");
    expect(marcaDelEntorno("  ").id).toBe("nexo");
    expect(marcaDelEntorno("tritones-rioja").id).toBe("tritones-rioja");
    expect(() => marcaDelEntorno("no-existe")).toThrow(/no es una marca registrada/);
  });

  it("Nexo trae los colores de la forma (PMC), en claro y oscuro", () => {
    const nexo = cssDeMarca(MARCAS.nexo);
    for (const v of [
      "--pmc-ctl:light-dark(#2f62c4, #5a8ff0)",
      "--pmc-atl:light-dark(#d9480f, #f2672a)",
      "--pmc-tsb-pos:light-dark(#147a3a, #4ade80)",
      "--pmc-tsb-neg:light-dark(#ad5008, #fbbf24)",
      "--pmc-contexto:",
    ]) {
      expect(nexo).toContain(v);
      // Y de serie en globals.css, para las marcas que no los traen.
      expect(globals).toContain(`${v.split(":")[0]}:`);
    }
    expect(cssDeMarca(MARCAS["tritones-rioja"])).not.toContain("--pmc-");
  });

  it("este repo sale con Nexo", () => {
    expect(MARCA_DE_ESTE_REPO).toBe("nexo");
    expect(MARCA_POR_DEFECTO).toBe("nexo");
  });

  it("Nexo trae el estilo iPhone; cada estilo solo pisa tokens que existen en globals.css", () => {
    const nexo = cssDeMarca(MARCAS[MARCA_POR_DEFECTO]);
    expect(nexo).toContain("--color-bg:light-dark(#f2f2f7, #000000)");
    expect(nexo).toContain("--color-brand-solid:light-dark(#121a26, #f2efe8)");
    expect(nexo).not.toMatch(/13a397|0b6b64|0f2e2c|Barlow/i);
    // Los radios de iOS: tarjeta 12, botón 10, chip 8, hoja 14; la píldora no se toca.
    for (const r of ["--radius-tarjeta:12px", "--radio-boton:10px", "--radio-chip:8px", "--radio-control:10px", "--radius-sheet:14px"]) {
      expect(nexo).toContain(r);
    }
    expect(nexo).not.toContain("--radio-pildora");
    // El segmentado de iOS en Nexo; Tritones no trae el suyo y sigue con el de serie.
    for (const v of ["--radio-segmentado:9px", "--radio-segmentado-pulgar:7px", "--segmentado-pulgar:light-dark(#ffffff, #636366)"]) {
      expect(nexo).toContain(v);
    }
    expect(cssDeMarca(MARCAS["tritones-rioja"])).not.toContain("--segmentado-");
    // El botón principal: en Nexo a 600 y sin halo; Tritones conserva el de serie (800 y latón).
    expect(nexo).toContain("--boton-oro-peso:600");
    expect(nexo).toContain("--boton-oro-halo:none");
    expect(cssDeMarca(MARCAS["tritones-rioja"])).not.toContain("--boton-oro-");
    for (const kit of Object.values(MARCAS)) {
      for (const variable of Object.keys(variablesDeEstilo(kit))) {
        expect(globals, `${kit.id}: ${variable}`).toMatch(new RegExp(`${variable}:`));
      }
    }
    expect(cssDeMarca(MARCAS["tritones-rioja"])).toContain("--color-bg:light-dark(#f2f2f7, #000000)");
  });
});
