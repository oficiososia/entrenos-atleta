/**
 * `leerMisDatos`: PostgREST corta en 1000 filas sin avisar, también en las
 * RPC. Las secciones que van por RPC (aplausos, comentarios, insignias) se
 * piden ordenadas y por páginas con `.range()` hasta que llega una incompleta.
 * Base simulada: cada consulta guarda su orden y su rango y devuelve el trozo.
 */
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

import type { Athlete } from "@/lib/auth";
import { FILAS_POR_PAGINA } from "@/lib/rgpd/mis-datos";
import { leerMisDatos } from "@/lib/rgpd/mis-datos-queries";

type Llamada = { nombre: string; orden: string[]; rango: [number, number] | null };

function baseSimulada(filasPor: Record<string, number>) {
  const llamadas: Llamada[] = [];
  const builder = (nombre: string) => {
    const ll: Llamada = { nombre, orden: [], rango: null };
    llamadas.push(ll);
    const total = filasPor[nombre] ?? 0;
    const todas = Array.from({ length: total }, (_, i) => ({ id: `${nombre}-${i}`, creado_en: `t${i}` }));
    const resolver = () => {
      // Como PostgREST: sin rango, como mucho 1000.
      const [a, b] = ll.rango ?? [0, FILAS_POR_PAGINA - 1];
      return { data: todas.slice(a, Math.min(b + 1, a + FILAS_POR_PAGINA)), error: null };
    };
    const q = {
      select: () => q,
      eq: () => q,
      in: () => q,
      order: (c: string) => {
        ll.orden.push(c);
        return q;
      },
      range: (a: number, b: number) => {
        ll.rango = [a, b];
        return q;
      },
      then: (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) => Promise.resolve(resolver()).then(ok, ko),
    };
    return q;
  };
  const supabase = {
    from: (t: string) => builder(t),
    rpc: (fn: string) => builder(fn),
  } as unknown as SupabaseClient;
  return { supabase, llamadas };
}

const ATLETA = { id: "a1" } as unknown as Athlete;
const USUARIO = { id: "u1", email: "a@b.es", created_at: "2026-01-01", last_sign_in_at: null } as unknown as User;

describe("leerMisDatos (paginación de las RPC)", () => {
  it("2.500 comentarios y 1.200 aplausos salen enteros, sin aviso de incompleto", async () => {
    const { supabase, llamadas } = baseSimulada({ grupo_mis_comentarios: 2500, grupo_mis_aplausos: 1200 });
    const d = await leerMisDatos(supabase, ATLETA, USUARIO, new Date("2026-11-02T12:00:00Z"));
    expect(d.secciones.grupo_comentarios_escritos!.filas).toHaveLength(2500);
    expect(d.secciones.grupo_aplausos_dados!.filas).toHaveLength(1200);
    expect(d.incompletos).toEqual([]);

    const com = llamadas.filter((l) => l.nombre === "grupo_mis_comentarios");
    expect(com.map((l) => l.rango)).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
    // Orden estable en cada página: si no, las páginas podrían solaparse.
    expect(com.every((l) => l.orden.join(",") === "creado_en,id")).toBe(true);
    const apl = llamadas.filter((l) => l.nombre === "grupo_mis_aplausos");
    expect(apl).toHaveLength(2);
    expect(apl[0]!.orden[0]).toBe("creado_en");
  });

  it("exactamente 1.000 insignias: pide la página siguiente (vacía) y no avisa", async () => {
    const { supabase, llamadas } = baseSimulada({ grupo_insignias_de: 1000 });
    const d = await leerMisDatos(supabase, ATLETA, USUARIO, new Date());
    expect(d.secciones.grupo_insignias!.filas).toHaveLength(1000);
    expect(llamadas.filter((l) => l.nombre === "grupo_insignias_de").map((l) => l.rango)).toEqual([
      [0, 999],
      [1000, 1999],
    ]);
    expect(d.incompletos).toEqual([]);
  });

  it("una RPC sin orden (icu_status) con 1.000 filas se avisa como incompleta", async () => {
    const { supabase } = baseSimulada({ icu_status: 1000 });
    const d = await leerMisDatos(supabase, ATLETA, USUARIO, new Date());
    expect(d.incompletos.map((i) => i.seccion)).toEqual(["conexion_intervals"]);
  });
});
