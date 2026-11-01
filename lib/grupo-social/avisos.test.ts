// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const enviarAviso = vi.fn();
vi.mock("@/lib/push/emisor", async (orig) => {
  const real = await orig<typeof import("@/lib/push/emisor")>();
  return { ...real, enviarAviso: (...a: unknown[]) => enviarAviso(...a) };
});

import { avisarDelGrupo } from "@/lib/grupo-social/avisos";

const destino = (n: number, extra: Record<string, unknown> = {}) => ({
  athlete_id: "dueno",
  endpoint: `https://push.example/${n}`,
  p256dh: "k",
  auth: "s",
  ...extra,
});

function supa(respuestas: Record<string, { data: unknown; error: { message: string } | null }>) {
  const llamadas: Array<[string, Record<string, unknown> | undefined]> = [];
  return {
    llamadas,
    rpc: (fn: string, args?: Record<string, unknown>) => {
      llamadas.push([fn, args]);
      return Promise.resolve(respuestas[fn] ?? { data: null, error: null });
    },
  };
}

describe("avisarDelGrupo", () => {
  beforeEach(() => enviarAviso.mockReset().mockResolvedValue({ sent: 1, dropped: 0, failed: 0 }));

  it("aplauso: pide los destinos y manda «Luis y 2 más te aplauden» a /grupo", async () => {
    const s = supa({
      grupo_push_destinos_item: {
        data: [destino(1, { autores: ["Luis M.", "Ana G."], total_autores: 3 }), destino(2, { autores: ["Luis M.", "Ana G."], total_autores: 3 })],
        error: null,
      },
    });
    await avisarDelGrupo(s, "sesion", "a1", { motivo: "aplauso" });
    expect(s.llamadas[0]).toEqual(["grupo_push_destinos_item", { p_item_tipo: "sesion", p_item_id: "a1", p_motivo: "aplauso" }]);
    expect(enviarAviso).toHaveBeenCalledTimes(1);
    const [destinos, payload] = enviarAviso.mock.calls[0]!;
    expect(destinos).toHaveLength(2);
    expect(payload).toEqual({ title: "Tu grupo", body: "Luis M. y 2 más te aplauden", url: "/grupo", tag: "grupo-aplauso" });
  });

  it("comentario: el autor y el comentario", async () => {
    const s = supa({ grupo_push_destinos_item: { data: [destino(1, { autores: ["Eva R."], total_autores: 1 })], error: null } });
    await avisarDelGrupo(s, "actividad", "i9", { motivo: "comentario", nombreDelItem: "tu Rodaje", comentario: "¡Vamos!" });
    expect(enviarAviso.mock.calls[0]![1]).toMatchObject({ body: "Eva R. comentó tu Rodaje: ¡Vamos!", tag: "grupo-comentario" });
  });

  it("cero destinos (dentro de la ventana de 3 h, o sin móviles): no envía", async () => {
    const s = supa({ grupo_push_destinos_item: { data: [], error: null } });
    await avisarDelGrupo(s, "sesion", "a1", { motivo: "aplauso" });
    expect(enviarAviso).not.toHaveBeenCalled();
  });

  it("un error de la base no lanza ni envía", async () => {
    const s = supa({ grupo_push_destinos_item: { data: null, error: { message: "grupo_social: sin_accion" } } });
    await expect(avisarDelGrupo(s, "sesion", "a1", { motivo: "aplauso" })).resolves.toBeUndefined();
    expect(enviarAviso).not.toHaveBeenCalled();
  });

  it("soltar una suscripción caducada va por grupo_push_soltar", async () => {
    const s = supa({ grupo_push_destinos_item: { data: [destino(1)], error: null } });
    await avisarDelGrupo(s, "sesion", "a1", { motivo: "aplauso" });
    const soltar = enviarAviso.mock.calls[0]![2] as (e: string) => Promise<unknown>;
    await soltar("https://push.example/1");
    expect(s.llamadas.at(-1)).toEqual(["grupo_push_soltar", { p_endpoint: "https://push.example/1" }]);
  });
});
