import { describe, expect, it } from "vitest";

import {
  escribirCifra,
  leerCifra,
  mismaEstructura,
  mismaForma,
  suavizar,
  textoDelConteo,
  trocearTexto,
  valoresDe,
} from "@/lib/ui/cifra-animada";

/** Leer y volver a escribir con el mismo valor tiene que dar el MISMO texto. */
function idaYVuelta(texto: string): string | null {
  const f = leerCifra(texto);
  return f ? escribirCifra(f.valor, f) : null;
}

describe("leerCifra / escribirCifra", () => {
  it("devuelve el texto tal cual con el valor final", () => {
    for (const t of ["184", "63,5", "28.741", "1490", "0,65", "3:03", "15:48", "1:02:03", "+3", "−4", "0", "45.3", "+12.4", "-7", "≈12"]) {
      expect(idaYVuelta(t)).toBe(t);
    }
  });

  it("lee la forma: decimales, millar, h:mm y signo", () => {
    expect(leerCifra("63,5")).toMatchObject({ valor: 63.5, decimales: 1, estilo: "es", partes: 1 });
    expect(leerCifra("28.741")).toMatchObject({ valor: 28741, decimales: 0, estilo: "es" });
    expect(leerCifra("45.3")).toMatchObject({ valor: 45.3, decimales: 1, estilo: "en" });
    expect(leerCifra("3:03")).toMatchObject({ valor: 183, partes: 2 });
    expect(leerCifra("−4")).toMatchObject({ valor: -4, menos: "−" });
    expect(leerCifra("+3")).toMatchObject({ valor: 3, mas: true });
  });

  it("lo que no es una cifra no se cuenta", () => {
    for (const t of ["—", "", "h", "12a", "3:3", "1,2,3", "abc"]) {
      expect(leerCifra(t)).toBeNull();
    }
  });

  it("los pasos intermedios se escriben con la misma forma", () => {
    expect(escribirCifra(91.5, leerCifra("3:03")!)).toBe("1:32");
    expect(escribirCifra(12345.4, leerCifra("28.741")!)).toBe("12.345");
    expect(escribirCifra(1234, leerCifra("28.741")!)).toBe("1234");
    expect(escribirCifra(31.26, leerCifra("63,5")!)).toBe("31,3");
    expect(escribirCifra(20.04, leerCifra("45.3")!)).toBe("20.0");
    expect(escribirCifra(-2, leerCifra("−4")!)).toBe("−2");
    expect(escribirCifra(2, leerCifra("+3")!)).toBe("+2");
    // El cero va sin signo, como escribe el TSB su «0».
    expect(escribirCifra(0.2, leerCifra("+3")!)).toBe("0");
    expect(escribirCifra(0, leerCifra("3:03")!)).toBe("0:00");
  });

  it("un entero de cinco cifras sin millar se sigue escribiendo sin millar", () => {
    expect(escribirCifra(10234, leerCifra("21556")!)).toBe("10234");
  });
});

describe("trocearTexto", () => {
  it("separa letra y cifras", () => {
    expect(trocearTexto("12h 3min").map((t) => ("literal" in t ? `[${t.literal}]` : t.cifra.valor))).toEqual([
      12,
      "[h ]",
      3,
      "[min]",
    ]);
    expect(valoresDe(trocearTexto("3:03"))).toEqual([183]);
    expect(valoresDe(trocearTexto("+12.4"))).toEqual([12.4]);
  });

  it("un ritmo y un guion no son cifras que contar", () => {
    expect(valoresDe(trocearTexto("4:59/km"))).toEqual([]);
    expect(valoresDe(trocearTexto("1:50/100m"))).toEqual([]);
    expect(valoresDe(trocearTexto("Z1-3"))).toEqual([1, 3]);
    expect(valoresDe(trocearTexto("—"))).toEqual([]);
  });
});

describe("textoDelConteo", () => {
  it("empieza en el origen y acaba EXACTAMENTE en el texto final", () => {
    const t = trocearTexto("3:03");
    expect(textoDelConteo([0], t, "3:03", 0)).toBe("0:00");
    expect(textoDelConteo([0], t, "3:03", 1)).toBe("3:03");
    expect(textoDelConteo([0], t, "3:03", 5)).toBe("3:03");
  });

  it("cuenta cada cifra de un texto con su letra en su sitio", () => {
    const t = trocearTexto("2h 10min");
    expect(textoDelConteo([0, 0], t, "2h 10min", 0)).toBe("0h 0min");
    expect(textoDelConteo([0, 0], t, "2h 10min", 0.5)).toBe("2h 9min");
  });

  it("cuenta hacia abajo desde el valor anterior", () => {
    const t = trocearTexto("−2");
    expect(textoDelConteo([3], t, "−2", 0)).toBe("3");
    expect(textoDelConteo([3], t, "−2", 1)).toBe("−2");
  });

  it("la curva sale rápido y frena", () => {
    expect(suavizar(0)).toBe(0);
    expect(suavizar(1)).toBe(1);
    expect(suavizar(0.5)).toBeGreaterThan(0.5);
  });
});

describe("mismaForma y mismaEstructura", () => {
  it("solo se cuenta desde lo anterior si se escribe igual", () => {
    expect(mismaForma(leerCifra("3:03")!, leerCifra("4:10")!)).toBe(true);
    expect(mismaForma(leerCifra("3:03")!, leerCifra("45,2")!)).toBe(false);
    expect(mismaEstructura(trocearTexto("2h 9min"), trocearTexto("3h 1min"))).toBe(true);
    expect(mismaEstructura(trocearTexto("45 min"), trocearTexto("1h 2min"))).toBe(false);
  });
});
