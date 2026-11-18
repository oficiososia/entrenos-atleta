import { describe, expect, it } from "vitest";

import type { TramoDeRuta } from "@/lib/rutas/paso-por-la-ruta";

import type { FranjaHoraria } from "./prevision-del-dia";
import { filasDeLaRuta, franjaDelInstante, instanteDeMadrid, resumenDeLaRuta, vientoEnTramo } from "./tiempo-en-ruta";

function franja(inicioUtc: string, cambios: Partial<FranjaHoraria> = {}): FranjaHoraria {
  return {
    inicioUtc,
    horaLocal: 9,
    temperaturaC: 14.4,
    vientoKmh: 25,
    vientoDirGrados: 0,
    rachaKmh: 40,
    probLluviaPct: 10,
    lluviaMm: 0,
    codigoTiempo: 1,
    deDia: true,
    ...cambios,
  };
}

function tramo(desdeKm: number, hastaKm: number, desdeMin: number, cambios: Partial<TramoDeRuta> = {}): TramoDeRuta {
  return {
    desdeM: desdeKm * 1000,
    hastaM: hastaKm * 1000,
    desdeS: desdeMin * 60,
    hastaS: (desdeMin + 30) * 60,
    medioS: (desdeMin + 15) * 60,
    medio: { lat: 40, lon: -3.7 },
    rumbo: 0,
    subidaM: 0,
    bajadaM: 0,
    ...cambios,
  };
}

describe("instanteDeMadrid", () => {
  it("en invierno es UTC+1 y en verano UTC+2", () => {
    expect(new Date(instanteDeMadrid("2026-11-02", "08:30")!).toISOString()).toBe("2026-11-02T07:30:00.000Z");
    expect(new Date(instanteDeMadrid("2026-07-15", "08:30")!).toISOString()).toBe("2026-07-15T06:30:00.000Z");
  });

  it("una hora que no se entiende es null", () => {
    expect(instanteDeMadrid("2026-11-02", "25:00")).toBeNull();
    expect(instanteDeMadrid("ayer", "08:00")).toBeNull();
  });
});

describe("franjaDelInstante", () => {
  it("elige la franja que contiene el instante", () => {
    const fs = [franja("2026-11-02T07:00:00.000Z"), franja("2026-11-02T08:00:00.000Z")];
    expect(franjaDelInstante(fs, Date.parse("2026-11-02T08:59:00Z"))).toBe(fs[1]);
    expect(franjaDelInstante(fs, Date.parse("2026-11-02T09:00:00Z"))).toBeNull();
  });
});

describe("vientoEnTramo", () => {
  it("de cara si vas hacia donde viene; a favor si huyes de él; de costado en medio", () => {
    expect(vientoEnTramo(0, franja("x", { vientoDirGrados: 10 })).tipo).toBe("de-cara");
    expect(vientoEnTramo(180, franja("x", { vientoDirGrados: 10 })).tipo).toBe("a-favor");
    expect(vientoEnTramo(90, franja("x", { vientoDirGrados: 0 })).tipo).toBe("de-costado");
  });

  it("flojo por debajo del umbral; sin rumbo, de dónde viene", () => {
    expect(vientoEnTramo(0, franja("x", { vientoKmh: 8 })).texto).toBe("Flojo");
    expect(vientoEnTramo(null, franja("x", { vientoDirGrados: 315 }))).toMatchObject({ tipo: "variable", flechaRelativa: null });
  });

  it("la flecha apunta hacia donde empuja el aire respecto a tu marcha", () => {
    // Vas al norte y el viento viene del norte: empuja hacia atrás (180).
    expect(vientoEnTramo(0, franja("x", { vientoDirGrados: 0 })).flechaRelativa).toBe(180);
    // Vas al este y el viento viene del oeste: te empuja (0).
    expect(vientoEnTramo(90, franja("x", { vientoDirGrados: 270 })).flechaRelativa).toBe(0);
  });
});

describe("filasDeLaRuta", () => {
  const salida = Date.parse("2026-11-02T07:30:00Z"); // 8:30 en Madrid

  it("cada tramo con su hora de paso, sus km y su franja", () => {
    const filas = filasDeLaRuta(
      [tramo(0, 12.5, 0), tramo(12.5, 25, 30, { rumbo: 180 })],
      salida,
      [franja("a"), franja("b", { probLluviaPct: 70, lluviaMm: 1.24, codigoTiempo: 61 })],
    );
    expect(filas[0]).toMatchObject({ hora: "8:30", desdeKm: "0", hastaKm: "12,5", temperatura: "14°", seca: true, lluviaPct: null });
    expect(filas[0].viento?.tipo).toBe("de-cara");
    expect(filas[1]).toMatchObject({ hora: "9:00", llueve: true, lluviaPct: "70 %", lluviaMm: "1,2 mm" });
    expect(filas[1].viento?.tipo).toBe("a-favor");
    expect(filas[1].etiqueta).toBe("De 9:00, km 12,5 a 25: 14 grados, lluvia 70 %, 1,2 mm, viento a favor 25 km/h, rachas de 40");
  });

  it("sin franja, la fila lo dice; el calor solo si pasa el umbral", () => {
    const filas = filasDeLaRuta([tramo(0, 5, 0), tramo(5, 10, 30)], salida, [
      franja("a", { wbgt: { c: 22.36, confianzaBaja: false } }),
      null,
    ]);
    expect(filas[0].calor).toEqual({ wbgt: "22,4", confianzaBaja: false });
    expect(filas[1]).toMatchObject({ sinPrevision: true, etiqueta: "De 9:00, km 5 a 10: sin previsión" });
  });
});

describe("resumenDeLaRuta", () => {
  const salida = Date.parse("2026-11-02T07:30:00Z");

  it("temperaturas, dónde llueve y dónde da de cara", () => {
    const filas = filasDeLaRuta(
      [tramo(0, 10, 0), tramo(10, 20, 30, { rumbo: 180 }), tramo(20, 30, 60, { rumbo: 180 })],
      salida,
      [
        franja("a", { temperaturaC: 9 }),
        franja("b", { temperaturaC: 12, probLluviaPct: 80 }),
        franja("c", { temperaturaC: 13, probLluviaPct: 60 }),
      ],
    );
    expect(resumenDeLaRuta(filas)).toEqual({ temperaturas: "9–13°", lluvia: "Llueve del km 10 al 30", deCara: "De cara del km 0 al 10" });
  });

  it("seco y sin viento de cara", () => {
    const filas = filasDeLaRuta([tramo(0, 10, 0)], salida, [franja("a", { vientoKmh: 5 })]);
    expect(resumenDeLaRuta(filas)).toEqual({ temperaturas: "14°", lluvia: "Seco", deCara: null });
  });
});
