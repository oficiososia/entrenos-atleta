// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const sendNotification = vi.fn();
const setVapidDetails = vi.fn();
vi.mock("web-push", () => ({ default: { sendNotification, setVapidDetails } }));

import { enviarAviso, esDestinoPush } from "@/lib/push/emisor";

const CONFIG = { subject: "mailto:a@b.es", publicKey: "pub", privateKey: "priv" };
const PAYLOAD = { title: "Tu grupo", body: "Luis te aplaude", url: "/grupo", tag: "grupo-aplauso" };
const d = (n: number) => ({ athlete_id: "a", endpoint: `https://push.example/${n}`, p256dh: "k", auth: "s" });

describe("emisor Web Push de Nexo", () => {
  beforeEach(() => {
    sendNotification.mockReset().mockResolvedValue({});
    setVapidDetails.mockReset();
  });

  it("sin claves VAPID: no envía, no lanza", async () => {
    await expect(enviarAviso([d(1)], PAYLOAD, vi.fn(), null)).resolves.toBeNull();
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it("envía el payload JSON a cada dispositivo con las claves del entorno", async () => {
    const r = await enviarAviso([d(1), d(2)], PAYLOAD, vi.fn(), CONFIG);
    expect(r).toEqual({ sent: 2, dropped: 0, failed: 0 });
    expect(setVapidDetails).toHaveBeenCalledWith("mailto:a@b.es", "pub", "priv");
    const [sub, cuerpo] = sendNotification.mock.calls[0]!;
    expect(sub).toEqual({ endpoint: "https://push.example/1", keys: { p256dh: "k", auth: "s" } });
    expect(JSON.parse(cuerpo as string)).toEqual(PAYLOAD);
  });

  it("410 → suelta la suscripción; otro fallo → sigue", async () => {
    sendNotification.mockRejectedValueOnce({ statusCode: 410 }).mockRejectedValueOnce({ statusCode: 500 });
    const soltar = vi.fn().mockResolvedValue(undefined);
    const r = await enviarAviso([d(1), d(2), d(3)], PAYLOAD, soltar, CONFIG);
    expect(soltar).toHaveBeenCalledWith("https://push.example/1");
    expect(r).toEqual({ sent: 1, dropped: 1, failed: 1 });
  });

  it("sin destinos no carga nada", async () => {
    await expect(enviarAviso([], PAYLOAD, vi.fn(), CONFIG)).resolves.toBeNull();
    expect(setVapidDetails).not.toHaveBeenCalled();
  });

  it("esDestinoPush valida la fila", () => {
    expect(esDestinoPush(d(1))).toBe(true);
    expect(esDestinoPush({ endpoint: "x" })).toBe(false);
    expect(esDestinoPush(null)).toBe(false);
  });
});
