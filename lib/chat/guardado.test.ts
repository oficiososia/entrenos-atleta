import { describe, expect, it } from "vitest";

import type { Envio } from "./envios";
import { MAX_FALLIDOS_GUARDADOS, MAX_TEXTO_GUARDADO, NADA_GUARDADO, claveDeGuardado, enviosDe, fallidosDe, revivir, serializar } from "./guardado";

type C = { texto: string; foto: boolean };

function envio(clave: string, estado: Envio<C>["estado"], contenido: C): Envio<C> {
  return { clave, contenido, estado, creadoEn: "2026-12-25T10:00:00.000Z", idServidor: null, error: estado === "fallo" ? "Sin conexión" : null, intentos: 2 };
}

const soloTexto = (c: C) => (c.foto ? null : c.texto);

describe("lo que una conversación recuerda durante la visita", () => {
  it("la clave es de la conversación, con versión", () => {
    expect(claveDeGuardado("coach:a1")).toBe("nexo:chat:v1:coach:a1");
  });

  it("sin borrador ni fallidos no hay nada que escribir", () => {
    expect(serializar(NADA_GUARDADO)).toBeNull();
    expect(serializar({ borrador: "", fallidos: [] })).toBeNull();
  });

  it("ida y vuelta: el borrador y los fallidos salen como entraron", () => {
    const g = { borrador: "Mañana no llego a las 9", fallidos: fallidosDe([envio("k1", "fallo", { texto: "¿Me oyes?", foto: false })], soloTexto) };
    expect(revivir(serializar(g))).toEqual(g);
  });

  it("solo se escriben los que fallaron y son solo texto", () => {
    const fallidos = fallidosDe(
      [
        envio("a", "enviando", { texto: "saliendo", foto: false }),
        envio("b", "enviado", { texto: "ya está", foto: false }),
        envio("c", "fallo", { texto: "con foto", foto: true }),
        envio("d", "fallo", { texto: "   ", foto: false }),
        envio("e", "fallo", { texto: "este sí", foto: false }),
      ],
      soloTexto,
    );
    expect(fallidos.map((f) => f.clave)).toEqual(["e"]);
    expect(fallidos[0]).toMatchObject({ texto: "este sí", error: "Sin conexión", intentos: 2 });
  });

  it("vuelven a la bandeja como fallidos, sin id de servidor", () => {
    const [e] = enviosDe([{ clave: "k", texto: "hola", creadoEn: "2026-12-25T10:00:00.000Z", error: null, intentos: 1 }], (texto): C => ({ texto, foto: false }));
    expect(e).toEqual({ clave: "k", contenido: { texto: "hola", foto: false }, estado: "fallo", creadoEn: "2026-12-25T10:00:00.000Z", idServidor: null, error: null, intentos: 1 });
  });

  it("no se fía de lo leído: basura, tipos cambiados y repetidos fuera", () => {
    for (const crudo of [null, undefined, "", "{", "null", "7", '"hola"', "[]"]) expect(revivir(crudo)).toEqual(NADA_GUARDADO);
    const g = revivir(
      JSON.stringify({
        borrador: 7,
        fallidos: [
          null,
          "x",
          { clave: "", texto: "sin clave", creadoEn: "2026-12-25T10:00:00.000Z" },
          { clave: "a", texto: 3, creadoEn: "2026-12-25T10:00:00.000Z" },
          { clave: "b", texto: "sin fecha", creadoEn: "ayer" },
          { clave: "c", texto: "vale", creadoEn: "2026-12-25T10:00:00.000Z", error: 4, intentos: "muchos" },
          { clave: "c", texto: "repetido", creadoEn: "2026-12-25T10:00:00.000Z" },
          { clave: "d", texto: "x".repeat(MAX_TEXTO_GUARDADO + 1), creadoEn: "2026-12-25T10:00:00.000Z" },
        ],
      }),
    );
    expect(g).toEqual({ borrador: "", fallidos: [{ clave: "c", texto: "vale", creadoEn: "2026-12-25T10:00:00.000Z", error: null, intentos: 1 }] });
  });

  it("tiene tope: el borrador se corta y de los fallidos quedan los últimos", () => {
    const muchos = Array.from({ length: MAX_FALLIDOS_GUARDADOS + 5 }, (_, i) => ({ clave: `k${i}`, texto: "t", creadoEn: "2026-12-25T10:00:00.000Z", error: null, intentos: 1 }));
    const g = revivir(serializar({ borrador: "b".repeat(MAX_TEXTO_GUARDADO + 50), fallidos: muchos }));
    expect(g.borrador).toHaveLength(MAX_TEXTO_GUARDADO);
    expect(g.fallidos).toHaveLength(MAX_FALLIDOS_GUARDADOS);
    expect(g.fallidos.at(-1)?.clave).toBe(`k${MAX_FALLIDOS_GUARDADOS + 4}`);
  });
});
