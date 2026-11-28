/**
 * `paginasDeSeccion` / `fuenteDeMisDatos`: PostgREST corta en 1000 filas sin
 * avisar, también en las RPC. Cada sección se pide ordenada y por páginas con
 * `.range()` hasta que llega una incompleta, UNA consulta a la vez; las
 * privadas, por `rgpd_mis_datos_privados(tabla, desde, cuántas)`.
 * Base simulada: cada consulta guarda su orden y su rango y devuelve el trozo.
 */
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

import type { Athlete } from "@/lib/auth";
import { FILAS_POR_PAGINA, SECCIONES_DE_MIS_DATOS, type SeccionDeMisDatos } from "@/lib/rgpd/mis-datos";
import { fuenteDeMisDatos, paginasDeSeccion } from "@/lib/rgpd/mis-datos-queries";

type Llamada = { nombre: string; args?: Record<string, unknown>; orden: string[]; rango: [number, number] | null; en?: [string, unknown] };

function baseSimulada(filasPor: Record<string, number>, errores: Record<string, { code: string; message: string }> = {}) {
  const llamadas: Llamada[] = [];
  let enVuelo = 0;
  let maxEnVuelo = 0;
  const builder = (nombre: string, args?: Record<string, unknown>) => {
    const ll: Llamada = { nombre, args, orden: [], rango: null };
    llamadas.push(ll);
    const clave = nombre === "rgpd_mis_datos_privados" ? `privada:${String(args?.p_tabla)}` : nombre;
    const total = filasPor[clave] ?? 0;
    const todas = Array.from({ length: total }, (_, i) => ({ id: `${clave}-${i}`, creado_en: `t${i}`, attachment_path: `a1/${i}.jpg` }));
    const resolver = async () => {
      enVuelo++;
      maxEnVuelo = Math.max(maxEnVuelo, enVuelo);
      await Promise.resolve();
      enVuelo--;
      if (errores[clave]) return { data: null, error: errores[clave] };
      if (nombre === "rgpd_mis_datos_privados") {
        const desde = Number(args?.p_desde);
        return { data: todas.slice(desde, desde + Number(args?.p_cuantas)), error: null };
      }
      // Como PostgREST: sin rango, como mucho 1000.
      const [a, b] = ll.rango ?? [0, FILAS_POR_PAGINA - 1];
      return { data: todas.slice(a, Math.min(b + 1, a + FILAS_POR_PAGINA)), error: null };
    };
    const q = {
      select: () => q,
      eq: () => q,
      in: (c: string, v: unknown) => {
        ll.en = [c, v];
        return q;
      },
      not: () => q,
      order: (c: string) => {
        ll.orden.push(c);
        return q;
      },
      range: (a: number, b: number) => {
        ll.rango = [a, b];
        return q;
      },
      then: (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) => resolver().then(ok, ko),
    };
    return q;
  };
  const supabase = {
    from: (t: string) => builder(t),
    rpc: (fn: string, args?: Record<string, unknown>) => builder(fn, args),
    storage: {
      from: () => ({
        createSignedUrls: async (rutas: string[]) => ({
          data: rutas.map((p) => ({ path: p, signedUrl: `https://firmado/${p}` })),
          error: null,
        }),
      }),
    },
  } as unknown as SupabaseClient;
  return { supabase, llamadas, maxEnVuelo: () => maxEnVuelo };
}

const ATLETA = { id: "a1" } as unknown as Athlete;
const USUARIO = { id: "u1", email: "a@b.es", created_at: "2026-01-01", last_sign_in_at: null } as unknown as User;
const seccion = (clave: string) => SECCIONES_DE_MIS_DATOS.find((s) => s.clave === clave)!;

async function leer(supabase: SupabaseClient, s: SeccionDeMisDatos) {
  const it = paginasDeSeccion(supabase, s, ATLETA.id, async () => [ATLETA.id]);
  const paginas: Record<string, unknown>[][] = [];
  for (;;) {
    const r = await it.next();
    if (r.done) return { paginas, fin: r.value };
    paginas.push(r.value);
  }
}

describe("paginasDeSeccion", () => {
  it("2.500 comentarios salen enteros, en 3 páginas ordenadas y estables", async () => {
    const { supabase, llamadas } = baseSimulada({ grupo_mis_comentarios: 2500 });
    const { paginas, fin } = await leer(supabase, seccion("grupo_comentarios_escritos"));
    expect(paginas.flat()).toHaveLength(2500);
    expect(fin).toEqual({});
    expect(llamadas.map((l) => l.rango)).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
    expect(llamadas.every((l) => l.orden.join(",") === "creado_en,id")).toBe(true);
  });

  it("exactamente 1.000 insignias: pide la página siguiente (vacía) y no avisa", async () => {
    const { supabase, llamadas } = baseSimulada({ grupo_insignias_de: 1000 });
    const { paginas, fin } = await leer(supabase, seccion("grupo_insignias"));
    expect(paginas.flat()).toHaveLength(1000);
    expect(fin).toEqual({});
    expect(llamadas.map((l) => l.rango)).toEqual([
      [0, 999],
      [1000, 1999],
    ]);
  });

  it("una RPC sin orden (icu_status) con 1.000 filas se avisa como llena", async () => {
    const { supabase } = baseSimulada({ icu_status: 1000 });
    expect((await leer(supabase, seccion("conexion_intervals"))).fin).toEqual({ llena: true });
  });

  it("las series de las actividades: páginas pequeñas (12 actividades → 3 páginas de 5)", async () => {
    const { supabase, llamadas } = baseSimulada({ intervals_activity_details: 12 });
    const { paginas } = await leer(supabase, seccion("series_de_actividades_intervals"));
    expect(paginas.map((p) => p.length)).toEqual([5, 5, 2]);
    expect(llamadas.map((l) => l.rango)).toEqual([
      [0, 4],
      [5, 9],
      [10, 14],
    ]);
    expect(llamadas[0]!.orden).toEqual(["activity_id"]);
  });

  it("una tabla privada va por rgpd_mis_datos_privados, por páginas", async () => {
    const { supabase, llamadas } = baseSimulada({ "privada:athlete_injuries": 1500 });
    const { paginas } = await leer(supabase, seccion("lesiones"));
    expect(paginas.flat()).toHaveLength(1500);
    expect(llamadas.map((l) => [l.nombre, l.args])).toEqual([
      ["rgpd_mis_datos_privados", { p_tabla: "athlete_injuries", p_desde: 0, p_cuantas: 1000 }],
      ["rgpd_mis_datos_privados", { p_tabla: "athlete_injuries", p_desde: 1000, p_cuantas: 1000 }],
    ]);
  });

  it("sin la migración, la RPC privada no existe: «aún no activada», no vacío", async () => {
    const { supabase } = baseSimulada({}, { "privada:athlete_injuries": { code: "PGRST202", message: "no existe" } });
    const { paginas, fin } = await leer(supabase, seccion("lesiones"));
    expect(paginas).toEqual([]);
    expect(fin.error).toMatch(/aún no está activada/);
  });
});

describe("el chat de «Preparar carrera» (chat_carrera_mensajes)", () => {
  it("sale con lo de TODAS sus fichas, por páginas estables", async () => {
    const { supabase, llamadas } = baseSimulada({ chat_carrera_mensajes: 3 });
    const it = paginasDeSeccion(supabase, seccion("chat_de_carrera"), ATLETA.id, async () => ["a1", "a2"]);
    const paginas: unknown[][] = [];
    for (let r = await it.next(); !r.done; r = await it.next()) paginas.push(r.value);
    expect(paginas.flat()).toHaveLength(3);
    expect(llamadas[0]).toMatchObject({ nombre: "chat_carrera_mensajes", orden: ["created_at", "id"], en: ["athlete_id", ["a1", "a2"]] });
  });

  it("sin la migración (la tabla aún no existe): no hay nada que dar, sin error", async () => {
    const { supabase } = baseSimulada({}, { chat_carrera_mensajes: { code: "PGRST205", message: "Could not find the table 'public.chat_carrera_mensajes'" } });
    const { paginas, fin } = await leer(supabase, seccion("chat_de_carrera"));
    expect(paginas).toEqual([]);
    expect(fin).toEqual({});
  });

  it("otro fallo sí va a `incompletos`", async () => {
    const { supabase } = baseSimulada({}, { chat_carrera_mensajes: { code: "42501", message: "permission denied" } });
    expect((await leer(supabase, seccion("chat_de_carrera"))).fin.error).toMatch(/42501/);
  });
});

describe("fuenteDeMisDatos", () => {
  it("las secciones se leen UNA A UNA (nunca dos consultas a la vez) y los adjuntos salen firmados", async () => {
    const { supabase, maxEnVuelo } = baseSimulada({ intervals_activity_details: 7, coach_athlete_messages: 3 });
    const f = fuenteDeMisDatos(supabase, ATLETA, USUARIO, new Date("2026-11-10T10:00:00Z"));
    const { trozosDeMisDatos } = await import("@/lib/rgpd/mis-datos");
    let texto = "";
    for await (const t of trozosDeMisDatos(f)) texto += t;
    const doc = JSON.parse(texto);
    expect(doc.secciones.series_de_actividades_intervals.filas).toHaveLength(7);
    expect(maxEnVuelo()).toBe(1);
    expect(doc.ficheros).toHaveLength(3);
    expect(doc.ficheros[0].enlace).toMatch(/^https:\/\/firmado\//);
  });
});
