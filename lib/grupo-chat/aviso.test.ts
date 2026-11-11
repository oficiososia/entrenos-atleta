/**
 * El aviso de un mensaje de un atleta en el chat del grupo: va con el secreto
 * de Nexo y el user id de quien escribió (la base exige que sea el autor),
 * compone el texto del contrato común y suelta las suscripciones caducadas con
 * el mismo secreto. Sin claves VAPID, sin secreto o sin usuario, no hace nada.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const enviarAviso = vi.fn(async (..._a: unknown[]) => null);
vi.mock("@/lib/push/emisor", async (importar) => ({
  ...(await importar<typeof import("@/lib/push/emisor")>()),
  enviarAviso: (...a: unknown[]) => enviarAviso(...a),
}));
vi.mock("next/server", () => ({ after: (f: () => unknown) => void f() }));

import { avisarDelMensaje, programarAvisoDelMensaje } from "@/lib/grupo-chat/aviso";

const destino = { athlete_id: "a2", endpoint: "https://push/b", p256dh: "k", auth: "x", grupo_nombre: "Tritones", autor_nombre: "Ana G.", cuerpo: "¿Rodamos?", con_foto: false, es_sistema: false };

function supa(data: unknown, error: unknown = null) {
  return { rpc: vi.fn(async () => ({ data, error })) } as unknown as Parameters<typeof avisarDelMensaje>[0] & { rpc: ReturnType<typeof vi.fn> };
}

beforeEach(() => enviarAviso.mockClear());

describe("avisarDelMensaje", () => {
  it("pide los destinos con el secreto y el autor, y manda «Autor: texto» al chat del grupo", async () => {
    const s = supa([destino]);
    await avisarDelMensaje(s, "m1", "secreto", "u1");
    expect(s.rpc).toHaveBeenCalledWith("grupo_push_destinos_chat", { p_mensaje_id: "m1", p_secreto: "secreto", p_autor_user_id: "u1" });
    expect(enviarAviso.mock.calls[0]![1]).toEqual({ title: "Tritones", body: "Ana G.: ¿Rodamos?", url: "/grupo/chat", tag: "grupo-chat" });
  });

  it("cero destinos (agrupado o sin dispositivos): no manda nada", async () => {
    await avisarDelMensaje(supa([]), "m1", "secreto", "u1");
    expect(enviarAviso).not.toHaveBeenCalled();
  });

  it("un error de la base no lanza", async () => {
    await expect(avisarDelMensaje(supa(null, { message: "grupo_chat: no_es_suyo", code: "42501" }), "m1", "s", "u1")).resolves.toBeUndefined();
    expect(enviarAviso).not.toHaveBeenCalled();
  });
});

describe("programarAvisoDelMensaje", () => {
  const vapid = { NEXT_PUBLIC_VAPID_PUBLIC_KEY: "p", VAPID_PRIVATE_KEY: "k", VAPID_SUBJECT: "mailto:a@b.c" };
  it("sin claves, sin secreto o sin usuario: ni consulta", () => {
    const s = supa([destino]);
    programarAvisoDelMensaje(s, "m1", "u1", { GRUPO_PUSH_DB_SECRET: "s" });
    programarAvisoDelMensaje(s, "m1", "u1", vapid);
    programarAvisoDelMensaje(s, "m1", null, { ...vapid, GRUPO_PUSH_DB_SECRET: "s" });
    expect(s.rpc).not.toHaveBeenCalled();
  });
  it("con todo, consulta", () => {
    const s = supa([]);
    programarAvisoDelMensaje(s, "m1", "u1", { ...vapid, GRUPO_PUSH_DB_SECRET: "s" });
    expect(s.rpc).toHaveBeenCalled();
  });
});
