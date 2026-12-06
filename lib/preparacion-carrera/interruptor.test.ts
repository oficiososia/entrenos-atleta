import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { describe, expect, it, vi } from "vitest";

import { config } from "@/proxy";

import { encendidoEnLaBase, entrenadorDeLaRuta, esRutaDeLaPaginaPublica, puertaAbierta, rutaDeMuestraAbierta, secretoDePrepararCarrera } from "./interruptor";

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
    for (const r of ["/preparar/mis-datos/abc", "/preparar/informe/abc", "/preparar/baja/abc", "/preparar/condiciones", "/preparar/maraton-valencia", "/preparar/mis-datos/abc/descargar", "/api/preparar/baja/abc", "/preparar/guia/borja", "/preparar/guia/borja/opengraph-image", "/preparar/guia/borja/media-sevilla"]) {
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
    expect(await puertaAbierta(`/preparar/mis-datos/${"a".repeat(64)}`, SECRETO, no)).toBe(true);
    expect(await puertaAbierta("/preparar/condiciones", SECRETO, no)).toBe(true);
    // Una dirección sin forma ni pregunta.
    const llamadas = si.mock.calls.length;
    expect(await puertaAbierta("/preparar/Borja/maraton-valencia", SECRETO, si)).toBe(false);
    expect(si.mock.calls.length).toBe(llamadas);
  });

  it("(56) la guía pública: con el secreto y la forma pasa SIN preguntar a la base; lo demás bajo /preparar/guia, 404", async () => {
    const si = vi.fn(async () => true);
    expect(await puertaAbierta("/preparar/guia/borja/media-sevilla", SECRETO, si)).toBe(true);
    expect(await puertaAbierta("/preparar/guia/borja/media-sevilla/", SECRETO, si)).toBe(true);
    expect(await puertaAbierta("/preparar/guia/borja/media-sevilla", null, si)).toBe(false);
    for (const r of ["/preparar/guia", "/preparar/guia/", "/preparar/guia/borja", "/preparar/guia/Borja/media-sevilla", "/preparar/guia/borja/media.sevilla.png", "/preparar/guia/borja/media-sevilla/a4.pdf", "/preparar/guia/borja/media-sevilla/opengraph-image/x"]) {
      expect(await puertaAbierta(r, SECRETO, si), r).toBe(false);
    }
    expect(si).not.toHaveBeenCalled();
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

// Batería de seguridad del 3-dic (entrenos-online/docs/qa/BATERIA-SEGURIDAD-2026-12.md, NX-01 y NX-02).
describe("404 de verdad, no un 404 blando con 200", () => {
  const F = "a".repeat(64);

  it("NX-01 · el proxy corre también en lo de /preparar y de muestra con extensión (.png, .txt…)", () => {
    for (const url of ["/preparar/borja/no-existe-xx.png", `/preparar/mis-datos/${F}.png`, `/preparar/informe/${F}.txt`, `/api/preparar/baja/${F}.xml`, "/formulario-de-muestra/x.png", "/enlace-de-muestra/listo.svg"]) {
      expect(unstable_doesMiddlewareMatch({ config, url }), url).toBe(true);
    }
    expect(unstable_doesMiddlewareMatch({ config, url: "/icon.svg" })).toBe(false);
    expect(unstable_doesMiddlewareMatch({ config, url: "/_next/static/chunks/x.js" })).toBe(false);
  });

  it("NX-01 · lo que no tiene la forma de una página de /preparar es 404 sin preguntar a la base", async () => {
    const si = vi.fn(async () => true);
    for (const r of [
      "/preparar",
      "/preparar/",
      "/preparar/borja/no-existe-xx.png",
      "/preparar/borja/maraton-valencia.png",
      `/preparar/mis-datos/${F}.png`,
      "/preparar/mis-datos/abc",
      `/preparar/informe/${F}.txt`,
      `/preparar/baja/${F.toUpperCase()}`,
      `/preparar/informe/${F}/descargar`,
      "/preparar/x/y/z",
      "/preparar/maraton-valencia",
      `/api/preparar/baja/${F}.png`,
      "/api/preparar",
      "/preparar/condiciones.txt",
      "/preparar/borja/maraton-valencia/historia.jpg",
      "/preparar/borja/maraton-valencia/opengraph-image/x",
    ]) {
      expect(await puertaAbierta(r, SECRETO, si), r).toBe(false);
    }
    expect(si).not.toHaveBeenCalled();
    for (const r of [`/preparar/mis-datos/${F}`, `/preparar/mis-datos/${F}/`, `/preparar/mis-datos/${F}/descargar`, `/preparar/mis-datos/${F}/dia.png`, `/preparar/mis-datos/${F}/datos`, `/preparar/informe/${F}`, `/preparar/baja/${F}`, `/api/preparar/baja/${F}`, "/preparar/condiciones", "/preparar/borrado", "/preparar/borja/privacidad", "/preparar/borja/maraton-valencia", "/preparar/borja/maraton-valencia/opengraph-image", "/preparar/borja/maraton-valencia/historia.png"]) {
      expect(await puertaAbierta(r, SECRETO, si), r).toBe(true);
    }
  });

  it("el carrusel de Instagram (carrusel/1.png…4.png): la puerta del formulario (pregunta a la base); otra forma, 404 sin preguntar", async () => {
    const si = vi.fn(async () => true);
    const no = vi.fn(async () => false);
    for (const n of [1, 2, 3, 4]) {
      const r = `/preparar/borja/media-sevilla/carrusel/${n}.png`;
      expect(entrenadorDeLaRuta(r), r).toBe("borja");
      expect(await puertaAbierta(r, SECRETO, si), r).toBe(true);
      expect(await puertaAbierta(r, SECRETO, no), r).toBe(false);
      expect(await puertaAbierta(r, null, si), r).toBe(false);
      expect(unstable_doesMiddlewareMatch({ config, url: r }), r).toBe(true);
    }
    const llamadas = si.mock.calls.length;
    for (const r of ["/preparar/borja/media-sevilla/carrusel", "/preparar/borja/media-sevilla/carrusel/0.png", "/preparar/borja/media-sevilla/carrusel/5.png", "/preparar/borja/media-sevilla/carrusel/1.jpg", "/preparar/borja/media-sevilla/carrusel/1.png/x", "/preparar/borja/media-sevilla/carrusel/12.png", "/preparar/guia/borja/media-sevilla/carrusel/1.png"]) {
      expect(await puertaAbierta(r, SECRETO, si), r).toBe(false);
    }
    expect(si.mock.calls.length).toBe(llamadas);
  });

  it("(58) ?o= no toca la puerta ni el matcher: el proxy corre con la consulta y la puerta solo mira la ruta", async () => {
    const si = vi.fn(async () => true);
    for (const url of ["/preparar/guia/borja/media-sevilla?o=ig", "/preparar/borja/media-sevilla?o=wa", "/preparar/borja/media-sevilla?o=dm", "/preparar/borja/media-sevilla?o=otro"]) {
      expect(unstable_doesMiddlewareMatch({ config, url }), url).toBe(true);
      const ruta = new URL(url, "https://x.test").pathname;
      expect(await puertaAbierta(ruta, SECRETO, si), url).toBe(true);
    }
  });

  it("NX-02 · las rutas de muestra: 404 de verdad salvo con PREPARAR_DE_MUESTRA=1 y fuera de la producción de Vercel", () => {
    for (const r of ["/formulario-de-muestra/maraton-sevilla", "/formulario-de-muestra/privacidad", "/enlace-de-muestra/listo", "/enlace-de-muestra"]) {
      expect(rutaDeMuestraAbierta(r, {}), r).toBe(false);
      expect(rutaDeMuestraAbierta(r, { PREPARAR_DE_MUESTRA: "1", VERCEL_ENV: "production" }), r).toBe(false);
      expect(rutaDeMuestraAbierta(r, { PREPARAR_DE_MUESTRA: "1" }), r).toBe(true);
    }
    for (const r of ["/hoy", "/formulario-de-muestras", "/preparar/borja/maraton-valencia"]) expect(rutaDeMuestraAbierta(r, {}), r).toBe(true);
  });
});
