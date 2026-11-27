import { describe, expect, it } from "vitest";

import { CAMPO_TIEMPO, CAMPO_TRAMPA, comprobadorDelEntorno, pareceUnBot } from "./anti-bots";
import { correoComercial, correoDeConfirmacion, correoDeEntrega, enviadorDelEntorno } from "./correo";
import { configuracionPublica } from "./pagina-publica";

const SECRETO = "s".repeat(24);
const ENTRENADOR = "11111111-2222-3333-4444-555555555555";

describe("el interruptor de la página pública (APAGADA por defecto)", () => {
  it("sin PREPARAR_CARRERA_PUBLICO=1, sin secreto o sin entrenador: apagada", () => {
    expect(configuracionPublica({})).toBeNull();
    expect(configuracionPublica({ PREPARAR_CARRERA_PUBLICO: "1", PREPARAR_CARRERA_DB_SECRET: SECRETO })).toBeNull();
    expect(configuracionPublica({ PREPARAR_CARRERA_PUBLICO: "1", PREPARAR_CARRERA_ENTRENADOR_ID: ENTRENADOR })).toBeNull();
    expect(configuracionPublica({ PREPARAR_CARRERA_PUBLICO: "0", PREPARAR_CARRERA_DB_SECRET: SECRETO, PREPARAR_CARRERA_ENTRENADOR_ID: ENTRENADOR })).toBeNull();
  });

  it("con los tres, encendida", () => {
    expect(configuracionPublica({ PREPARAR_CARRERA_PUBLICO: "1", PREPARAR_CARRERA_DB_SECRET: SECRETO, PREPARAR_CARRERA_ENTRENADOR_ID: ENTRENADOR })).toMatchObject({ entrenador: ENTRENADOR, secreto: SECRETO });
  });
});

describe("anti-bots sin proveedor (F-02)", () => {
  const f = (o: Record<string, string>) => ({ get: (k: string) => o[k] ?? null });
  it("el campo trampa relleno o un envío en menos de 4 s es un bot", () => {
    expect(pareceUnBot(f({ [CAMPO_TRAMPA]: "http://spam", [CAMPO_TIEMPO]: "1000" }), 60_000)).toBe("campo_trampa");
    expect(pareceUnBot(f({ [CAMPO_TIEMPO]: "58000" }), 60_000)).toBe("demasiado_rapido");
    expect(pareceUnBot(f({}), 60_000)).toBe("demasiado_rapido");
    expect(pareceUnBot(f({ [CAMPO_TIEMPO]: "50000" }), 60_000)).toBeNull();
  });

  it("sin proveedor elegido, el comprobador deja pasar y se llama «ninguno»", async () => {
    const c = comprobadorDelEntorno({});
    expect(c.nombre).toBe("ninguno");
    expect((await c.comprobar({ ficha: null, ipHuella: "x" })).ok).toBe(true);
  });
});

describe("los correos (sin proveedor: no sale nada)", () => {
  const D = {
    para: "eva@ejemplo.es",
    carrera: "Zurich Maratón de Sevilla",
    responsable: "Entrenador",
    contacto: "contacto@ejemplo.es",
    paginaUrl: "https://nexo.ejemplo/preparar/maraton-sevilla",
    privacidadUrl: "https://nexo.ejemplo/privacidad#preparar-carrera",
    enlacePersonalUrl: "https://nexo.ejemplo/preparar/mis-datos/abc",
  };

  it("el enviador del entorno es el de consola y no envía", async () => {
    const e = enviadorDelEntorno({});
    expect(e.real).toBe(false);
    expect(await e.enviar(correoDeConfirmacion(D, "https://x/confirmar", null))).toEqual({ enviado: false });
  });

  it("confirmación: «solo el informe» solo si marcó la casilla; sin ofertas ni cifras", () => {
    expect(correoDeConfirmacion(D, "https://x/c", null).texto).not.toContain("solo el informe");
    expect(correoDeConfirmacion(D, "https://x/c", "https://x/c?solo=informe").texto).toContain("confirma solo el informe");
    const entrega = correoDeEntrega(D, "https://x/informe", "14 de febrero de 2027", "https://x/sin-d7");
    expect(entrega.texto).not.toMatch(/g\/h|oferta|plazas/);
    expect(entrega.cabeceras).toEqual({});
  });

  it("el comercial lleva su pie y la baja en un clic (RFC 8058)", () => {
    const c = correoComercial({ ...D, fechaConsentimiento: "1 de diciembre de 2026" }, "Plazas", "Hola", "https://x/baja", "https://x/api/baja", "https://x/aviso-legal");
    expect(c.cabeceras["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(c.cabeceras["List-Unsubscribe"]).toContain("<https://x/api/baja>");
    expect(c.texto).toContain("Darme de baja");
  });
});
