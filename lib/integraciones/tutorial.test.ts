import { describe, expect, it } from "vitest";

import { pasosDeIntegraciones, type PasoId } from "./pasos";
import { capturaReal, pantallasDelPaso, parsearCapturas } from "./tutorial";

describe("pantallasDelPaso", () => {
  it("cada paso que se hace fuera de la app lleva al menos una imagen; el OAuth, ninguna", () => {
    const sinOauth = pasosDeIntegraciones({
      icu: { configured: false, hasToken: false, reloj: null },
      oauthIcu: false,
      marcados: new Set<PasoId>(),
    });
    for (const p of sinOauth) expect(pantallasDelPaso(p.id).length).toBeGreaterThan(0);
    expect(pantallasDelPaso("icu-conectar")).toEqual([]);
  });

  it("Garmin: enlazar y activar el envío enseñan los dos permisos y dicen que el historial no hace falta", () => {
    const reloj = pantallasDelPaso("icu-reloj");
    expect(reloj.map((p) => p.id)).toEqual(["icu-reloj", "garmin-permisos"]);
    expect(reloj[0].pie).toMatch(/historial/);
    expect(reloj[1].pie).toMatch(/actividades y entrenos/);
    expect(pantallasDelPaso("icu-subir").map((p) => p.id)).toEqual(["icu-subir", "garmin-permisos"]);
  });

  it("la etiqueta comprobada va literal en el texto alternativo", () => {
    expect(pantallasDelPaso("icu-subir")[0].alt).toContain("«Upload planned workouts»");
    expect(pantallasDelPaso("icu-entrenador")[0].alt).toContain("«Add Coach»");
  });

  it("los números siguen la cuenta entre las pantallas de un paso", () => {
    const [a, b] = pantallasDelPaso("icu-subir");
    expect(a.desde).toBe(1);
    expect(b.desde).toBe(2);
  });

  it("el pie es una sola frase corta", () => {
    const ids: PasoId[] = ["icu-cuenta", "icu-reloj", "icu-subir", "icu-entrenador"];
    for (const id of ids)
      for (const p of pantallasDelPaso(id)) {
        expect(p.pie.length).toBeLessThanOrEqual(100);
        expect(p.alt.length).toBeGreaterThan(20);
      }
  });
});

describe("capturas reales", () => {
  it("lee la lista del despliegue y descarta lo que no es imagen", () => {
    expect([...parsearCapturas(" icu-subir.png ,LEEME.txt,garmin-permisos.webp")]).toEqual([
      "icu-subir.png",
      "garmin-permisos.webp",
    ]);
    expect(parsearCapturas(undefined).size).toBe(0);
    expect(parsearCapturas("").size).toBe(0);
  });

  it("si hay captura de esa pantalla, la sustituye; si no, ilustración", () => {
    const hay = parsearCapturas("icu-subir.png,garmin-permisos.webp");
    expect(capturaReal("icu-subir", hay)).toBe("/tutorial/icu-subir.png");
    expect(capturaReal("garmin-permisos", hay)).toBe("/tutorial/garmin-permisos.webp");
    expect(capturaReal("icu-cuenta", hay)).toBeNull();
  });
});
