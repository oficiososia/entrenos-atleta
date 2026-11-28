import { describe, expect, it } from "vitest";

import { comprobadorDelEntorno } from "./anti-bots";
import { correoComercial, correoDeConfirmacion, correoDeEntrega, cuerpoParaResend, enviadorDelEntorno } from "./correo";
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

// El campo trampa y la hora firmada (F-02, S-02) se prueban en anti-bots.test.ts.
describe("anti-bots fuera de Vercel", () => {
  it("sin Vercel ni proveedor pedido, el comprobador deja pasar y se llama «ninguno»", async () => {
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

describe("listo para Resend (decisión del dueño; sin integrar: el enviador sigue siendo el de consola)", () => {
  const D = {
    para: "eva@ejemplo.es",
    carrera: "Zurich Maratón de Sevilla",
    responsable: "Entrenador",
    contacto: "contacto@ejemplo.es",
    paginaUrl: "https://nexo.ejemplo/preparar/maraton-sevilla",
    privacidadUrl: "https://nexo.ejemplo/privacidad#preparar-carrera",
    enlacePersonalUrl: null,
  };
  const REMITENTE = "Entrenador <informes@nexo.ejemplo>";

  it("el correo, tal y como lo pide la API de Resend (un destinatario, texto, cabeceras y la etiqueta del tipo)", () => {
    const c = correoComercial({ ...D, fechaConsentimiento: "1 de diciembre de 2026" }, "Plan de invierno", "Hola", "https://x/baja", "https://x/api/baja", "https://x/aviso");
    expect(cuerpoParaResend(c, REMITENTE, "contacto@ejemplo.es")).toEqual({
      from: REMITENTE,
      to: ["eva@ejemplo.es"],
      reply_to: "contacto@ejemplo.es",
      subject: "Plan de invierno",
      text: c.texto,
      headers: c.cabeceras,
      tags: [{ name: "tipo", value: "comercial" }],
    });
    expect(cuerpoParaResend(correoDeEntrega(D, "https://x/i", null, null), REMITENTE)).not.toHaveProperty("headers");
  });

  it("nada de lo que escriba alguien llega a una cabecera: el asunto en una línea y un destinatario de forma estricta", () => {
    const c = correoDeConfirmacion({ ...D, carrera: "Carrera\r\nBcc: otro@ejemplo.es" }, "https://x/c", null);
    expect(cuerpoParaResend(c, REMITENTE).subject).not.toMatch(/[\r\n]/);
    for (const para of ["a@b.es, c@d.es", "a@b.es\r\nBcc: c@d.es", "<a@b.es>", ""]) {
      expect(() => cuerpoParaResend({ ...c, para }, REMITENTE)).toThrow(/destinatario/);
    }
  });
});
