import { describe, it, expect, vi } from "vitest";

import {
  capturarClimaDeActividad,
  type ActividadParaCapturaClima,
  type DependenciasClima,
} from "./weather-capture";

/**
 * Tests de `capturarClimaDeActividad`.
 *
 * `lib/meteo/` (de donde salen las funciones reales `obtenerCondicionEn` y
 * `calcularWbgt`) lo construye otro agente en paralelo y puede no existir
 * todavía en disco. Por diseño (ver la cabecera de weather-capture.ts) eso no
 * bloquea estos tests: las dependencias se INYECTAN como dobles de prueba con
 * la misma forma que el contrato documentado, sin importar nada de
 * `lib/meteo/` en tiempo de ejecución.
 */

// Caso conocido de la especificación de Google para el punto de ruta:
// "_p~iF~ps|U..." decodifica a (38.5, -120.2) como primer punto.
const POLILINEA_SPEC_GOOGLE = "_p~iF~ps|U_ulLnnqC_mqNvxq`@";

function actividad(overrides: Partial<ActividadParaCapturaClima> = {}): ActividadParaCapturaClima {
  return {
    id: 42,
    athleteId: "athlete-1",
    mapPolyline: POLILINEA_SPEC_GOOGLE,
    startDateLocal: "2026-08-10T07:30:00",
    weatherActual: null,
    ...overrides,
  };
}

const CONDICION_FAKE = {
  temperaturaC: 24.3,
  humedadPct: 55,
  puntoRocioC: 15,
  vientoKmh: 10,
  vientoDirGrados: 180,
  rachaKmh: 18,
  radiacionGlobalWm2: 400,
  radiacionDirectaWm2: 300,
  radiacionDifusaWm2: 100,
  presionHpa: 1013,
  nubosidadPct: 20,
  capturadoEn: "2026-08-10T07:30:00Z",
  modelo: "test-model",
};

const WBGT_FAKE = {
  wbgtC: 22.1,
  metodo: "liljegren" as const,
  confianza: "alta" as const,
  motivoConfianza: null,
};

/** Doble de prueba con éxito por defecto; cada test sobreescribe lo que necesite. */
function depsOk(overrides: Partial<DependenciasClima> = {}): DependenciasClima {
  return {
    obtenerCondicionEn: vi.fn(async () => ({ ok: true as const, condicion: CONDICION_FAKE })),
    calcularWbgt: vi.fn(() => WBGT_FAKE),
    ...overrides,
  };
}

/** Doble de prueba del cliente Supabase: solo la cadena que usa este módulo. */
function makeSupabase(resultado: { data: unknown; error: unknown }) {
  const select = vi.fn(async () => resultado);
  const eqAthlete = vi.fn(() => ({ select }));
  const eqId = vi.fn(() => ({ eq: eqAthlete }));
  const update = vi.fn(() => ({ eq: eqId }));
  const from = vi.fn(() => ({ update }));
  const supabase = { from } as unknown as Parameters<typeof capturarClimaDeActividad>[0];
  return { supabase, from, update, eqId, eqAthlete, select };
}

describe("capturarClimaDeActividad — idempotencia", () => {
  it("no vuelve a pedir clima si la actividad ya lo tenía", async () => {
    const deps = depsOk();
    const { supabase, from } = makeSupabase({ data: [{ id: 42 }], error: null });

    const resultado = await capturarClimaDeActividad(
      supabase,
      actividad({ weatherActual: { condicion: {} } }),
      deps,
    );

    expect(resultado).toEqual({ estado: "ya_tenia" });
    expect(deps.obtenerCondicionEn).not.toHaveBeenCalled();
    expect(from).not.toHaveBeenCalled();
  });
});

describe("capturarClimaDeActividad — sin ruta", () => {
  it("no llama a nada si la actividad no tiene polilínea (rodillo, piscina)", async () => {
    const deps = depsOk();
    const { supabase, from } = makeSupabase({ data: [{ id: 42 }], error: null });

    const resultado = await capturarClimaDeActividad(
      supabase,
      actividad({ mapPolyline: null }),
      deps,
    );

    expect(resultado).toEqual({ estado: "sin_ruta" });
    expect(deps.obtenerCondicionEn).not.toHaveBeenCalled();
    expect(from).not.toHaveBeenCalled();
  });
});

describe("capturarClimaDeActividad — camino de fallo NUNCA lanza", () => {
  it("obtenerCondicionEn que lanza excepción se convierte en resultado 'fallo', no en throw", async () => {
    const deps = depsOk({
      obtenerCondicionEn: vi.fn(async () => {
        throw new Error("red caída");
      }),
    });
    const { supabase } = makeSupabase({ data: [{ id: 42 }], error: null });

    await expect(
      capturarClimaDeActividad(supabase, actividad(), deps),
    ).resolves.toEqual({ estado: "fallo", motivo: "red caída" });
  });

  it("obtenerCondicionEn que responde ok:false se convierte en 'fallo' con el motivo de la respuesta", async () => {
    const deps = depsOk({
      obtenerCondicionEn: vi.fn(async () => ({ ok: false as const, error: "cuota agotada" })),
    });
    const { supabase } = makeSupabase({ data: [{ id: 42 }], error: null });

    const resultado = await capturarClimaDeActividad(supabase, actividad(), deps);
    expect(resultado).toEqual({ estado: "fallo", motivo: "cuota agotada" });
  });

  it("respuesta ok:true con condicion null es 'sin_condicion', DISTINTO de 'fallo' — la consulta funcionó, solo no hay dato", async () => {
    const deps = depsOk({
      obtenerCondicionEn: vi.fn(async () => ({ ok: true as const, condicion: null })),
    });
    const { supabase } = makeSupabase({ data: [{ id: 42 }], error: null });

    const resultado = await capturarClimaDeActividad(supabase, actividad(), deps);
    expect(resultado).toEqual({ estado: "sin_condicion" });
  });

  it("calcularWbgt que lanza excepción se convierte en 'fallo', no en throw", async () => {
    const deps = depsOk({
      calcularWbgt: vi.fn(() => {
        throw new Error("latitud fuera de rango");
      }),
    });
    const { supabase } = makeSupabase({ data: [{ id: 42 }], error: null });

    const resultado = await capturarClimaDeActividad(supabase, actividad(), deps);
    expect(resultado).toEqual({ estado: "fallo", motivo: "latitud fuera de rango" });
  });

  it("error de PostgREST al guardar se convierte en 'fallo', no en throw", async () => {
    const deps = depsOk();
    const { supabase } = makeSupabase({ data: null, error: { message: "permission denied" } });

    const resultado = await capturarClimaDeActividad(supabase, actividad(), deps);
    expect(resultado).toEqual({ estado: "fallo", motivo: "permission denied" });
  });

  it("UPDATE que toca 0 filas (204 silencioso de PostgREST) se cuenta como 'fallo', no como éxito", async () => {
    const deps = depsOk();
    // Ni error ni filas: exactamente el 204-sin-error documentado en
    // manuallyPairActivity / metrics-backfill.
    const { supabase } = makeSupabase({ data: [], error: null });

    const resultado = await capturarClimaDeActividad(supabase, actividad(), deps);
    expect(resultado.estado).toBe("fallo");
  });
});

describe("capturarClimaDeActividad — camino feliz", () => {
  it("captura, calcula WBGT y persiste el registro completo con la coordenada redondeada", async () => {
    const deps = depsOk();
    const { supabase, update, eqId, eqAthlete, select } = makeSupabase({
      data: [{ id: 42 }],
      error: null,
    });

    const resultado = await capturarClimaDeActividad(supabase, actividad(), deps);

    expect(resultado).toEqual({ estado: "capturado" });

    // El punto de la especificación de Google (38.5, -120.2) ya viene con 2
    // decimales exactos — confirma que no se manda nada más preciso.
    expect(deps.obtenerCondicionEn).toHaveBeenCalledWith(
      38.5,
      -120.2,
      "2026-08-10T07:30:00",
    );
    expect(deps.calcularWbgt).toHaveBeenCalledWith(
      CONDICION_FAKE,
      38.5,
      -120.2,
      "2026-08-10T07:30:00",
    );

    expect(update).toHaveBeenCalledWith({
      weather: {
        version: 1,
        condicion: CONDICION_FAKE,
        wbgt: WBGT_FAKE,
        coordenadaCapturada: { lat: 38.5, lon: -120.2 },
        instanteConsultadoIso: "2026-08-10T07:30:00",
      },
    });
    expect(eqId).toHaveBeenCalledWith("id", 42);
    expect(eqAthlete).toHaveBeenCalledWith("athlete_id", "athlete-1");
    expect(select).toHaveBeenCalledWith("id");
  });
});
