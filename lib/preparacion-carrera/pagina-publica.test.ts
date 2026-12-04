import { describe, expect, it, vi } from "vitest";

import { comprobadorDelEntorno } from "./anti-bots";
import { correoComercial, correoDeEntrega, cuerpoParaResend, enviadorDelEntorno } from "./correo";
import { fotoDePortada } from "./foto-de-portada";
import { configuracionPublica, entrenadorDeLaFicha, estadoDeLaPeticion, formularioEncendido } from "./pagina-publica";

const SECRETO = "s".repeat(24);

describe("la página pública: el secreto en el servidor, el interruptor en la base", () => {
  it("sin secreto (o corto): apagada; con él, la configuración (sin entrenador: sale de la dirección)", () => {
    expect(configuracionPublica({})).toBeNull();
    expect(configuracionPublica({ PREPARAR_CARRERA_DB_SECRET: "corto" })).toBeNull();
    const c = configuracionPublica({ PREPARAR_CARRERA_DB_SECRET: SECRETO });
    expect(c).toMatchObject({ secreto: SECRETO });
    expect(c).not.toHaveProperty("entrenador");
    // El nombre del entrenador NO es una constante: sale de la dirección (la base).
    expect(c).not.toHaveProperty("responsable");
  });

  it("el formulario de un entrenador: lo dice la base, con SU nombre; una dirección sin forma ni pregunta", async () => {
    const llamadas: Array<[string, Record<string, unknown>]> = [];
    const cliente = (data: unknown, error: { message: string; code?: string } | null = null) => ({
      rpc: async (fn: string, args: Record<string, unknown> = {}) => {
        llamadas.push([fn, args]);
        return { data, error };
      },
    });
    // Sin la 52 (sin `entrega_automatica`), apagada: la primera capa de siempre.
    expect(await formularioEncendido(cliente({ nombre: "Borja Langarica Gines" }), SECRETO, "borja")).toEqual({ nombre: "Borja Langarica Gines", entregaAutomatica: false, conRetraso: false });
    expect(await formularioEncendido(cliente({ nombre: "Borja Langarica Gines", entrega_automatica: true }), SECRETO, "borja")).toEqual({ nombre: "Borja Langarica Gines", entregaAutomatica: true, conRetraso: false });
    // (55) Con retraso, la capa de «a la hora que te decimos».
    expect(await formularioEncendido(cliente({ nombre: "Borja Langarica Gines", entrega_automatica: true, retraso_min: 120 }), SECRETO, "borja")).toEqual({ nombre: "Borja Langarica Gines", entregaAutomatica: true, conRetraso: true });
    expect(await formularioEncendido(cliente({ nombre: "Borja Langarica Gines", entrega_automatica: true, retraso_min: 0 }), SECRETO, "borja")).toMatchObject({ conRetraso: false });
    expect(llamadas[0]).toEqual(["informe_publico_formulario", { p_secreto: SECRETO, p_entrenador: "borja" }]);
    expect(await formularioEncendido(cliente(null), SECRETO, "borja")).toBeNull();
    // Un nombre que no es de persona (un correo, un usuario): como si no tuviera; no se pinta un formulario sin responsable.
    expect(await formularioEncendido(cliente({ nombre: "borja@club.es" }), SECRETO, "borja")).toBeNull();
    expect(await formularioEncendido(cliente(true), SECRETO, "borja")).toBeNull();
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await formularioEncendido(cliente(null, { message: "no existe", code: "PGRST202" }), SECRETO, "borja")).toBeNull();
    const antes = llamadas.length;
    for (const mala of ["Borja", "a".repeat(41), "-x-", "mis datos", ""]) {
      expect(await formularioEncendido(cliente({ nombre: "X Y" }), SECRETO, mala), mala).toBeNull();
    }
    expect(llamadas.length).toBe(antes);
  });

  it("el entrenador de una ficha: de la base; ficha mala o sin la 50, null («tu entrenador»)", async () => {
    const llamadas: string[] = [];
    const cliente = (data: unknown, error: { message: string; code?: string } | null = null) => ({
      rpc: async (fn: string) => {
        llamadas.push(fn);
        return { data, error };
      },
    });
    const ficha = "a".repeat(64);
    expect(await entrenadorDeLaFicha(cliente("Ana Pérez"), SECRETO, ficha)).toBe("Ana Pérez");
    expect(llamadas).toEqual(["peticion_informe_entrenador"]);
    expect(await entrenadorDeLaFicha(cliente(null), SECRETO, ficha)).toBeNull();
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await entrenadorDeLaFicha(cliente(null, { message: "no existe", code: "PGRST202" }), SECRETO, ficha)).toBeNull();
    expect(await entrenadorDeLaFicha(cliente("Ana"), SECRETO, "no-es-ficha")).toBeNull();
    expect(llamadas.length).toBe(3);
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
    paginaUrl: "https://nexo.ejemplo/preparar/borja/maraton-sevilla",
    privacidadUrl: "https://nexo.ejemplo/privacidad#preparar-carrera",
    enlacePersonalUrl: "https://nexo.ejemplo/preparar/mis-datos/abc",
  };

  it("el enviador del entorno es el de consola y no envía", async () => {
    const e = enviadorDelEntorno({});
    expect(e.real).toBe(false);
    expect(await e.enviar(correoDeEntrega(D, "https://x/informe", null, null))).toEqual({ enviado: false });
  });

  it("la entrega: sin ofertas ni cifras (la confirmación por correo se retiró el 30-nov)", () => {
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
    paginaUrl: "https://nexo.ejemplo/preparar/borja/maraton-sevilla",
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
    const c = correoDeEntrega({ ...D, carrera: "Carrera\r\nBcc: otro@ejemplo.es" }, "https://x/i", null, null);
    expect(cuerpoParaResend(c, REMITENTE).subject).not.toMatch(/[\r\n]/);
    for (const para of ["a@b.es, c@d.es", "a@b.es\r\nBcc: c@d.es", "<a@b.es>", ""]) {
      expect(() => cuerpoParaResend({ ...c, para }, REMITENTE)).toThrow(/destinatario/);
    }
  });
});

describe("el estado del enlace personal (formulario sin correo, 30-nov)", () => {
  it("listo solo con lo entregado (estado listo Y plan); rechazado con su fecha; si no, pendiente", () => {
    expect(estadoDeLaPeticion(null)).toBe("pendiente");
    expect(estadoDeLaPeticion({ estado: "pendiente", cifras: null })).toBe("pendiente");
    expect(estadoDeLaPeticion({ estado: "listo", cifras: null })).toBe("pendiente");
    expect(estadoDeLaPeticion({ estado: "listo", cifras: { plan: {} } })).toBe("listo");
    expect(estadoDeLaPeticion({ estado: "pendiente", rechazado_at: "2026-12-01T10:00:00Z" })).toBe("rechazado");
    // Lo entregado sigue a la vista aunque luego se rechace otra petición (D6).
    expect(estadoDeLaPeticion({ estado: "listo", cifras: { plan: {} }, rechazado_at: "2026-12-01T10:00:00Z" })).toBe("listo");
  });
});

describe("la foto de la portada: la de la guía, del SITIO de la carrera o ninguna", () => {
  it("Valencia lleva la suya, con autor y licencia; una carrera sin lugar, ninguna", () => {
    const f = fotoDePortada("maraton-valencia");
    expect(f?.src).toMatch(/^https:\/\//);
    expect(f?.autor).toBeTruthy();
    expect(f?.licencia).toBeTruthy();
    expect(fotoDePortada("carrera-que-no-existe")).toBeNull();
  });
});
