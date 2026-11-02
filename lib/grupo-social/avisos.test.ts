// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const enviarAviso = vi.fn();
vi.mock("@/lib/push/emisor", async (orig) => {
  const real = await orig<typeof import("@/lib/push/emisor")>();
  return { ...real, enviarAviso: (...a: unknown[]) => enviarAviso(...a) };
});

import { avisarDelGrupo, leerSecretoDelGrupo, programarAvisoDelGrupo } from "@/lib/grupo-social/avisos";

const CRED = { secreto: "s3cr3t", autorUserId: "user-autor" };

const destino = (n: number, extra: Record<string, unknown> = {}) => ({
  athlete_id: "dueno",
  endpoint: `https://push.example/${n}`,
  p256dh: "k",
  auth: "s",
  ...extra,
});

function supa(respuestas: Record<string, { data: unknown; error: { message: string; code?: string } | null }>) {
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
    await avisarDelGrupo(s, "sesion", "a1", { motivo: "aplauso" }, CRED);
    expect(s.llamadas[0]).toEqual([
      "grupo_push_destinos_item",
      { p_item_tipo: "sesion", p_item_id: "a1", p_motivo: "aplauso", p_secreto: "s3cr3t", p_autor_user_id: "user-autor" },
    ]);
    expect(enviarAviso).toHaveBeenCalledTimes(1);
    const [destinos, payload] = enviarAviso.mock.calls[0]!;
    expect(destinos).toHaveLength(2);
    expect(payload).toEqual({ title: "Tu grupo", body: "Luis M. y 2 más te aplauden", url: "/grupo", tag: "grupo-aplauso" });
  });

  it("comentario: el autor, el título del ítem QUE DA LA BASE (titulo_item) y el comentario", async () => {
    const s = supa({
      grupo_push_destinos_item: {
        data: [destino(1, { autores: ["Eva R."], total_autores: 1, titulo_item: "Rodaje" })],
        error: null,
      },
    });
    await avisarDelGrupo(s, "actividad", "i9", { motivo: "comentario", comentario: "¡Vamos!" }, CRED);
    expect(s.llamadas[0]![1]).toMatchObject({ p_motivo: "comentario", p_secreto: "s3cr3t", p_autor_user_id: "user-autor" });
    expect(enviarAviso.mock.calls[0]![1]).toMatchObject({ body: "Eva R. comentó tu Rodaje: ¡Vamos!", tag: "grupo-comentario" });
  });

  it("comentario sin titulo_item: «tu entreno»", async () => {
    const s = supa({ grupo_push_destinos_item: { data: [destino(1, { autores: ["Eva R."], total_autores: 1 })], error: null } });
    await avisarDelGrupo(s, "sesion", "i9", { motivo: "comentario", comentario: "Bien" }, CRED);
    expect(enviarAviso.mock.calls[0]![1]).toMatchObject({ body: "Eva R. comentó tu entreno: Bien" });
  });

  it("comentario ya avisado o agrupado (la base no da filas): no envía", async () => {
    const s = supa({ grupo_push_destinos_item: { data: [], error: null } });
    await avisarDelGrupo(s, "sesion", "i9", { motivo: "comentario", comentario: "Bien" }, CRED);
    expect(enviarAviso).not.toHaveBeenCalled();
  });

  it("cero destinos (dentro de la ventana de 3 h, o sin móviles): no envía", async () => {
    const s = supa({ grupo_push_destinos_item: { data: [], error: null } });
    await avisarDelGrupo(s, "sesion", "a1", { motivo: "aplauso" }, CRED);
    expect(enviarAviso).not.toHaveBeenCalled();
  });

  it("un error de la base no lanza ni envía", async () => {
    const s = supa({ grupo_push_destinos_item: { data: null, error: { message: "grupo_social: sin_accion" } } });
    await expect(avisarDelGrupo(s, "sesion", "a1", { motivo: "aplauso" }, CRED)).resolves.toBeUndefined();
    expect(enviarAviso).not.toHaveBeenCalled();
  });

  it("42501 (secreto que no casa con la base): no envía, no lanza, y lo registra con su nombre", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const s = supa({ grupo_push_destinos_item: { data: null, error: { message: "permission denied", code: "42501" } } });
    await expect(avisarDelGrupo(s, "sesion", "a1", { motivo: "aplauso" }, CRED)).resolves.toBeUndefined();
    expect(enviarAviso).not.toHaveBeenCalled();
    expect(String(log.mock.calls[0]?.[0])).toMatch(/42501.*GRUPO_PUSH_DB_SECRET/);
    log.mockRestore();
  });

  it("soltar una suscripción caducada va por grupo_push_soltar", async () => {
    const s = supa({ grupo_push_destinos_item: { data: [destino(1)], error: null } });
    await avisarDelGrupo(s, "sesion", "a1", { motivo: "aplauso" }, CRED);
    const soltar = enviarAviso.mock.calls[0]![2] as (e: string) => Promise<unknown>;
    await soltar("https://push.example/1");
    expect(s.llamadas.at(-1)).toEqual(["grupo_push_soltar", { p_endpoint: "https://push.example/1", p_secreto: "s3cr3t" }]);
  });
});

describe("programarAvisoDelGrupo (el camino del secreto)", () => {
  const VAPID = {
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: "pub",
    VAPID_PRIVATE_KEY: "priv",
    VAPID_SUBJECT: "mailto:a@b.es",
  };
  beforeEach(() => enviarAviso.mockReset().mockResolvedValue({ sent: 1, dropped: 0, failed: 0 }));

  it("sin GRUPO_PUSH_DB_SECRET: no-op, ni consulta la base", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const s = supa({});
    programarAvisoDelGrupo(s, "sesion", "a1", { motivo: "aplauso" }, "user-autor", { ...VAPID });
    expect(s.llamadas).toHaveLength(0);
    warn.mockRestore();
  });

  it("sin VAPID: no-op, ni consulta la base", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const s = supa({});
    programarAvisoDelGrupo(s, "sesion", "a1", { motivo: "aplauso" }, "user-autor", { GRUPO_PUSH_DB_SECRET: "x" });
    expect(s.llamadas).toHaveLength(0);
    warn.mockRestore();
  });

  it("con VAPID y secreto: pide los destinos con el secreto y el autor", async () => {
    const s = supa({ grupo_push_destinos_item: { data: [], error: null } });
    programarAvisoDelGrupo(s, "sesion", "a1", { motivo: "aplauso" }, "user-autor", { ...VAPID, GRUPO_PUSH_DB_SECRET: " s3cr3t " });
    await vi.waitFor(() => expect(s.llamadas).toHaveLength(1));
    expect(s.llamadas[0]![1]).toMatchObject({ p_secreto: "s3cr3t", p_autor_user_id: "user-autor" });
  });

  it("leerSecretoDelGrupo: vacío o espacios = sin secreto", () => {
    expect(leerSecretoDelGrupo({})).toBeNull();
    expect(leerSecretoDelGrupo({ GRUPO_PUSH_DB_SECRET: "  " })).toBeNull();
    expect(leerSecretoDelGrupo({ GRUPO_PUSH_DB_SECRET: "abc" })).toBe("abc");
  });

  it("el secreto viejo del cron (GRUPO_CRON_DB_SECRET) ya no vale: no-op, ni consulta la base", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(leerSecretoDelGrupo({ GRUPO_CRON_DB_SECRET: "abc" })).toBeNull();
    const s = supa({});
    programarAvisoDelGrupo(s, "sesion", "a1", { motivo: "aplauso" }, "user-autor", { ...VAPID, GRUPO_CRON_DB_SECRET: "abc" });
    expect(s.llamadas).toHaveLength(0);
    warn.mockRestore();
  });
});
