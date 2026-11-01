import { describe, expect, it } from "vitest";

import {
  TAG_APLAUSO,
  TAG_COMENTARIO,
  URL_AVISO_GRUPO,
  avisoDeAplausos,
  avisoDeComentario,
  textoDeAplausos,
} from "@/lib/grupo-social/avisos-texto";

describe("aviso de aplausos (agrupado)", () => {
  it("uno, dos, y «y N más»", () => {
    expect(textoDeAplausos(["Luis M."], 1)).toBe("Luis M. te aplaude");
    expect(textoDeAplausos(["Luis M.", "Ana G."], 2)).toBe("Luis M. y Ana G. te aplauden");
    expect(textoDeAplausos(["Luis M.", "Ana G.", "Eva R."], 3)).toBe("Luis M. y 2 más te aplauden");
    expect(textoDeAplausos(["Luis M.", "Ana G.", "Eva R."], 7)).toBe("Luis M. y 6 más te aplauden");
  });

  it("sin nombres no rompe", () => {
    expect(textoDeAplausos(null, 0)).toBe("Un compañero te aplaude");
    expect(textoDeAplausos([], 3)).toBe("3 compañeros te aplauden");
    expect(textoDeAplausos(["Luis M."], null)).toBe("Luis M. te aplaude");
  });

  it("lleva a /grupo con su tag (uno nuevo sustituye al anterior)", () => {
    expect(avisoDeAplausos(["Luis M."], 1)).toEqual({
      title: "Tu grupo",
      body: "Luis M. te aplaude",
      url: URL_AVISO_GRUPO,
      tag: TAG_APLAUSO,
    });
  });
});

describe("aviso de comentario", () => {
  it("«Luis comentó tu Rodaje: …», recortado", () => {
    const p = avisoDeComentario("Luis M.", "tu Rodaje suave", "¡Qué bien!");
    expect(p).toEqual({ title: "Tu grupo", body: "Luis M. comentó tu Rodaje suave: ¡Qué bien!", url: "/grupo", tag: TAG_COMENTARIO });
    expect(Array.from(avisoDeComentario("Luis M.", "tu entreno", "x".repeat(500)).body).length).toBeLessThanOrEqual(140);
    expect(avisoDeComentario(null, "tu entreno", "hola").body).toBe("Un compañero comentó tu entreno: hola");
  });
});
