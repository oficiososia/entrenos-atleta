/**
 * Tests de `lib/athlete/messages.ts` — capa de datos del canal coach↔atleta.
 *
 * Solo se testean las funciones PURAS de validación y transformación.
 * Las funciones que llaman a Supabase (fetchChannelMessages, etc.) se testean
 * con el servidor real en integración — aquí no se mockea Supabase porque el
 * valor de testear el mock de Supabase es cercano a cero.
 *
 * Qué se testea:
 * 1. `postMessage` rechaza body vacío o demasiado largo en el cliente.
 * 2. `markChannelRead` rechaza athleteId vacío.
 * 3. `fetchChannelMessages` rechaza athleteId vacío.
 *
 * Por qué estos tres: son los guards de client-side que la BD NO puede cubrir
 * porque la BD solo ve la llamada a la RPC, no la validación previa. Si un
 * caller pasa string vacío, la RPC lanzaría una excepción — mejor fallarlo
 * antes, sin round-trip.
 */

import { describe, expect, it, vi, afterEach } from "vitest";

// Stub del módulo Supabase server para que los tests no necesiten red real.
// Devuelve error en todos los casos que NO lleguemos a probar aquí.
const rpc = vi.hoisted(() => vi.fn<(fn: string, args?: Record<string, unknown>) => Promise<{ data: null; error: null }>>(() => Promise.resolve({ data: null, error: null })));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(() =>
    Promise.resolve({
      from: () => ({
        select: () => ({
          eq: () => ({
            is: () => ({
              /* count query */
            }),
            order: () => Promise.resolve({ data: [], error: null }),
          }),
          order: () => Promise.resolve({ data: [], error: null }),
        }),
      }),
      rpc,
    }),
  ),
}));

import {
  fetchChannelMessages,
  filtroAntesDe,
  paginaDelHilo,
  postMessage,
  markChannelRead,
} from "./messages";

afterEach(() => {
  vi.clearAllMocks();
});

describe("fetchChannelMessages", () => {
  it("devuelve error si athleteId está vacío", async () => {
    const result = await fetchChannelMessages("");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/athleteId/i);
    }
  });
});

describe("postMessage", () => {
  it("devuelve error si el body está vacío", async () => {
    const result = await postMessage("athlete-uuid", "");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/vacío/i);
    }
  });

  it("devuelve error si el body supera 2000 caracteres", async () => {
    const result = await postMessage("athlete-uuid", "x".repeat(2001));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/2000/);
    }
  });

  it("devuelve error si athleteId está vacío", async () => {
    const result = await postMessage("", "hola");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/athleteId/i);
    }
  });

  it("acepta un mensaje en el límite superior (2000 caracteres)", async () => {
    // El mock de Supabase devuelve { data: null, error: null } — simula RPC ok.
    // 2000 caracteres exactos debe pasar la validación de client-side.
    const result = await postMessage("athlete-uuid", "x".repeat(2000));
    // El mock rpc devuelve data: null, así que el id sería "null" (String(null)).
    // Solo comprobamos que no falla por el guard de longitud.
    expect(result.ok).toBe(true);
  });
});

describe("postMessage con adjunto", () => {
  const adjunto = {
    path: "athlete-uuid/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee.jpg",
    kind: "image" as const,
    mime: "image/jpeg",
    bytes: 1234,
    durationS: null,
  };

  it("un adjunto permite el texto vacío y viaja a la RPC", async () => {
    const result = await postMessage("athlete-uuid", "", null, adjunto);
    expect(result.ok).toBe(true);
    expect(rpc).toHaveBeenCalledWith(
      "athlete_post_message",
      expect.objectContaining({
        p_body: "",
        p_attachment_path: adjunto.path,
        p_attachment_kind: "image",
        p_attachment_mime: "image/jpeg",
        p_attachment_bytes: 1234,
      }),
    );
  });

  it("un mensaje de solo texto llama a la RPC SIN parámetros de adjunto (BD sin migrar)", async () => {
    rpc.mockClear();
    await postMessage("athlete-uuid", "hola");
    const args = rpc.mock.calls[0][1] ?? {};
    expect(Object.keys(args).some((k) => k.startsWith("p_attachment"))).toBe(false);
  });
});

describe("markChannelRead", () => {
  it("devuelve error si athleteId está vacío", async () => {
    const result = await markChannelRead("");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/athleteId/i);
    }
  });
});

describe("paginaDelHilo (la página del hilo, 14-nov-2026)", () => {
  it("de las filas en orden descendente saca las N más recientes en orden ascendente", () => {
    expect(paginaDelHilo([5, 4, 3, 2, 1], 3)).toEqual({ filas: [3, 4, 5], hayAnteriores: true });
  });
  it("sin la fila de más, no hay anteriores", () => {
    expect(paginaDelHilo([2, 1], 3)).toEqual({ filas: [1, 2], hayAnteriores: false });
    expect(paginaDelHilo([3, 2, 1], 3)).toEqual({ filas: [1, 2, 3], hayAnteriores: false });
    expect(paginaDelHilo([], 3)).toEqual({ filas: [], hayAnteriores: false });
  });
});

describe("filtroAntesDe", () => {
  it("antes por fecha, o en la misma fecha con menor id (sin saltar ni repetir empates)", () => {
    expect(
      filtroAntesDe({ created_at: "2026-11-14T10:00:00.123+00:00", id: "0b6c1f0e-0000-4000-8000-000000000001" }),
    ).toBe(
      'created_at.lt."2026-11-14T10:00:00.123+00:00",and(created_at.eq."2026-11-14T10:00:00.123+00:00",id.lt.0b6c1f0e-0000-4000-8000-000000000001)',
    );
  });
});
