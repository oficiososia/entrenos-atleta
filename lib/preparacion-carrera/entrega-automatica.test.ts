// @vitest-environment node
/**
 * (52) El aviso de Nexo a la app del entrenador al guardar una petición con la
 * entrega automática: firmado, a su ruta, sin datos de la persona; sin secreto
 * o con la red caída, no pasa nada (la petición espera en la bandeja).
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { casillasDelFormulario } from "./solicitud-publica";
import { VERSION_CASILLA_CONDICIONES_AUTO, VERSIONES_CASILLA_PUBLICA } from "@/lib/consentimientos/textos";

import { avisarAlEntrenadorAlRecibir } from "./entrega-automatica";
import { firmaValida, RUTA_AL_RECIBIR } from "./firma-al-recibir";

const S = "s".repeat(32);
const ID = "44444444-4444-4444-8444-444444444444";
const T = 1_796_000_000_000;

describe("avisarAlEntrenadorAlRecibir", () => {
  it("POST firmado a la ruta de la app del entrenador, solo con el expediente", async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ ok: true, resultado: "generando" }), { status: 202 }));
    expect(await avisarAlEntrenadorAlRecibir(ID, { secreto: S, base: "https://coach.example/", ahoraMs: T, fetch: fetch as never })).toBe("generando");
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`https://coach.example${RUTA_AL_RECIBIR}`);
    expect(JSON.parse(String(init.body))).toEqual({ informe_id: ID });
    expect(firmaValida(S, ID, (init.headers as Record<string, string>)["x-preparar-firma"], T)).toBe(true);
    expect(JSON.stringify(init)).not.toContain(S);
  });

  it("sin secreto no llama; con la red caída devuelve null y no lanza", async () => {
    const fetch = vi.fn(async () => {
      throw new Error("red");
    });
    expect(await avisarAlEntrenadorAlRecibir(ID, { secreto: null, base: "https://c", ahoraMs: T, fetch: fetch as never })).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await avisarAlEntrenadorAlRecibir(ID, { secreto: S, base: "https://c", ahoraMs: T, fetch: fetch as never })).toBeNull();
  });
});

describe("la casilla de las condiciones dice qué primera capa vio", () => {
  const base = { responsable: "Borja", aceptaCondiciones: true, aceptaComerciales: false, tramoEdad: "18_o_mas" as const };
  it("con la entrega automática, su versión propia (el mismo texto); sin ella, la de siempre", () => {
    const [con] = casillasDelFormulario({ ...base, entregaAutomatica: true });
    const [sin] = casillasDelFormulario(base);
    expect(con!.version).toBe(VERSION_CASILLA_CONDICIONES_AUTO);
    expect(sin!.version).toBe(VERSIONES_CASILLA_PUBLICA.informe_carrera);
    expect(con!.texto).toBe(sin!.texto);
    expect(VERSION_CASILLA_CONDICIONES_AUTO).toMatch(/^pc-cond-auto-[a-z0-9.-]+$/);
    expect(VERSION_CASILLA_CONDICIONES_AUTO.length).toBeLessThanOrEqual(40);
  });
});
