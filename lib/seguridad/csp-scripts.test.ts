/**
 * La CSP de scripts con nonce (auditoría 13-dic-2026): la política, el modo
 * (apagada por defecto; Report-Only con CSP_SCRIPTS=report-only) y que el proxy la pasa a Next en la PETICIÓN.
 */
import { describe, expect, it, vi, afterEach } from "vitest";
import { NextRequest, type NextFetchEvent } from "next/server";

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({ auth: { getClaims: async () => ({ data: null, error: null }) } }),
}));
vi.mock("@/lib/preparacion-carrera/interruptor", () => ({
  encendidoEnLaBase: async () => true,
  puertaAbierta: async () => true,
  rutaDeMuestraAbierta: () => true,
  secretoDePrepararCarrera: () => null,
}));
vi.mock("@/lib/preparacion-carrera/visitas", () => ({ contarVisita: vi.fn(), visitaQueCuenta: () => null }));

import { modoCspScripts, nombreDeLaCabeceraCsp, nonceNuevo, politicaDeScripts } from "@/lib/seguridad/csp-scripts";
import { proxy } from "@/proxy";

describe("politicaDeScripts", () => {
  it("nonce + strict-dynamic, sin unsafe-inline; unsafe-eval solo en desarrollo", () => {
    const p = politicaDeScripts("YWJj");
    expect(p).toContain("script-src 'self' 'nonce-YWJj' 'strict-dynamic'");
    expect(p).not.toContain("unsafe-inline");
    expect(p).not.toContain("unsafe-eval");
    expect(politicaDeScripts("YWJj", { dev: true })).toContain("'unsafe-eval'");
    expect(() => politicaDeScripts("a'; script-src *")).toThrow();
  });

  it("nonces nuevos y distintos; apagada por defecto, Report-Only o estricta por variable", () => {
    expect(nonceNuevo()).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(nonceNuevo()).not.toBe(nonceNuevo());
    expect(modoCspScripts({})).toBe("apagada");
    expect(modoCspScripts({ CSP_SCRIPTS: "report-only" })).toBe("report-only");
    expect(modoCspScripts({ CSP_SCRIPTS: "estricta" })).toBe("estricta");
    expect(nombreDeLaCabeceraCsp("estricta")).toBe("Content-Security-Policy");
  });
});

describe("proxy", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("apagada por defecto: ni política ni nonce", async () => {
    vi.stubEnv("CSP_SCRIPTS", "");
    const r = await proxy(new NextRequest("https://nexo.test/calendario"), { waitUntil: vi.fn() } as unknown as NextFetchEvent);
    expect(r.headers.get("Content-Security-Policy-Report-Only")).toBeNull();
    expect(r.headers.get("x-middleware-request-x-nonce")).toBeNull();
  });

  it("pone la política en la respuesta y el MISMO nonce en la petición que ve Next", async () => {
    vi.stubEnv("CSP_SCRIPTS", "report-only");
    const r = await proxy(new NextRequest("https://nexo.test/calendario"), { waitUntil: vi.fn() } as unknown as NextFetchEvent);
    const politica = r.headers.get("Content-Security-Policy-Report-Only")!;
    const nonce = /'nonce-([^']+)'/.exec(politica)?.[1];
    expect(nonce).toBeTruthy();
    expect(r.headers.get("x-middleware-request-x-nonce")).toBe(nonce);
    expect(r.headers.get("x-middleware-request-content-security-policy-report-only")).toBe(politica);
  });
});
