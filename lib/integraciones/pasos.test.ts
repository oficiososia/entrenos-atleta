import { describe, expect, it } from "vitest";

import {
  estadoDeServicios,
  indicePasoActual,
  parsearMarcados,
  pasosDeIntegraciones,
  sinNingunaConexion,
  type EntradaIntegraciones,
  type PasoId,
} from "./pasos";

function entrada(over: Partial<EntradaIntegraciones> = {}): EntradaIntegraciones {
  return {
    icu: { configured: false, hasToken: false, llegaAlDispositivo: false },
    oauthIcu: false,
    marcados: new Set<PasoId>(),
    ...over,
  };
}

describe("pasosDeIntegraciones", () => {
  it("sin OAuth: los tres pasos de intervals.icu, y nada más", () => {
    const pasos = pasosDeIntegraciones(entrada());
    expect(pasos.map((p) => p.id)).toEqual(["icu-cuenta", "icu-reloj", "icu-entrenador"]);
    expect(pasos.every((p) => p.servicio === "intervals")).toBe(true);
    expect(pasos.every((p) => !p.hecho)).toBe(true);
    expect(pasos[2].boton.href).toBe("https://intervals.icu/athletes");
    expect(pasos[0].boton.externo).toBe(true);
  });

  it("con OAuth: un solo botón de intervals.icu", () => {
    const pasos = pasosDeIntegraciones(entrada({ oauthIcu: true }));
    expect(pasos.map((p) => p.id)).toEqual(["icu-conectar"]);
    expect(pasos[0].boton.href).toBe("/api/intervals-icu/authorize");
    expect(pasos[0].boton.externo).toBe(false);
  });

  it("el emparejamiento del entrenador detecta la cuenta y el entrenador, no el reloj", () => {
    const pasos = pasosDeIntegraciones(
      entrada({ icu: { configured: true, hasToken: false, llegaAlDispositivo: false } }),
    );
    const por = Object.fromEntries(pasos.map((p) => [p.id, p]));
    expect(por["icu-cuenta"].detectado).toBe(true);
    expect(por["icu-entrenador"].detectado).toBe(true);
    expect(por["icu-reloj"].detectado).toBe(false);
  });

  it("lo marcado a mano cuenta como hecho pero no como detectado", () => {
    const pasos = pasosDeIntegraciones(entrada({ marcados: new Set(["icu-reloj"]) }));
    const reloj = pasos.find((p) => p.id === "icu-reloj")!;
    expect(reloj).toMatchObject({ hecho: true, marcado: true, detectado: false });
  });
});

describe("indicePasoActual", () => {
  it("el primero sin hacer", () => {
    const pasos = pasosDeIntegraciones(entrada({ marcados: new Set(["icu-cuenta"]) }));
    expect(indicePasoActual(pasos)).toBe(1);
  });

  it("todo hecho → longitud (pantalla de «listo»)", () => {
    const pasos = pasosDeIntegraciones(
      entrada({ icu: { configured: true, hasToken: false, llegaAlDispositivo: true } }),
    );
    expect(indicePasoActual(pasos)).toBe(pasos.length);
  });

  it("con OAuth, dar el permiso lo termina", () => {
    const pasos = pasosDeIntegraciones(
      entrada({ oauthIcu: true, icu: { configured: false, hasToken: true, llegaAlDispositivo: false } }),
    );
    expect(indicePasoActual(pasos)).toBe(pasos.length);
  });
});

describe("estadoDeServicios", () => {
  it("nada → sin conectar", () => {
    expect(estadoDeServicios(entrada())).toEqual({ intervals: "no" });
  });

  it("marcado a mano → pendiente, no conectado", () => {
    expect(
      estadoDeServicios(entrada({ marcados: new Set(["icu-entrenador"]) })).intervals,
    ).toBe("pendiente");
  });

  it("el entrenador le tiene emparejado → conectado", () => {
    expect(
      estadoDeServicios(
        entrada({ icu: { configured: true, hasToken: false, llegaAlDispositivo: false } }),
      ).intervals,
    ).toBe("conectado");
  });

  it("con permiso OAuth → conectado", () => {
    expect(
      estadoDeServicios(
        entrada({ icu: { configured: false, hasToken: true, llegaAlDispositivo: false } }),
      ).intervals,
    ).toBe("conectado");
  });
});

describe("sinNingunaConexion — el aviso del inicio cuenta solo intervals.icu", () => {
  const icuVacio = { configured: false, hasToken: false, llegaAlDispositivo: false };
  it("nada conectado → true", () => {
    expect(sinNingunaConexion({ icu: icuVacio })).toBe(true);
  });
  it("emparejado por su entrenador → false", () => {
    expect(sinNingunaConexion({ icu: { ...icuVacio, configured: true } })).toBe(false);
  });
  it("con permiso OAuth → false", () => {
    expect(sinNingunaConexion({ icu: { ...icuVacio, hasToken: true } })).toBe(false);
  });
});

describe("parsearMarcados", () => {
  it("vacío o roto → conjunto vacío", () => {
    expect(parsearMarcados(null).size).toBe(0);
    expect(parsearMarcados("{no es json").size).toBe(0);
    expect(parsearMarcados('{"a":1}').size).toBe(0);
  });
  it("filtra ids desconocidos — también el del paso retirado que el navegador pueda tener guardado", () => {
    expect([...parsearMarcados('["strava","inventado","icu-reloj"]')]).toEqual(["icu-reloj"]);
  });
});
