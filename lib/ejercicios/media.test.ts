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

  it("nuestro bucle deduce el póster y trae su crédito", () => {
    const m = mediaDelEjercicio({
      code: "sentadilla_trasera",
      media_url: `${BASE}/sentadilla_trasera/loop.mp4`,
    });
    expect(m?.tipo).toBe("video");
    expect(m?.poster).toBe(`${BASE}/sentadilla_trasera/poster.webp`);
    expect(m?.credito).toEqual(CREDITOS.sentadilla_trasera);
    expect(m?.credito?.licencia).toBe("CC BY-SA 4.0");
  });

  it("si un ejercicio reutiliza la carpeta de otro, cita al dueño de esa carpeta", () => {
    const m = mediaDelEjercicio({
      code: "press_banca_velocidad",
      media_url: `${BASE}/press_banca/loop.mp4`,
    });
    expect(m?.credito).toEqual(CREDITOS.press_banca);
  });

  it("un vídeo subido por el entrenador se pinta sin póster ni crédito", () => {
    const url = `${BASE}/sentadilla_trasera/mi-video-1734.mp4`;
    expect(
      mediaDelEjercicio({ code: "sentadilla_trasera", media_url: url }),
    ).toEqual({ tipo: "video", src: url, poster: null, credito: null });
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
