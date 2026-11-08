import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CLAVES_INSIGNIA, catalogoDeInsignias, tituloDeInsignia } from "@/lib/grupo-social/insignias";

import { detalleDeInsignia, desnivelDe, dorsalDe, metalDeInsignia, nombreDeInsignia } from "./catalogo";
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
  { deporte: "ciclismo", metros: 150000 },
];

describe("<Insignia>", () => {
  for (const clave of CLAVES_INSIGNIA) {
    for (const tamano of TAMANOS) {
      it(`${clave} a ${tamano} px: ganada y bloqueada`, () => {
        const detalle = clave === "primera_distancia" ? DORSALES[1] : clave === "desnivel" ? { deporte: "ciclismo", metros: 1000 } : undefined;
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
    expect(nombreDeInsignia("primera_distancia", DORSALES[2])).toBe("Primeros 150 km en bici");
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

  it("natación 1 a 10 km: cada km imprime su cifra y el metal sube (cobre 1-3, plata 4-6, oro 7-10)", () => {
    const metales: string[] = [];
    for (let km = 1; km <= 10; km++) {
      const detalle = detalleDeInsignia("primera_distancia", `natacion-${km * 1000}`);
      expect(dorsalDe(detalle)).toEqual({ deporte: "natacion", km: String(km) });
      expect(nombreDeInsignia("primera_distancia", detalle)).toBe(`Primeros ${km} km nadando`);
      for (const tamano of TAMANOS) {
        const svg = pintar({ clave: "primera_distancia", detalle, tamano });
        expect(svg).not.toMatch(/NaN|undefined/);
        expect(svg).toContain(`aria-label="Primeros ${km} km nadando"`);
      }
      metales.push(metalDeInsignia("primera_distancia", detalle));
    }
    expect(metales).toEqual(["cobre", "cobre", "cobre", "plata", "plata", "plata", "oro", "oro", "oro", "oro"]);
    // Carrera y bici conservan su metal.
    expect(metalDeInsignia("primera_distancia", DORSALES[1])).toBe("plata");
    expect(metalDeInsignia("primera_distancia", DORSALES[2])).toBe("plata");
  });

  it("desnivel: el periodo («ciclismo-1000») llega al dibujo, al nombre y al metal", () => {
    const detalle = detalleDeInsignia("desnivel", "ciclismo-1000");
    expect(detalle).toEqual({ deporte: "ciclismo", metros: 1000 });
    expect(desnivelDe(detalle)).toEqual({ deporte: "ciclismo", metros: 1000, mes: false });
    expect(nombreDeInsignia("desnivel", detalle)).toBe("+1000 m de desnivel en bici");
    expect(nombreDeInsignia("desnivel")).toBe("Desnivel");
    expect(pintar({ clave: "desnivel", detalle, tamano: "120" })).toContain("+1000");
    expect(metalDeInsignia("desnivel", { deporte: "carrera", metros: 500 })).toBe("cobre");
    expect(metalDeInsignia("desnivel", { deporte: "carrera", metros: 1000 })).toBe("plata");
    expect(metalDeInsignia("desnivel", { deporte: "ciclismo", metros: 3000 })).toBe("oro");
    // En el agua no se sube, y el dorsal no se confunde con el desnivel.
    expect(detalleDeInsignia("desnivel", "natacion-1000")).toBeUndefined();
    expect(detalleDeInsignia("racha_8", "ciclismo-1000")).toBeUndefined();
  });

  it("los logros: cada periodo llega al dibujo, al nombre y al metal (cobre → plata → oro)", () => {
    const casos: [Parameters<typeof detalleDeInsignia>[0], string, string][] = [
      ["salida_larga", "ciclismo-7200", "2 horas en bici"],
      ["gran_fondo", "ciclismo", "Gran fondo"],
      ["brick", "20", "20 bricks"],
      ["triatleta", "5", "5 semanas de triatleta"],
      ["aniversario", "3", "3 años entrenando"],
      ["sesiones", "250", "250 sesiones hechas"],
      ["horario", "noche-50", "50 noches entrenando"],
      ["racha_dias", "14-2026-11-03", "14 días seguidos"],
      ["animador", "comentarios-25", "25 comentarios a tu grupo"],
      ["km_anio", "carrera-1000-2026", "1.000 km corriendo en 2026"],
      ["desnivel_mes", "ciclismo-5000-2026-11", "+5.000 m en un mes en bici"],
    ];
    for (const [clave, periodo] of casos) {
      const detalle = detalleDeInsignia(clave, periodo);
      expect(detalle, `${clave} ${periodo}`).toBeDefined();
      for (const tamano of TAMANOS) {
        const svg = pintar({ clave, detalle, tamano });
        expect(svg).not.toMatch(/NaN|undefined/);
        expect(svg).toContain(`aria-label="${nombreDeInsignia(clave, detalle)}"`);
      }
      expect(nombreDeInsignia(clave, detalle)).toBe(tituloDeInsignia(clave, periodo));
    }
    expect(metalDeInsignia("sesiones", detalleDeInsignia("sesiones", "50"))).toBe("cobre");
    expect(metalDeInsignia("sesiones", detalleDeInsignia("sesiones", "250"))).toBe("plata");
    expect(metalDeInsignia("sesiones", detalleDeInsignia("sesiones", "1000"))).toBe("oro");
    expect(detalleDeInsignia("sesiones", "rara")).toBeUndefined();
    expect(detalleDeInsignia("brick", null)).toBeUndefined();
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
