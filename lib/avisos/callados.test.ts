import { describe, expect, it } from "vitest";

import { PAUSA_MS } from "@/components/hoy/avisos";

import {
  calladosAhora,
  calladosDelServidor,
  calladosEnLasCookies,
  cookieDeCallados,
  escribirCallados,
  juntarCallados,
  leerCallados,
} from "./callados";

const AHORA = Date.UTC(2026, 11, 23, 12);

describe("callados (la cookie de «Ahora no»)", () => {
  it("va y vuelve", () => {
    const c = { reloj: AHORA - 1000, disponibilidad: AHORA - 5000 };
    expect(leerCallados(escribirCallados(c))).toEqual(c);
  });

  it("lo raro es nada", () => {
    expect(leerCallados(null)).toEqual({});
    expect(leerCallados("")).toEqual({});
    expect(leerCallados("otro.abc_reloj._reloj.-5_x")).toEqual({});
  });

  it("solo cuenta lo callado hace menos de la pausa, y nunca lo del futuro", () => {
    expect(calladosAhora({ reloj: AHORA - 1000 }, AHORA)).toBe("reloj");
    expect(calladosAhora({ reloj: AHORA - PAUSA_MS - 1 }, AHORA)).toBe("");
    expect(calladosAhora({ reloj: AHORA + 60_000 }, AHORA)).toBe("");
    expect(calladosAhora({ reloj: AHORA - 1, disponibilidad: AHORA - 2 }, AHORA)).toBe("disponibilidad,reloj");
  });

  it("el servidor dice lo mismo que dirá el navegador con esa cookie", () => {
    const valor = escribirCallados({ reloj: AHORA - 1000 });
    expect(calladosDelServidor(valor, AHORA)).toBe(calladosAhora(leerCallados(valor), AHORA));
    expect(calladosDelServidor(undefined, AHORA)).toBe("");
  });

  it("la línea de la cookie y su lectura de vuelta", () => {
    const linea = cookieDeCallados({ reloj: AHORA }, true);
    expect(linea).toContain("path=/");
    expect(linea).toContain("samesite=lax");
    expect(linea).toContain("secure");
    expect(linea).toContain(`max-age=${Math.ceil(PAUSA_MS / 1000)}`);
    expect(cookieDeCallados({ reloj: AHORA }, false)).not.toContain("secure");
    const valor = linea.split(";")[0].split("=")[1];
    expect(calladosEnLasCookies(`a=1; nexo_callados=${valor}; b=2`)).toBe(valor);
    expect(calladosEnLasCookies("a=1")).toBeNull();
  });

  it("junta la cookie y lo guardado quedándose con lo más reciente", () => {
    expect(juntarCallados({ reloj: 5 }, { reloj: 9, disponibilidad: 3 })).toEqual({ reloj: 9, disponibilidad: 3 });
    expect(juntarCallados({}, {})).toEqual({});
  });
});
