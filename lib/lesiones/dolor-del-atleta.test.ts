import { describe, expect, it } from "vitest";

import {
  dolorPorSesion,
  faltaLaMigracionDeLesiones,
  leerComoSiempre,
  leerDolor,
  leerLesionElegida,
  lesionDelDolor,
  lesionesParaElDolor,
  pideDolor,
} from "@/lib/lesiones/dolor-del-atleta";
import type { TarjetaDeLesion } from "@/lib/lesiones/para-el-atleta";

function tarjeta(id: string, pide = true, titulo: string | null = null): TarjetaDeLesion {
  return { id, zona: "Rodilla", titulo, etapa: null, noPuedes: [], mejorEvita: [], siVaBien: null, criterio: null, nota: null, pideDolor: pide, recuperacion: null };
}

describe("leerDolor", () => {
  it("vacío = no lo apuntó; 0-10 enteros valen", () => {
    expect(leerDolor(null)).toEqual({ ok: true, value: null });
    expect(leerDolor("")).toEqual({ ok: true, value: null });
    expect(leerDolor("0")).toEqual({ ok: true, value: 0 });
    expect(leerDolor("10")).toEqual({ ok: true, value: 10 });
  });
  it("rechaza lo que no es un entero de 0 a 10", () => {
    for (const v of ["11", "-1", "3.5", "abc", "01", " "]) expect(leerDolor(v).ok).toBe(false);
  });
});

describe("leerComoSiempre", () => {
  it("si / no; lo demás no", () => {
    expect(leerComoSiempre("si")).toEqual({ ok: true, value: true });
    expect(leerComoSiempre("no")).toEqual({ ok: true, value: false });
    expect(leerComoSiempre(null).ok).toBe(false);
    expect(leerComoSiempre("true").ok).toBe(false);
  });
});

describe("a qué lesión va el dolor", () => {
  it("la primera que lo pide (la más reciente, por el orden de fn_mis_lesiones)", () => {
    expect(lesionDelDolor([tarjeta("A", false), tarjeta("B"), tarjeta("C")])).toBe("B");
    expect(lesionDelDolor([])).toBeNull();
    expect(pideDolor([tarjeta("A", false)])).toBe(false);
    expect(pideDolor([tarjeta("A")])).toBe(true);
  });

  it("con varias, la que elige él si es suya; si no, la más reciente", () => {
    const ts = [tarjeta("A", false), tarjeta("B"), tarjeta("C")];
    expect(lesionDelDolor(ts, "C")).toBe("C");
    expect(lesionDelDolor(ts, "A")).toBe("B");
    expect(lesionDelDolor(ts, "Z")).toBe("B");
    expect(lesionDelDolor(ts, null)).toBe("B");
  });

  it("entre cuáles elige: las que piden el dolor, por su título o su zona", () => {
    expect(lesionesParaElDolor([tarjeta("A", false), tarjeta("B", true, "Fascitis"), tarjeta("C")])).toEqual([
      { id: "B", etiqueta: "Fascitis", zona: "Rodilla" },
      { id: "C", etiqueta: "Rodilla", zona: "Rodilla" },
    ]);
  });

  it("la elegida del formulario solo si es un id", () => {
    expect(leerLesionElegida("30000000-0000-0000-0000-000000000001")).toBe("30000000-0000-0000-0000-000000000001");
    expect(leerLesionElegida("")).toBeNull();
    expect(leerLesionElegida(null)).toBeNull();
    expect(leerLesionElegida("x'; drop")).toBeNull();
  });
});

describe("faltaLaMigracionDeLesiones", () => {
  it("función o tabla ausentes; el resto no", () => {
    for (const code of ["PGRST202", "42883", "PGRST205", "42P01"]) expect(faltaLaMigracionDeLesiones({ code })).toBe(true);
    for (const code of ["42501", "57014", "PGRST116", null]) expect(faltaLaMigracionDeLesiones({ code })).toBe(false);
    expect(faltaLaMigracionDeLesiones(null)).toBe(false);
  });
});

describe("dolorPorSesion", () => {
  it("el dolor de cada sesión; la mañana siguiente no cuenta", () => {
    expect(
      dolorPorSesion([
        { assignment_id: "A", fecha: "2026-10-23", tipo: "sesion", dolor: 3, como_siempre: null },
        { assignment_id: "A", fecha: "2026-10-24", tipo: "manana_siguiente", dolor: null, como_siempre: true },
        { assignment_id: null, fecha: "2026-10-23", tipo: "sesion", dolor: 6, como_siempre: null },
      ]),
    ).toEqual({ A: 3 });
  });
});
