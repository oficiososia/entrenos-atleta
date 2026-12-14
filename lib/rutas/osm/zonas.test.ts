import { describe, expect, it } from "vitest";

import { haciaDondeSube, tramosParaLaSesion, type TramoGuardado } from "./zonas";
import type { Exigencia } from "../exigencia";

// Un tramo guardado de sur a norte (la latitud crece con el orden).
const SUR = { lat: 40.4, lon: -3.7 };
const NORTE = { lat: 40.41, lon: -3.7 };

describe("haciaDondeSube", () => {
  it("pendiente positiva: se sube en el orden guardado", () => {
    expect(haciaDondeSube([SUR, NORTE], 6)).toBe("hacia el norte");
  });

  it("pendiente negativa: el mismo tramo se sube al revés", () => {
    expect(haciaDondeSube([SUR, NORTE], -6)).toBe("hacia el sur");
  });

  it("casi llano: no hay punta de abajo que decir", () => {
    expect(haciaDondeSube([SUR, NORTE], 0.4)).toBeNull();
  });
});

describe("tramosParaLaSesion", () => {
  const tramo: TramoGuardado = {
    id: "osm:w1",
    nombre: "Subida",
    largoM: 1_200,
    desnivelPorKm: 60,
    pendienteMediaPct: -6,
    sinuosidad: 1.05,
    superficie: "asphalt",
    coords: [
      [SUR.lat, SUR.lon],
      [NORTE.lat, NORTE.lon],
    ],
  };
  const exigencia = (pendiente: { min: number; max: number } | null): Exigencia => ({
    etiqueta: "subida de 1 km",
    zona: "Z4",
    repeticiones: 1,
    largoM: 1_000,
    pendiente,
    origen: "distancia",
  });

  it("una cuesta guardada bajando sirve (valor absoluto) y dice por dónde se sube", () => {
    const [t] = tramosParaLaSesion([tramo], SUR, exigencia({ min: 3, max: 12 }));
    expect(t.sirve).toBe(true);
    expect(t.subeHacia).toBe("hacia el sur");
  });

  it("en llano no se dice hacia dónde sube", () => {
    const [t] = tramosParaLaSesion([tramo], SUR, exigencia({ min: -2, max: 2 }));
    expect(t.sirve).toBe(false);
    expect(t.subeHacia).toBeNull();
  });

  it("sin terreno pedido (la frase no lo dice) sirve cualquiera que mida lo que toca", () => {
    const [t] = tramosParaLaSesion([tramo], SUR, exigencia(null));
    expect(t.sirve).toBe(true);
    expect(t.subeHacia).toBeNull();
    const [corto] = tramosParaLaSesion([{ ...tramo, largoM: 500 }], SUR, exigencia(null));
    expect(corto.sirve).toBe(false);
  });
});
