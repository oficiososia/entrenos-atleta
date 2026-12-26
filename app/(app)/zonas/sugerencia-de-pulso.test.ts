import { describe, expect, it } from "vitest";

import { DIFERENCIA_MINIMA_LPM, queSugerir } from "./sugerencia-de-pulso";

describe("queSugerir (pulso máximo visto en los entrenos)", () => {
  it("lo visto supera a lo guardado: propone subir el máximo", () => {
    expect(queSugerir(195, 189, 168)).toEqual({ que: "maximo", maximo: 195, conUmbral: false });
    expect(queSugerir(189 + DIFERENCIA_MINIMA_LPM, 189, 168)).toEqual({ que: "maximo", maximo: 194, conUmbral: false });
  });

  it("lo visto supera por menos del mínimo: calla", () => {
    expect(queSugerir(189 + DIFERENCIA_MINIMA_LPM - 1, 189, 168)).toEqual({ que: "nada" });
  });

  it("lo visto es más bajo que lo guardado: nunca propone bajarlo", () => {
    expect(queSugerir(165, 189, 168)).toEqual({ que: "nada" });
    expect(queSugerir(120, 189, 168)).toEqual({ que: "nada" });
  });

  it("lo visto es igual que lo guardado: calla", () => {
    expect(queSugerir(189, 189, 168)).toEqual({ que: "nada" });
  });

  it("sin máximo guardado: propone lo visto, como antes", () => {
    expect(queSugerir(165, null, 150)).toEqual({ que: "maximo", maximo: 165, conUmbral: false });
    expect(queSugerir(165, 0, 150)).toEqual({ que: "maximo", maximo: 165, conUmbral: false });
    expect(queSugerir(165, undefined, null)).toEqual({ que: "maximo", maximo: 165, conUmbral: true });
  });

  it("falta el umbral y lo visto es más bajo (o igual): el umbral sale del máximo guardado, sin tocar el máximo", () => {
    expect(queSugerir(165, 189, null)).toEqual({ que: "solo-umbral", maximoGuardado: 189 });
    expect(queSugerir(189, 189, 0)).toEqual({ que: "solo-umbral", maximoGuardado: 189 });
    expect(queSugerir(191, 189, null)).toEqual({ que: "solo-umbral", maximoGuardado: 189 });
  });

  it("falta el umbral y lo visto supera a lo guardado: propone los dos, con el umbral del máximo nuevo", () => {
    expect(queSugerir(196, 189, null)).toEqual({ que: "maximo", maximo: 196, conUmbral: true });
  });
});
