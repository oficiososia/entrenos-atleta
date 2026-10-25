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
    icu: { configured: false, hasToken: false, reloj: null },
    oauthIcu: false,
    marcados: new Set<PasoId>(),
    ...over,
  };
}

describe("pasosDeIntegraciones", () => {
  it("sin OAuth: los cuatro pasos de intervals.icu, el envío al reloj justo después de enlazarlo", () => {
    const pasos = pasosDeIntegraciones(entrada());
    expect(pasos.map((p) => p.id)).toEqual(["icu-cuenta", "icu-reloj", "icu-subir", "icu-entrenador"]);
    expect(pasos.every((p) => p.servicio === "intervals")).toBe(true);
    expect(pasos.every((p) => !p.hecho)).toBe(true);
    expect(pasos[3].boton.href).toBe("https://intervals.icu/athletes");
    // El nombre exacto que tiene que buscar en «Add Coach».
    expect(pasos[3].frase).toContain("busca «MiguelBenito Castellanos»");
    expect(pasos[0].boton.externo).toBe(true);
  });

  it("con OAuth: el botón de intervals.icu, y el reloj sigue haciendo falta", () => {
    const pasos = pasosDeIntegraciones(entrada({ oauthIcu: true }));
    expect(pasos.map((p) => p.id)).toEqual(["icu-conectar", "icu-reloj", "icu-subir"]);
    expect(pasos[0].boton.href).toBe("/api/intervals-icu/authorize");
    expect(pasos[0].boton.externo).toBe(false);
  });

  it("el emparejamiento del entrenador detecta la cuenta y el entrenador, no el reloj", () => {
    const pasos = pasosDeIntegraciones(
      entrada({ icu: { configured: true, hasToken: false, reloj: null } }),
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

describe("el envío de entrenos al reloj («Upload planned workouts»)", () => {
  const icu = (reloj: EntradaIntegraciones["icu"]["reloj"]) => ({ configured: true, hasToken: false, reloj });
  const por = (e: EntradaIntegraciones) => Object.fromEntries(pasosDeIntegraciones(e).map((p) => [p.id, p]));

  it("Garmin solo para actividades (el caso del 24-oct): el reloj está enlazado pero el envío NO", () => {
    const p = por(entrada({ icu: icu("garmin-sin-entrenos") }));
    expect(p["icu-reloj"].detectado).toBe(true);
    expect(p["icu-subir"]).toMatchObject({ detectado: false, hecho: false });
    expect(p["icu-subir"].frase).toContain("solo está enlazado para traer actividades");
    expect(p["icu-subir"].frase).toContain("«Upload planned workouts»");
    expect(p["icu-subir"].boton.href).toBe("https://intervals.icu/settings");
  });

  it("y es el paso en el que se queda el asistente", () => {
    const pasos = pasosDeIntegraciones(entrada({ icu: icu("garmin-sin-entrenos"), marcados: new Set(["icu-cuenta"]) }));
    expect(pasos[indicePasoActual(pasos)].id).toBe("icu-subir");
  });

  it("lo comprobado manda: su «Ya lo he activado» no vale si la foto dice que no recibe", () => {
    const p = por(entrada({ icu: icu("garmin-sin-entrenos"), marcados: new Set(["icu-subir"]) }));
    expect(p["icu-subir"]).toMatchObject({ marcado: false, hecho: false });
    const sinReloj = por(entrada({ icu: icu("sin-reloj"), marcados: new Set(["icu-subir"]) }));
    expect(sinReloj["icu-subir"].hecho).toBe(false);
  });

  it("sin comprobar nunca, lo marcado vale (no hay con qué contrastarlo)", () => {
    const p = por(entrada({ icu: icu(null), marcados: new Set(["icu-subir"]) }));
    expect(p["icu-subir"]).toMatchObject({ marcado: true, hecho: true, detectado: false });
  });

  it("solo queda hecho de verdad cuando su reloj recibe el plan", () => {
    const p = por(entrada({ icu: icu("recibe") }));
    expect(p["icu-subir"]).toMatchObject({ detectado: true, hecho: true });
    expect(p["icu-subir"].frase).toContain("COROS, Wahoo o Suunto");
  });

  it("sin reloj enlazado, ni el reloj ni el envío están detectados", () => {
    const p = por(entrada({ icu: icu("sin-reloj") }));
    expect(p["icu-reloj"].detectado).toBe(false);
    expect(p["icu-subir"].detectado).toBe(false);
  });

  it("parsearMarcados reconoce el paso nuevo", () => {
    expect([...parsearMarcados('["icu-subir"]')]).toEqual(["icu-subir"]);
  });
});

describe("indicePasoActual", () => {
  it("el primero sin hacer", () => {
    const pasos = pasosDeIntegraciones(entrada({ marcados: new Set(["icu-cuenta"]) }));
    expect(indicePasoActual(pasos)).toBe(1);
  });

  it("todo hecho → longitud (pantalla de «listo»)", () => {
    const pasos = pasosDeIntegraciones(
      entrada({ icu: { configured: true, hasToken: false, reloj: "recibe" } }),
    );
    expect(indicePasoActual(pasos)).toBe(pasos.length);
  });

  it("con OAuth, dar el permiso lleva al reloj; con el reloj recibiendo, termina", () => {
    const sinReloj = pasosDeIntegraciones(
      entrada({ oauthIcu: true, icu: { configured: false, hasToken: true, reloj: null } }),
    );
    expect(sinReloj[indicePasoActual(sinReloj)].id).toBe("icu-reloj");
    const conReloj = pasosDeIntegraciones(
      entrada({ oauthIcu: true, icu: { configured: false, hasToken: true, reloj: "recibe" } }),
    );
    expect(indicePasoActual(conReloj)).toBe(conReloj.length);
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
        entrada({ icu: { configured: true, hasToken: false, reloj: null } }),
      ).intervals,
    ).toBe("conectado");
  });

  it("con permiso OAuth → conectado", () => {
    expect(
      estadoDeServicios(
        entrada({ icu: { configured: false, hasToken: true, reloj: null } }),
      ).intervals,
    ).toBe("conectado");
  });
});

describe("sinNingunaConexion — el aviso del inicio cuenta solo intervals.icu", () => {
  const icuVacio = { configured: false, hasToken: false, reloj: null };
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
