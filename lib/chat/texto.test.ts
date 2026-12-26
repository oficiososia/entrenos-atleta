import { describe, expect, it } from "vitest";

import { enUnaLinea, soloEmojis, trocear } from "./texto";

describe("trocear: un mensaje es texto, y solo las direcciones web son enlaces", () => {
  it("sin direcciones, un solo trozo de texto", () => {
    expect(trocear("Mañana a las 7 en la pista")).toEqual([{ tipo: "texto", texto: "Mañana a las 7 en la pista" }]);
  });

  it("una dirección https en medio de la frase", () => {
    expect(trocear("Mira https://nexo.app/plan?d=1 y me dices")).toEqual([
      { tipo: "texto", texto: "Mira " },
      { tipo: "enlace", texto: "https://nexo.app/plan?d=1", href: "https://nexo.app/plan?d=1" },
      { tipo: "texto", texto: " y me dices" },
    ]);
  });

  it("www. se abre por https", () => {
    expect(trocear("www.strava.com/routes/1")).toEqual([{ tipo: "enlace", texto: "www.strava.com/routes/1", href: "https://www.strava.com/routes/1" }]);
  });

  it("el punto, la coma o el paréntesis que cierran la frase no son de la dirección", () => {
    expect(trocear("Está aquí: https://nexo.app/ruta.")).toEqual([
      { tipo: "texto", texto: "Está aquí: " },
      { tipo: "enlace", texto: "https://nexo.app/ruta", href: "https://nexo.app/ruta" },
      { tipo: "texto", texto: "." },
    ]);
    expect(trocear("(ver https://nexo.app/a)")[1]).toEqual({ tipo: "enlace", texto: "https://nexo.app/a", href: "https://nexo.app/a" });
    expect(trocear("https://es.wikipedia.org/wiki/Zona_(entrenamiento)")[0]).toMatchObject({ texto: "https://es.wikipedia.org/wiki/Zona_(entrenamiento)" });
  });

  it("lo que no es http(s) se queda como texto", () => {
    for (const malo of ["javascript:alert(1)", "data:text/html,<b>x</b>", "mailto:a@b.es", "ftp://sitio.es/x", "file:///etc/passwd"]) {
      expect(trocear(malo).every((t) => t.tipo === "texto")).toBe(true);
    }
  });

  it("HTML en el mensaje no se convierte en nada: sigue siendo texto", () => {
    const html = '<img src=x onerror="alert(1)"> <a href="https://malo.es">pincha</a>';
    const trozos = trocear(html);
    expect(trozos.map((t) => t.texto).join("")).toBe(html);
    expect(trozos.filter((t) => t.tipo === "enlace")).toEqual([{ tipo: "enlace", texto: "https://malo.es", href: "https://malo.es/" }]);
  });

  it("una dirección con usuario delante, o sin dominio, no se enlaza", () => {
    expect(trocear("https://banco.es@malo.es/entrar").every((t) => t.tipo === "texto")).toBe(true);
    expect(trocear("http://localhost").every((t) => t.tipo === "texto")).toBe(true);
    expect(trocear("awww.que majo").every((t) => t.tipo === "texto")).toBe(true);
  });

  it("no pierde ni un carácter, por larga que sea la dirección", () => {
    const largo = `Antes https://nexo.app/${"a".repeat(400)}?x=1&y=2 después`;
    expect(trocear(largo).map((t) => t.texto).join("")).toBe(largo);
  });
});

describe("soloEmojis", () => {
  it("cuenta de uno a tres", () => {
    expect(soloEmojis("👍")).toBe(1);
    expect(soloEmojis("💪🔥")).toBe(2);
    expect(soloEmojis(" 🏊 🚴 🏃 ")).toBe(3);
  });

  it("un emoji compuesto cuenta como uno", () => {
    expect(soloEmojis("👨‍👩‍👧")).toBe(1);
    expect(soloEmojis("👍🏽")).toBe(1);
    expect(soloEmojis("🇪🇸")).toBe(1);
  });

  it("con texto, con números o con más de tres, 0", () => {
    expect(soloEmojis("vale 👍")).toBe(0);
    expect(soloEmojis("123")).toBe(0);
    expect(soloEmojis("😀😀😀😀")).toBe(0);
    expect(soloEmojis("")).toBe(0);
  });
});

describe("enUnaLinea", () => {
  it("quita saltos y corta con puntos suspensivos", () => {
    expect(enUnaLinea("Hola\n\n  qué   tal")).toBe("Hola qué tal");
    expect(enUnaLinea("a".repeat(200), 20)).toBe(`${"a".repeat(19)}…`);
  });
});
