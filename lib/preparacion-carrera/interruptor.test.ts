import { describe, expect, it, vi } from "vitest";

import { encendidoEnLaBase, entrenadorDeLaRuta, esRutaDeLaPaginaPublica, puertaAbierta, secretoDePrepararCarrera } from "./interruptor";

const SECRETO = "un-secreto-de-mas-de-24-caracteres";

describe("la puerta de la página pública en el proxy", () => {
  it("las rutas de la página pública", () => {
    for (const r of ["/preparar", "/preparar/borja/maraton-valencia", "/preparar/mis-datos/abc", "/api/preparar/baja/abc"]) expect(esRutaDeLaPaginaPublica(r), r).toBe(true);
    for (const r of ["/preparar-carrera", "/preparar-carrera/nuevo", "/informe-carrera/1", "/", "/api/otra"]) expect(esRutaDeLaPaginaPublica(r), r).toBe(false);
  });

  it("el entrenador solo en `/preparar/<entrenador>/<carrera>` (la ficha no lo es)", () => {
    expect(entrenadorDeLaRuta("/preparar/borja/maraton-valencia")).toBe("borja");
    expect(entrenadorDeLaRuta("/preparar/borja/maraton-valencia/")).toBe("borja");
    // La información completa de su formulario (3-dic) va con su interruptor, como el formulario.
    expect(entrenadorDeLaRuta("/preparar/borja/privacidad")).toBe("borja");
    for (const r of ["/preparar/mis-datos/abc", "/preparar/informe/abc", "/preparar/baja/abc", "/preparar/condiciones", "/preparar/maraton-valencia", "/preparar/mis-datos/abc/descargar", "/api/preparar/baja/abc"]) {
      expect(entrenadorDeLaRuta(r), r).toBeNull();
    }
  });

  it("sin secreto, todo cerrado; con él, el formulario pregunta a la base y lo demás pasa", async () => {
    const si = vi.fn(async () => true);
    const no = vi.fn(async () => false);
    expect(await puertaAbierta("/preparar/borja/maraton-valencia", null, si)).toBe(false);
    expect(await puertaAbierta("/preparar/mis-datos/abc", null, si)).toBe(false);
    expect(await puertaAbierta("/informe-carrera/1", null, si)).toBe(true);
    expect(si).not.toHaveBeenCalled();

    expect(await puertaAbierta("/preparar/borja/maraton-valencia", SECRETO, si)).toBe(true);
    expect(si).toHaveBeenCalledWith("borja", SECRETO);
    expect(await puertaAbierta("/preparar/borja/maraton-valencia", SECRETO, no)).toBe(false);
    expect(await puertaAbierta("/preparar/mis-datos/abc", SECRETO, no)).toBe(true);
    expect(await puertaAbierta("/preparar/condiciones", SECRETO, no)).toBe(true);
    // Una dirección sin forma ni pregunta.
    const llamadas = si.mock.calls.length;
    expect(await puertaAbierta("/preparar/Borja/maraton-valencia", SECRETO, si)).toBe(false);
    expect(si.mock.calls.length).toBe(llamadas);
  });

  it("el secreto: corto o ausente, null", () => {
    expect(secretoDePrepararCarrera({})).toBeNull();
    expect(secretoDePrepararCarrera({ PREPARAR_CARRERA_DB_SECRET: "corto" })).toBeNull();
    expect(secretoDePrepararCarrera({ PREPARAR_CARRERA_DB_SECRET: ` ${SECRETO} ` })).toBe(SECRETO);
  });

  it("la pregunta a la base: la RPC con el secreto; solo `true` abre; cualquier fallo cierra", async () => {
    const env = { NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co/", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon" };
    const pedir = vi.fn(async () => new Response("true", { status: 200 }));
    expect(await encendidoEnLaBase("borja", SECRETO, env, pedir as unknown as typeof fetch)).toBe(true);
    const [url, init] = pedir.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://x.supabase.co/rest/v1/rpc/informe_publico_entrenador");
    expect(JSON.parse(String(init.body))).toEqual({ p_secreto: SECRETO, p_entrenador: "borja" });
    expect(await encendidoEnLaBase("borja", SECRETO, env, (async () => new Response("false")) as unknown as typeof fetch)).toBe(false);
    expect(await encendidoEnLaBase("borja", SECRETO, env, (async () => new Response("{}", { status: 404 })) as unknown as typeof fetch)).toBe(false);
    expect(await encendidoEnLaBase("borja", SECRETO, env, (async () => { throw new Error("red"); }) as unknown as typeof fetch)).toBe(false);
    expect(await encendidoEnLaBase("borja", SECRETO, {}, pedir as unknown as typeof fetch)).toBe(false);
  });
});
