import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CifraClave, CifrasClave, partirCifra } from "@/components/ui/cifra-clave";

/** Lo que `partirCifra` hace con las cifras que sí salen de lib/actividades/format.ts. */
function trozos(texto: string): string[] {
  return partirCifra(texto).map((t) => (t.unidad ? `[${t.texto}]` : t.texto));
}

describe("partirCifra", () => {
  it("separa número y unidad", () => {
    expect(trozos("184 W")).toEqual(["184", "[W]"]);
    expect(trozos("63,5 km/h")).toEqual(["63,5", "[km/h]"]);
    expect(trozos("28.741 km")).toEqual(["28.741", "[km]"]);
  });

  it("las duraciones salen por pares", () => {
    expect(trozos("2h 9min")).toEqual(["2", "[h]", "9", "[min]"]);
    expect(trozos("45 min")).toEqual(["45", "[min]"]);
    expect(trozos("30s")).toEqual(["30", "[s]"]);
  });

  it("el ritmo deja el número del denominador en la unidad", () => {
    expect(trozos("4:59/km")).toEqual(["4:59", "[/km]"]);
    expect(trozos("1:50/100m")).toEqual(["1:50", "[/100m]"]);
  });

  it("sin cifra, el texto va tal cual", () => {
    expect(trozos("—")).toEqual(["—"]);
    expect(trozos("12")).toEqual(["12"]);
  });
});

describe("CifraClave", () => {
  it("etiqueta en un <dt>, valor en un <dd>, sin mayúsculas forzadas", () => {
    const html = renderToStaticMarkup(
      createElement(
        CifrasClave,
        null,
        createElement(CifraClave, { etiqueta: "Potencia media", valor: "184 W" }),
      ),
    );
    expect(html).toContain("<dl");
    expect(html).toContain("<dt");
    expect(html).toContain(">Potencia media<");
    expect(html).toContain(">184<");
    expect(html).toContain(">W<");
    expect(html).not.toContain("uppercase");
  });

  it("el detalle solo se pinta si llega", () => {
    const sin = renderToStaticMarkup(createElement(CifraClave, { etiqueta: "FC", valor: "150 bpm" }));
    const con = renderToStaticMarkup(
      createElement(CifraClave, { etiqueta: "FC", valor: "150 bpm", detalle: "+3 %", tono: "aviso" }),
    );
    expect(sin.match(/<dd/g)).toHaveLength(1);
    expect(con.match(/<dd/g)).toHaveLength(2);
    expect(con).toContain("+3 %");
  });
});
