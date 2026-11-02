import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CLAVES_INSIGNIA, catalogoDeInsignias, tituloDeInsignia } from "@/lib/grupo-social/insignias";

import { detalleDeInsignia, dorsalDe, nombreDeInsignia } from "./catalogo";
import { Insignia, type InsigniaProps, type TamanoDeInsignia } from "./insignia";

/**
 * Las insignias se pintan todas, en los tres tamaños, ganadas y bloqueadas,
 * sin romper; con su nombre accesible y sin ids repetidos entre dos piezas.
 */

const pintar = (props: InsigniaProps) => renderToStaticMarkup(createElement(Insignia, props));

const TAMANOS: TamanoDeInsignia[] = ["36", "120", "200"];
const DORSALES = [
  { deporte: "natacion", metros: 2000 },
  { deporte: "carrera", metros: 21100 },
  { deporte: "ciclismo", metros: 160000 },
];

describe("<Insignia>", () => {
  for (const clave of CLAVES_INSIGNIA) {
    for (const tamano of TAMANOS) {
      it(`${clave} a ${tamano} px: ganada y bloqueada`, () => {
        const detalle = clave === "primera_distancia" ? DORSALES[1] : undefined;
        const ganada = pintar({ clave, detalle, tamano });
        expect(ganada).toMatch(/^<svg[^>]+role="img"/);
        expect(ganada).toContain(`width="${tamano}"`);
        expect(ganada).toContain(`aria-label="${nombreDeInsignia(clave, detalle)}"`);
        expect(ganada).not.toMatch(/NaN|undefined/);

        const bloqueada = pintar({ clave, detalle, tamano, estado: "bloqueada", progreso: 0.62 });
        expect(bloqueada).toContain("bloqueada, 62 %");
        expect(bloqueada).not.toMatch(/NaN|undefined/);
      });
    }
  }

  it("el dorsal lleva su cifra y su deporte en el nombre", () => {
    for (const detalle of DORSALES) {
      const svg = pintar({ clave: "primera_distancia", detalle, tamano: "120" });
      expect(svg).toContain(dorsalDe(detalle).km!);
    }
    expect(nombreDeInsignia("primera_distancia", DORSALES[0])).toBe("Primeros 2 km nadando");
    expect(nombreDeInsignia("primera_distancia", DORSALES[1])).toBe("Primeros 21,1 km corriendo");
    expect(nombreDeInsignia("primera_distancia", DORSALES[2])).toBe("Primeros 160 km en bici");
    expect(nombreDeInsignia("primera_distancia")).toBe("Primera distancia");
  });

  it("el periodo de la base («deporte-metros») llega al dorsal y al nombre", () => {
    expect(detalleDeInsignia("primera_distancia", "carrera-21097")).toEqual({ deporte: "carrera", metros: 21097 });
    expect(detalleDeInsignia("primera_distancia", "natacion-2000")).toEqual({ deporte: "natacion", metros: 2000 });
    const detalle = detalleDeInsignia("primera_distancia", "carrera-21097");
    expect(dorsalDe(detalle)).toEqual({ deporte: "carrera", km: "21,1" });
    expect(nombreDeInsignia("primera_distancia", detalle)).toBe(tituloDeInsignia("primera_distancia", "carrera-21097"));
    expect(pintar({ clave: "primera_distancia", detalle, tamano: "36" })).toContain('aria-label="Primeros 21,1 km corriendo"');
    // Lo que no tiene esa forma, o no es una distancia, no lleva detalle.
    expect(detalleDeInsignia("primera_distancia", "remo-5000")).toBeUndefined();
    expect(detalleDeInsignia("primera_distancia", "carrera")).toBeUndefined();
    expect(detalleDeInsignia("primera_distancia", null)).toBeUndefined();
    expect(detalleDeInsignia("racha_8", "2026-W45")).toBeUndefined();
  });

  it("los nombres son los del catálogo del grupo (un concepto, un sitio)", () => {
    const catalogo = catalogoDeInsignias();
    for (const clave of CLAVES_INSIGNIA) expect(nombreDeInsignia(clave)).toBe(catalogo[clave].nombre);
  });

  it("las veces se cuentan en el nombre y en la pastilla (no a 36 px)", () => {
    expect(pintar({ clave: "semana_cumplida", veces: 3, tamano: "120" })).toContain("×3");
    const chica = pintar({ clave: "semana_cumplida", veces: 3, tamano: "36" });
    expect(chica).toContain("Semana cumplida, 3 veces");
    expect(chica).not.toContain("×3");
  });

  it("el desbloqueo añade el destello y las chispas", () => {
    const svg = pintar({ clave: "racha_26", tamano: "200", desbloqueo: true });
    expect(svg.match(/<path[^>]+class="[^"]*chispa/g)?.length).toBe(3);
  });

  it("dos insignias en la misma pantalla no comparten ids", () => {
    const html = renderToStaticMarkup(
      createElement("div", null, createElement(Insignia, { clave: "racha_8" }), createElement(Insignia, { clave: "racha_8" })),
    );
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
