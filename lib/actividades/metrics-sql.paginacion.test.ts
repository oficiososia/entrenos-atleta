/**
 * LA PAGINACIÓN DE LAS CORRECCIONES DEL ENTRENADOR (`leerCargaDelAtleta` →
 * `leerCorreccionesDeCarga`, en `metrics-sql.ts`). PostgREST corta en 1.000
 * filas y la lectura pagina con `range`: si el orden no es total, Postgres
 * devuelve los empates en el orden que quiere en cada página y la siguiente
 * repite o pierde filas. Las correcciones ordenan por `scheduled_date`, que
 * empata en cuanto hay dos el mismo día: sin el desempate por `id`, el PMC del
 * atleta contaría correcciones dos veces o ninguna, y su CTL ya no sería el
 * del entrenador. El mismo caso que `leer.test.ts` fija para las actividades.
 *
 * Fichero propio de esta app, aparte de `metrics-sql.test.ts` (ESPEJO
 * idéntico): este caso no está en entrenos-online.
 */
import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { leerCargaDelAtleta } from "@/lib/actividades/metrics-sql";

const ATLETA = "atleta-1";

/**
 * Un PostgREST falso que hace lo que hace Postgres: ordena por las columnas
 * pedidas, devuelve los empates en un orden distinto en cada consulta y corta
 * en `range`. Solo `workout_assignments` tiene filas (las correcciones); las
 * tablas de actividades salen vacías.
 */
function clienteConEmpates(correcciones: Array<Record<string, unknown>>) {
  let consulta = 0;
  function from(tabla: string) {
    const orden: Array<{ col: string; asc: boolean }> = [];
    let rango: [number, number] | null = null;
    const api = {
      select: () => api,
      in: () => api,
      eq: () => api,
      not: () => api,
      gte: () => api,
      lte: () => api,
      limit: () => api,
      order(col: string, o: { ascending: boolean }) {
        orden.push({ col, asc: o.ascending });
        return api;
      },
      range(d: number, h: number) {
        rango = [d, h];
        return api;
      },
      then(ok?: (v: unknown) => unknown, ko?: (e: unknown) => unknown) {
        const filas = tabla === "workout_assignments" ? [...correcciones] : [];
        consulta += 1;
        // El orden de los empates: un barajado distinto en cada consulta.
        const azar = new Map(filas.map((f, i) => [f, ((i + 1) * 7919 * consulta) % 104729]));
        filas.sort((a, b) => {
          for (const { col, asc } of orden) {
            const x = String(a[col]);
            const y = String(b[col]);
            if (x !== y) return (x < y ? -1 : 1) * (asc ? 1 : -1);
          }
          return azar.get(a)! - azar.get(b)!;
        });
        const data = rango ? filas.slice(rango[0], rango[1] + 1) : filas;
        return Promise.resolve({ data, error: null }).then(ok, ko);
      },
    };
    return api;
  }
  return { from } as unknown as SupabaseClient<Database>;
}

describe("leerCargaDelAtleta — las correcciones paginan sin repetir ni perder filas", () => {
  it("1.500 correcciones el mismo día: salen las 1.500, cada una una vez", async () => {
    const correcciones = Array.from({ length: 1500 }, (_, i) => ({
      id: `${String(i).padStart(8, "0")}-0000-0000-0000-000000000000`,
      scheduled_date: "2025-03-01",
      actual_tss: 40,
      workouts: { workout_blocks: { discipline_id: 3 } },
      microcycles: { mesocycles: { periodizations: { athlete_id: ATLETA } } },
    }));
    const carga = await leerCargaDelAtleta(clienteConEmpates(correcciones), ATLETA, "2025-01-01");
    expect(carga).not.toBeNull();
    const ids = carga!.correcciones.map((c) => c.assignment_id);
    expect(new Set(ids).size).toBe(1500);
    expect(ids).toHaveLength(1500);
  });
});
