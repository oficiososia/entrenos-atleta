import { describe, expect, it } from "vitest";

import { comparativa } from "./comparativa";
import type { FranjaHoraria } from "./prevision-del-dia";

/** Un día de Madrid en invierno (UTC+1), 24 franjas desde las 23:00 UTC del día anterior. */
function franja(h: number, extra: Partial<FranjaHoraria> = {}, base = Date.UTC(2026, 10, 2, 23)): FranjaHoraria {
  return {
    inicioUtc: new Date(base + h * 3_600_000).toISOString(),
    horaLocal: h,
    temperaturaC: 12,
    vientoKmh: 8,
    vientoDirGrados: 270,
    rachaKmh: 14,
    probLluviaPct: 0,
    lluviaMm: 0,
    codigoTiempo: 1,
    deDia: h >= 8 && h < 18,
    ...extra,
  };
}
const dia = (f: (h: number) => Partial<FranjaHoraria> = () => ({})) => Array.from({ length: 24 }, (_, h) => franja(h, f(h)));

describe("comparativa", () => {
  it("una fila por sitio y una columna por hora útil (6-21), alineadas", () => {
    const c = comparativa(
      [
        { nombre: "Alcobendas", franjas: dia() },
        { nombre: "Navacerrada", franjas: dia() },
      ],
      null,
    );
    expect(c.columnas).toHaveLength(16);
    expect(c.columnas[0].hora).toBe("06");
    expect(c.filas.map((f) => f.celdas.length)).toEqual([16, 16]);
  });

  it("la lluvia SOLO cuando llueve, y dónde y cuándo se ve", () => {
    const c = comparativa(
      [
        { nombre: "Alcobendas", franjas: dia() },
        { nombre: "Navacerrada", franjas: dia((h) => (h >= 14 && h < 17 ? { probLluviaPct: 70, lluviaMm: 1.2, codigoTiempo: 61 } : {})) },
      ],
      null,
    );
    const i14 = c.columnas.findIndex((x) => x.hora === "14");
    expect(c.filas[0].celdas[i14]).toMatchObject({ lluviaPct: null, lluviaMm: null, seca: true, llueve: false, temperatura: "12°" });
    expect(c.filas[1].celdas[i14]).toMatchObject({ lluviaPct: "70 %", lluviaMm: "1,2 mm", seca: false, llueve: true, icono: "lluvia" });
    expect(c.filas[1].celdas[i14]!.etiqueta).toBe("Navacerrada, 14:00: 12 grados, lluvia 70 %, 1,2 mm");
    expect(c.filas[1].resumen).toBe("Seco de 6 a 14 y de 17 a 22");
    expect(c.filas[0].corto).toEqual({ tipo: "seco", texto: "Seco" });
    expect(c.filas[1].corto).toEqual({ tipo: "llueve", texto: "Llueve 14–17" });
  });

  it("el viento solo cuando es relevante, con flecha hacia donde va", () => {
    const c = comparativa([{ nombre: "Puerto", franjas: dia((h) => (h === 12 ? { vientoKmh: 24, rachaKmh: 41, vientoDirGrados: 315 } : {})) }], null);
    const i12 = c.columnas.findIndex((x) => x.hora === "12");
    expect(c.filas[0].celdas[i12]!.viento).toEqual({ kmh: 24, rachaKmh: 41, flechaGrados: 135 });
    expect(c.filas[0].celdas[i12]!.etiqueta).toBe("Puerto, 12:00: 12 grados, seco, viento del noroeste 24 km/h, rachas de 41");
    expect(c.filas[0].celdas[i12 + 1]!.viento).toBeNull();
  });

  it("a un sitio que le falta una hora: celda vacía, no la de otro", () => {
    const c = comparativa(
      [
        { nombre: "A", franjas: dia() },
        { nombre: "B", franjas: dia().filter((f) => f.horaLocal !== 10) },
      ],
      null,
    );
    const i10 = c.columnas.findIndex((x) => x.hora === "10");
    expect(c.filas[0].celdas[i10]).not.toBeNull();
    expect(c.filas[1].celdas[i10]).toBeNull();
  });

  it("hoy: solo lo que queda", () => {
    const c = comparativa([{ nombre: "A", franjas: dia() }], "2026-11-03T15:20:00.000Z");
    expect(c.columnas[0].hora).toBe("16");
  });

  it("cambio de hora (25-oct, 25 franjas): columnas por instante, sin mezclar las dos «02»", () => {
    const horas = [0, 1, 2, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];
    const base = Date.UTC(2026, 9, 24, 22);
    const largo = horas.map((h, i) => ({ ...franja(h, {}, base), inicioUtc: new Date(base + i * 3_600_000).toISOString(), horaLocal: h }));
    const c = comparativa(
      [
        { nombre: "A", franjas: largo },
        { nombre: "B", franjas: largo.map((f) => (f.horaLocal === 9 ? { ...f, probLluviaPct: 80, lluviaMm: 2 } : f)) },
      ],
      null,
    );
    expect(c.columnas).toHaveLength(16);
    expect(c.columnas[0]).toEqual({ clave: "2026-10-25T05:00:00.000Z", hora: "06" });
    const i9 = c.columnas.findIndex((x) => x.hora === "09");
    expect(c.filas[1].celdas[i9]!.llueve).toBe(true);
    expect(c.filas[0].celdas[i9]!.llueve).toBe(false);
  });

  it("el resumen corto: todo el día, a ratos", () => {
    const c = comparativa(
      [
        { nombre: "A", franjas: dia(() => ({ probLluviaPct: 80, lluviaMm: 2 })) },
        { nombre: "B", franjas: dia((h) => (h === 8 || h === 15 ? { probLluviaPct: 80, lluviaMm: 2 } : {})) },
        { nombre: "C", franjas: dia((h) => (h >= 20 ? { probLluviaPct: 80, lluviaMm: 2 } : {})) },
      ],
      null,
    );
    expect(c.filas.map((f) => f.corto.texto)).toEqual(["Llueve", "A ratos", "Llueve 20–22"]);
  });
});
