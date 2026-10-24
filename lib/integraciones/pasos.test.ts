import { describe, expect, it } from "vitest";

import {
  destinoVueltaStrava,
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
    strava: { connected: false },
    icu: { configured: false, hasToken: false, llegaAlDispositivo: false },
    oauthIcu: false,
    marcados: new Set<PasoId>(),
    ...over,
  };
}

describe("pasosDeIntegraciones", () => {
  it("sin OAuth: los tres pasos de intervals.icu y luego Strava", () => {
    const pasos = pasosDeIntegraciones(entrada());
    expect(pasos.map((p) => p.id)).toEqual([
      "icu-cuenta",
      "icu-reloj",
      "icu-entrenador",
      "strava",
    ]);
    expect(pasos.every((p) => !p.hecho)).toBe(true);
    expect(pasos[2].boton.href).toBe("https://intervals.icu/athletes");
    expect(pasos[0].boton.externo).toBe(true);
  });

  it("con OAuth: un solo botón de intervals.icu", () => {
    const pasos = pasosDeIntegraciones(entrada({ oauthIcu: true }));
    expect(pasos.map((p) => p.id)).toEqual(["icu-conectar", "strava"]);
    expect(pasos[0].boton.href).toBe("/api/intervals-icu/authorize");
    expect(pasos[0].boton.externo).toBe(false);
  });

  it("Strava vuelve al asistente, no a /strava", () => {
    const strava = pasosDeIntegraciones(entrada()).find((p) => p.id === "strava")!;
    expect(strava.boton.href).toBe("/api/strava/authorize?volver=integraciones");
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

  it("Strava conectado se detecta", () => {
    const strava = pasosDeIntegraciones(entrada({ strava: { connected: true } })).at(-1)!;
    expect(strava.hecho).toBe(true);
    expect(strava.detectado).toBe(true);
  });
});

describe("indicePasoActual", () => {
  it("el primero sin hacer", () => {
    const pasos = pasosDeIntegraciones(entrada({ marcados: new Set(["icu-cuenta"]) }));
    expect(indicePasoActual(pasos)).toBe(1);
  });

  it("todo hecho → longitud (pantalla de «listo»)", () => {
    const pasos = pasosDeIntegraciones(
      entrada({
        strava: { connected: true },
        icu: { configured: true, hasToken: false, llegaAlDispositivo: true },
      }),
    );
    expect(indicePasoActual(pasos)).toBe(pasos.length);
  });
});

describe("estadoDeServicios", () => {
  it("nada → sin conectar los dos", () => {
    expect(estadoDeServicios(entrada())).toEqual({ strava: "no", intervals: "no" });
  });

  it("lectura de Strava fallida → sin comprobar, nunca «no»", () => {
    expect(estadoDeServicios(entrada({ strava: null })).strava).toBe("sin-comprobar");
  });

  it("marcado a mano en intervals → pendiente, no conectado", () => {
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

  it("marcar «Ahora no» en Strava no lo pone pendiente", () => {
    expect(estadoDeServicios(entrada({ marcados: new Set(["strava"]) })).strava).toBe("no");
  });
});

describe("sinNingunaConexion", () => {
  const icuVacio = { configured: false, hasToken: false, llegaAlDispositivo: false };
  it("nada conectado → true", () => {
    expect(sinNingunaConexion({ strava: { connected: false }, icu: icuVacio })).toBe(true);
  });
  it("Strava conectado → false", () => {
    expect(sinNingunaConexion({ strava: { connected: true }, icu: icuVacio })).toBe(false);
  });
  it("lectura fallida → false (no se le insiste por un timeout)", () => {
    expect(sinNingunaConexion({ strava: null, icu: icuVacio })).toBe(false);
  });
  it("emparejado en intervals → false", () => {
    expect(
      sinNingunaConexion({ strava: { connected: false }, icu: { ...icuVacio, configured: true } }),
    ).toBe(false);
  });
});

describe("parsearMarcados", () => {
  it("vacío o roto → conjunto vacío", () => {
    expect(parsearMarcados(null).size).toBe(0);
    expect(parsearMarcados("{no es json").size).toBe(0);
    expect(parsearMarcados('{"a":1}').size).toBe(0);
  });
  it("filtra ids desconocidos", () => {
    expect([...parsearMarcados('["strava","inventado","icu-reloj"]')]).toEqual([
      "strava",
      "icu-reloj",
    ]);
  });
});

describe("destinoVueltaStrava", () => {
  it("solo «integraciones» cambia el destino", () => {
    expect(destinoVueltaStrava("integraciones")).toBe("/integraciones");
    expect(destinoVueltaStrava(undefined)).toBe("/strava");
    expect(destinoVueltaStrava("https://malo.example")).toBe("/strava");
  });
});
