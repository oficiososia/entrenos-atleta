import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("botid/server", () => ({ checkBotId: vi.fn() }));

import { comprobadorBotId, comprobadorDelEntorno, horaFirmada, pareceUnBot, SEGUNDOS_MINIMOS_DE_RELLENO } from "./anti-bots";
import { CAMPO_TIEMPO, CAMPO_TRAMPA } from "./formulario";

const SECRETO = "un-secreto-de-mas-de-24-caracteres";
const CLAVE = "maraton-sevilla";
const T0 = 1_800_000_000_000;
const f = (o: Record<string, string>) => ({ get: (k: string) => o[k] ?? null });
const conHora = (hora: string, extra: Record<string, string> = {}) => f({ [CAMPO_TIEMPO]: hora, ...extra });

describe("la barrera propia: campo trampa y HORA FIRMADA (SEGURIDAD-FORMULARIO.md S-02)", () => {
  it("la hora la firma el servidor: con la firma buena, pasados 4 s, es una persona", () => {
    const h = horaFirmada(SECRETO, CLAVE, T0);
    expect(h).toMatch(/^\d{13}\.[0-9a-f]{64}$/);
    expect(pareceUnBot(conHora(h), T0 + 10_000, SECRETO, CLAVE)).toBeNull();
  });

  it("el campo trampa relleno es un bot, aunque la hora sea buena", () => {
    expect(pareceUnBot(conHora(horaFirmada(SECRETO, CLAVE, T0), { [CAMPO_TRAMPA]: "http://spam" }), T0 + 10_000, SECRETO, CLAVE)).toBe("campo_trampa");
  });

  it("antes de 4 s, demasiado rápido", () => {
    const h = horaFirmada(SECRETO, CLAVE, T0);
    expect(pareceUnBot(conHora(h), T0 + SEGUNDOS_MINIMOS_DE_RELLENO * 1000 - 1, SECRETO, CLAVE)).toBe("demasiado_rapido");
  });

  it("una hora FALSIFICADA (sin firma, con otra firma, de otra carrera o con otro secreto) no vale", () => {
    expect(pareceUnBot(conHora(String(T0 - 10_000)), T0, SECRETO, CLAVE)).toBe("hora_falsa");
    expect(pareceUnBot(conHora("1"), T0, SECRETO, CLAVE)).toBe("hora_falsa");
    expect(pareceUnBot(f({}), T0, SECRETO, CLAVE)).toBe("hora_falsa");
    const buena = horaFirmada(SECRETO, CLAVE, T0 - 10_000);
    const [t] = buena.split(".");
    expect(pareceUnBot(conHora(`${Number(t) - 60_000}.${buena.split(".")[1]}`), T0, SECRETO, CLAVE)).toBe("hora_falsa");
    expect(pareceUnBot(conHora(horaFirmada(SECRETO, "otra-carrera", T0 - 10_000)), T0, SECRETO, CLAVE)).toBe("hora_falsa");
    expect(pareceUnBot(conHora(horaFirmada(`${SECRETO}x`, CLAVE, T0 - 10_000)), T0, SECRETO, CLAVE)).toBe("hora_falsa");
  });

  it("una hora del futuro no vale; una de hace más de 2 h ha CADUCADO (la persona recarga)", () => {
    expect(pareceUnBot(conHora(horaFirmada(SECRETO, CLAVE, T0 + 5 * 60_000)), T0, SECRETO, CLAVE)).toBe("hora_falsa");
    expect(pareceUnBot(conHora(horaFirmada(SECRETO, CLAVE, T0 - 2 * 3600_000 - 1)), T0, SECRETO, CLAVE)).toBe("caducado");
    expect(pareceUnBot(conHora(horaFirmada(SECRETO, CLAVE, T0 - 2 * 3600_000 + 60_000)), T0, SECRETO, CLAVE)).toBeNull();
  });
});

describe("el proveedor: Vercel BotID (decisión D1 del dueño)", () => {
  it("en Vercel, BotID; fuera (local, tests) o con PREPARAR_CARRERA_ANTIBOTS=ninguno, ninguno", () => {
    expect(comprobadorDelEntorno({ VERCEL: "1" }).nombre).toBe("botid");
    expect(comprobadorDelEntorno({ PREPARAR_CARRERA_ANTIBOTS: "botid" }).nombre).toBe("botid");
    expect(comprobadorDelEntorno({ VERCEL: "1", PREPARAR_CARRERA_ANTIBOTS: "ninguno" }).nombre).toBe("ninguno");
    expect(comprobadorDelEntorno({}).nombre).toBe("ninguno");
  });

  it("un bot no pasa; una persona sí; si BotID falla, no pasa y lo dice (no se finge un envío)", async () => {
    const bot = comprobadorBotId(async () => ({ isBot: true, isHuman: false, isVerifiedBot: false, bypassed: false }));
    expect(await bot.comprobar({ ficha: null, ipHuella: "x" })).toEqual({ ok: false });
    const persona = comprobadorBotId(async () => ({ isBot: false, isHuman: true, isVerifiedBot: false, bypassed: false }));
    expect(await persona.comprobar({ ficha: null, ipHuella: "x" })).toEqual({ ok: true });
    vi.spyOn(console, "error").mockImplementation(() => {});
    const roto = comprobadorBotId(async () => {
      throw new Error("VERCEL_OIDC_TOKEN is not set");
    });
    expect(await roto.comprobar({ ficha: null, ipHuella: "x" })).toEqual({ ok: false, fallo: true });
  });
});
