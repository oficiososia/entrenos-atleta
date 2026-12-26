import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";

import { fetchMyGoalEvents } from "./goal-events";

/**
 * `fetchMyGoalEvents`: las carreras de SU grupo ∪ las suyas, en UNA tanda de
 * lecturas (26-dic-2026, SRV-06). Las de grupos se piden sin saber aún el suyo
 * y se filtran aquí: el resultado es el de antes, también para quien además es
 * entrenador, a quien la RLS le deja ver las de todos los grupos que lleva.
 */

const YO = "ath-1";
const MI_GRUPO = "g-1";

interface Fila {
  athlete_id: string | null;
  group_id: string | null;
  carrera_id: string;
  event_date: string;
  [k: string]: unknown;
}

function fila(id: string, de: { atleta?: string; grupo?: string }, event_date: string, mas: Record<string, unknown> = {}): Fila {
  return {
    id,
    athlete_id: de.atleta ?? null,
    group_id: de.grupo ?? null,
    carrera_id: `c-${id}`,
    event_date,
    name: id,
    priority: "B",
    sport: null,
    distance: null,
    notes: null,
    created_by: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    participa: true,
    carreras: null,
    ...mas,
  };
}

const FILAS: Fila[] = [
  fila("grupo-marzo", { grupo: MI_GRUPO }, "2027-03-01"),
  fila("mia-febrero", { atleta: YO }, "2027-02-01"),
  // De otro grupo que también ve porque lo entrena: NO es suya.
  fila("de-otro-grupo", { grupo: "g-2" }, "2027-01-01"),
  fila("grupo-baja", { grupo: MI_GRUPO }, "2027-04-01", { carrera_id: "c-baja" }),
  fila("mi-baja", { atleta: YO }, "2027-04-01", { carrera_id: "c-baja", participa: false }),
  fila("grupo-pasada", { grupo: MI_GRUPO }, "2026-06-01"),
];

/** Un cliente que APLICA los filtros (`eq`, `not … is null`, `gte`) y el orden. */
function cliente(opts: { grupo?: string | null; falla?: "propias" | "grupos" } = {}) {
  const pedidas: string[] = [];
  let enVuelo = 0;
  let tandas = 0;
  const responder = async <T,>(valor: T): Promise<T> => {
    if (enVuelo++ === 0) tandas++;
    await new Promise((r) => setTimeout(r, 1));
    enVuelo--;
    return valor;
  };
  const from = (tabla: string) => {
    let filas = [...FILAS];
    let de = "propias";
    const api = {
      select: () => api,
      eq: (c: string, v: unknown) => {
        filas = filas.filter((f) => f[c] === v);
        return api;
      },
      not: (c: string) => {
        de = "grupos";
        filas = filas.filter((f) => f[c] !== null);
        return api;
      },
      gte: (c: string, v: string) => {
        filas = filas.filter((f) => String(f[c]) >= v);
        return api;
      },
      order: (c: string) => {
        filas.sort((a, b) => String(a[c]).localeCompare(String(b[c])));
        return api;
      },
      maybeSingle: () => {
        pedidas.push(tabla);
        const id = opts.grupo === undefined ? MI_GRUPO : opts.grupo;
        return responder({ data: id ? { group_id: id, athlete_groups: { id, name: "Adarraga" } } : null, error: null });
      },
      then: (ok: (v: unknown) => unknown, mal?: (e: unknown) => unknown) => {
        pedidas.push(`${tabla}:${de}`);
        return responder(opts.falla === de ? { data: null, error: { message: "timeout" } } : { data: filas, error: null }).then(ok, mal);
      },
    };
    return api;
  };
  return { supabase: { from } as unknown as SupabaseClient<Database>, pedidas, tandas: () => tandas };
}

const nombres = (e: Awaited<ReturnType<typeof fetchMyGoalEvents>>) => e?.map((x) => [x.name, x.origen, x.grupo]);

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("fetchMyGoalEvents", () => {
  it("las de su grupo y las suyas, por fecha; ni las de otro grupo ni su baja", async () => {
    expect(nombres(await fetchMyGoalEvents(cliente().supabase, YO))).toEqual([
      ["grupo-pasada", "grupo", "Adarraga"],
      ["mia-febrero", "propia", null],
      ["grupo-marzo", "grupo", "Adarraga"],
    ]);
  });

  it("tres lecturas en UNA tanda: las del grupo no esperan a saber cuál es", async () => {
    const c = cliente();
    await fetchMyGoalEvents(c.supabase, YO);
    expect([...c.pedidas].sort()).toEqual([
      "athlete_goal_events:grupos",
      "athlete_goal_events:propias",
      "athlete_group_members",
    ]);
    expect(c.tandas()).toBe(1);
  });

  it("sin grupo: solo las suyas, aunque la base le deje ver las de otros", async () => {
    expect(nombres(await fetchMyGoalEvents(cliente({ grupo: null }).supabase, YO))).toEqual([["mia-febrero", "propia", null]]);
  });

  it("`futureOnly` vale para las dos listas", async () => {
    const e = await fetchMyGoalEvents(cliente().supabase, YO, { futureOnly: true, todayIso: "2027-02-15" });
    expect(e?.map((x) => x.name)).toEqual(["grupo-marzo"]);
  });

  it("si fallan las del grupo, se ven las suyas; si fallan las suyas, `null`", async () => {
    expect(nombres(await fetchMyGoalEvents(cliente({ falla: "grupos" }).supabase, YO))).toEqual([["mia-febrero", "propia", null]]);
    expect(await fetchMyGoalEvents(cliente({ falla: "propias" }).supabase, YO)).toBeNull();
  });
});
