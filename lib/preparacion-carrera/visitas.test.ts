import { describe, expect, it, vi } from "vitest";

import { contarVisita, esRobot, visitaQueCuenta } from "./visitas";

const BASE = "https://entrenos-atleta.vercel.app";
const MOVIL = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0";
const u = (r: string) => new URL(r, BASE);

describe("(58) las visitas por origen", () => {
  it("la guía y el formulario con ?o=ig|wa|dm cuentan, con su página, entrenador, carrera y origen", () => {
    expect(visitaQueCuenta("GET", u("/preparar/guia/borja/media-sevilla?o=ig"), MOVIL)).toEqual({ pagina: "guia", entrenador: "borja", carrera: "media-sevilla", origen: "ig" });
    expect(visitaQueCuenta("GET", u("/preparar/guia/borja/media-sevilla/?o=wa"), MOVIL)).toEqual({ pagina: "guia", entrenador: "borja", carrera: "media-sevilla", origen: "wa" });
    expect(visitaQueCuenta("GET", u("/preparar/borja/media-sevilla?o=dm&utm=x"), MOVIL)).toEqual({ pagina: "formulario", entrenador: "borja", carrera: "media-sevilla", origen: "dm" });
  });

  it("sin ?o=, con otro valor, o en otra ruta: no cuenta", () => {
    for (const r of [
      "/preparar/guia/borja/media-sevilla",
      "/preparar/guia/borja/media-sevilla?o=",
      "/preparar/guia/borja/media-sevilla?o=IG",
      "/preparar/guia/borja/media-sevilla?o=fb",
      "/preparar/guia/borja/media-sevilla?origen=ig",
      "/preparar/borja/media-sevilla/historia.png?o=ig",
      "/preparar/borja/media-sevilla/carrusel/1.png?o=ig",
      "/preparar/borja/privacidad?o=ig",
      "/preparar/mis-datos/abc?o=ig",
      "/preparar/Borja/media-sevilla?o=ig",
      "/preparar/condiciones?o=ig",
      "/?o=ig",
    ]) {
      expect(visitaQueCuenta("GET", u(r), MOVIL), r).toBeNull();
    }
    expect(visitaQueCuenta("POST", u("/preparar/borja/media-sevilla?o=ig"), MOVIL)).toBeNull();
    expect(visitaQueCuenta("HEAD", u("/preparar/borja/media-sevilla?o=ig"), MOVIL)).toBeNull();
  });

  it("los robots de la vista previa (WhatsApp, Instagram/Facebook) y sin user-agent: no cuentan", () => {
    for (const ua of ["WhatsApp/2.23.20.0", "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)", "meta-externalagent/1.1", "TelegramBot (like TwitterBot)", "Googlebot/2.1", "curl/8.4.0", "", null]) {
      expect(esRobot(ua), String(ua)).toBe(true);
      expect(visitaQueCuenta("GET", u("/preparar/borja/media-sevilla?o=wa"), ua)).toBeNull();
    }
    expect(esRobot(MOVIL)).toBe(false);
  });

  it("contarVisita: la RPC con el secreto y SOLO los totales (nada de la persona)", async () => {
    const env = { NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co/", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon" };
    const pedir = vi.fn(async () => new Response("true"));
    await contarVisita({ pagina: "guia", entrenador: "borja", carrera: "media-sevilla", origen: "ig" }, "s3creto", env, pedir as unknown as typeof fetch);
    const [url, init] = pedir.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://x.supabase.co/rest/v1/rpc/preparar_contar_visita");
    expect(JSON.parse(String(init.body))).toEqual({ p_secreto: "s3creto", p_pagina: "guia", p_entrenador: "borja", p_carrera: "media-sevilla", p_origen: "ig" });
  });

  it("contarVisita no lanza nunca: sin la 58 (404), sin red o sin claves, en silencio", async () => {
    const env = { NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon" };
    const v = { pagina: "formulario", entrenador: "borja", carrera: "media-sevilla", origen: "dm" } as const;
    await expect(contarVisita(v, "s", env, (async () => new Response('{"code":"PGRST202"}', { status: 404 })) as unknown as typeof fetch)).resolves.toBeUndefined();
    await expect(contarVisita(v, "s", env, (async () => { throw new Error("red"); }) as unknown as typeof fetch)).resolves.toBeUndefined();
    const pedir = vi.fn();
    await expect(contarVisita(v, "s", {}, pedir as unknown as typeof fetch)).resolves.toBeUndefined();
    expect(pedir).not.toHaveBeenCalled();
  });
});
