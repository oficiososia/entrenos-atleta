import { describe, expect, it } from "vitest";

import { CREDITOS } from "./creditos";
import { mediaDelEjercicio, textoDelCredito } from "./media";

const BASE =
  "https://nlxoxzvtykvjuzbwkubs.supabase.co/storage/v1/object/public/strength-media";

describe("mediaDelEjercicio", () => {
  it("sin media_url no hay demostración", () => {
    expect(mediaDelEjercicio(null)).toBeNull();
    expect(mediaDelEjercicio({ code: "dead_bug", media_url: null })).toBeNull();
    expect(mediaDelEjercicio({ code: "dead_bug", media_url: "  " })).toBeNull();
  });

  it("una URL que no es http(s) no se pinta", () => {
    expect(
      mediaDelEjercicio({ code: "x", media_url: "javascript:alert(1)" }),
    ).toBeNull();
    expect(
      mediaDelEjercicio({ code: "x", media_url: "no es una url" }),
    ).toBeNull();
  });

  it("la foto de hoy (jpg) se pinta como imagen, sin crédito inventado", () => {
    const m = mediaDelEjercicio({
      code: "sentadilla_trasera",
      media_url: `${BASE}/sentadilla_trasera/0.jpg`,
    });
    expect(m).toEqual({
      tipo: "imagen",
      src: `${BASE}/sentadilla_trasera/0.jpg`,
      poster: null,
      credito: null,
    });
  });

  it("cualquier foto que suba el entrenador (png, webp, avif) se pinta fija", () => {
    for (const ext of ["png", "webp", "avif", "JPG"]) {
      const url = `${BASE}/sentadilla_goblet/media.${ext}`;
      expect(
        mediaDelEjercicio({ code: "sentadilla_goblet", media_url: url }),
      ).toEqual({ tipo: "imagen", src: url, poster: null, credito: null });
    }
  });

  it("cualquier vídeo del entrenador (mp4, webm, mov) se pinta sin póster ni crédito", () => {
    for (const ext of ["mp4", "webm", "mov", "MOV"]) {
      const url = `${BASE}/sentadilla_trasera/media.${ext}`;
      expect(
        mediaDelEjercicio({ code: "sentadilla_trasera", media_url: url }),
      ).toEqual({ tipo: "video", src: url, poster: null, credito: null });
    }
  });

  it("una ruta cualquiera del bucket también vale", () => {
    const url = `${BASE}/otra/carpeta/clip-final.mp4?v=3`;
    expect(mediaDelEjercicio({ code: "x", media_url: url })?.tipo).toBe(
      "video",
    );
  });

  it("nuestro bucle, subido con su nombre, trae su crédito", () => {
    const m = mediaDelEjercicio({
      code: "sentadilla_trasera",
      media_url: `${BASE}/sentadilla_trasera/sentadilla_trasera.cc-by-sa.mp4`,
    });
    expect(m?.tipo).toBe("video");
    expect(m?.poster).toBeNull();
    expect(m?.credito).toEqual(CREDITOS.sentadilla_trasera);
    expect(m?.credito?.licencia).toBe("CC BY-SA 4.0");
  });

  it("el crédito es el del fichero, aunque esté en la carpeta de otro ejercicio", () => {
    const m = mediaDelEjercicio({
      code: "press_banca_velocidad",
      media_url: `${BASE}/press_banca_velocidad/press_banca.cc-by-sa.mp4`,
    });
    expect(m?.credito).toEqual(CREDITOS.press_banca);
  });

  it("un nombre con la marca pero de una carpeta que no es nuestra no inventa crédito", () => {
    const m = mediaDelEjercicio({
      code: "x",
      media_url: `${BASE}/x/no_existe.cc-by-sa.mp4`,
    });
    expect(m?.credito).toBeNull();
  });

  it("todos los créditos citan autor y licencia CC BY-SA", () => {
    for (const c of Object.values(CREDITOS)) {
      expect(c.autor.length).toBeGreaterThan(0);
      expect(c.licencia).toMatch(/^CC BY-SA [34]\.0$/);
      expect(c.licenciaUrl).toMatch(
        /^https:\/\/creativecommons\.org\/licenses\/by-sa\//,
      );
    }
  });
});

describe("textoDelCredito", () => {
  it("dice autor, sitio, licencia y que lo hemos modificado", () => {
    expect(textoDelCredito(CREDITOS.sentadilla_trasera!)).toBe(
      "Vídeo: Goulart · wger.de · CC BY-SA 4.0 (recortado)",
    );
    expect(textoDelCredito(CREDITOS.flexiones!)).toBe(
      "Dibujo: Everkinetic · Wikimedia Commons · CC BY-SA 3.0 (animado)",
    );
  });
});
