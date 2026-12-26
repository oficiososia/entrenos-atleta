import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

import { fetchMyGoalEvents } from "@/lib/athlete/goal-events";
import { leerPertenenciaAGrupo } from "@/lib/athlete/dias-horas-del-grupo";
import { fetchCurrentMicrocycleTarget } from "@/lib/athlete/microcycle";
import type { Database } from "@/lib/database.types";

import { leerBloqueDeHoy } from "./bloque-de-hoy-servidor";

/**
 * «Hoy» mira dos veces el microciclo de la semana (el objetivo y el bloque del
 * título) y dos veces la pertenencia a su grupo (días y horas, y carreras).
 * Next funde en UNA consulta las GET idénticas de un render: aquí se comprueba,
 * con el cliente de Supabase de verdad y una red falsa, que la dirección que
 * sale es la misma LETRA A LETRA (26-dic-2026, BD-04). Y que cada uno sigue
 * diciendo lo suyo.
 */

const MICRO = {
  id: "m-1",
  week_start: "2026-12-21",
  target_tss: 420,
  microcycle_type: "impact",
  mesocycles: {
    start_date: "2026-12-14",
    end_date: "2027-01-03",
    periodization_id: "p-1",
    training_phases: { name: "Específico" },
    periodizations: { athlete_id: "ath-1" },
  },
};
const PERTENENCIA = { dias_horas_propios: true, athlete_groups: { id: "g-1", name: "Adarraga" } };

/** El cliente real con una red que apunta cada dirección y contesta lo que toca. */
function clienteConRed() {
  const pedidas: string[] = [];
  const red = async (url: string | URL | Request, init?: RequestInit) => {
    const u = new URL(url instanceof Request ? url.url : url);
    const tabla = u.pathname.split("/").pop()!;
    pedidas.push(`${init?.method ?? "GET"} ${u.pathname}${u.search}`);
    if (tabla === "mesocycles") return new Response(null, { status: 200, headers: { "content-range": "*/3" } });
    const cuerpo = tabla === "microcycles" ? [MICRO] : tabla === "athlete_group_members" ? [PERTENENCIA] : [];
    return new Response(JSON.stringify(cuerpo), { status: 200, headers: { "content-type": "application/json" } });
  };
  const supabase = createClient("http://127.0.0.1:1", "clave-falsa", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: red as typeof fetch },
  }) as unknown as SupabaseClient<Database>;
  return { supabase, de: (tabla: string) => pedidas.filter((p) => p.includes(`/${tabla}?`)) };
}

describe("«Hoy»: dos miradas, una consulta", () => {
  it("el microciclo de la semana: la misma dirección, y cada uno su dato", async () => {
    const { supabase, de } = clienteConRed();
    const objetivo = await fetchCurrentMicrocycleTarget(supabase, "ath-1", "2026-12-21");
    const bloque = await leerBloqueDeHoy(supabase, "ath-1", "2026-12-21");

    expect(de("microcycles")).toHaveLength(2);
    expect(new Set(de("microcycles")).size).toBe(1);
    expect(objetivo).toEqual({ targetTss: 420, microcycleId: "m-1", mesocycleLabel: "Específico", weekStart: "2026-12-21" });
    expect(bloque).toMatchObject({ numero: 4, fase: "Específico", semana: 2, semanas: 3 });
  });

  it("la pertenencia al grupo: la misma dirección, y cada uno su dato", async () => {
    const { supabase, de } = clienteConRed();
    const pertenencia = await leerPertenenciaAGrupo(supabase, "ath-1");
    const carreras = await fetchMyGoalEvents(supabase, "ath-1");

    expect(de("athlete_group_members")).toHaveLength(2);
    expect(new Set(de("athlete_group_members")).size).toBe(1);
    expect(pertenencia).toEqual({ grupo: "Adarraga", diasHorasPropios: true });
    expect(carreras).toEqual([]);
  });
});
