// @vitest-environment jsdom
/**
 * (55) La espera de la entrega con retraso en el enlace personal: «Tu plan
 * estará listo hacia las HH:MM», los tres recordatorios (WhatsApp, el .ics y
 * «Ábrelo fuera» dentro de Instagram & cía.), sin guardar nada; el aviso por
 * correo, enmascarado y con «Quitar»; y el campo del correo del formulario,
 * ESCONDIDO sin proveedor (y para menores).
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// La recarga sola de la espera usa el router de la app (aquí no hay).
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => undefined }) }));

import { enviadorDelEntorno } from "@/lib/preparacion-carrera/correo";
import type { LoQueTenemos } from "@/lib/preparacion-carrera/pagina-publica";
import { abrirEnChrome, enlaceDeWhatsApp, haciaLas, lineaDeAbrirFuera, mensajeDeWhatsApp, navegadorDeApp, recordatorioIcs, tituloDeLaEspera } from "@/lib/preparacion-carrera/recordatorios";

import { FormularioPublico } from "./formulario-publico";
import { PaginaDelEnlacePersonal } from "./pagina-del-enlace-personal";

const ENLACE = `https://nexo.example/preparar/mis-datos/${"a".repeat(64)}`;
const UA_INSTAGRAM_IOS =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 357.0.0.25.101 (iPhone15,2; iOS 18_1; es_ES; es; scale=3.00; 1179x2556; 654321)";
const UA_INSTAGRAM_ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36 Instagram 357.0.0.25.101 Android";
const UA_FACEBOOK = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/450.0]";
const UA_TIKTOK = "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36 musical_ly_2023 BytedanceWebview/d8a21c6";
const UA_SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";

describe("los recordatorios, puros", () => {
  it("la hora, en España: «hacia las 14:30» hoy; otro día, con el día", () => {
    expect(haciaLas("2026-12-03T13:30:00Z", new Date("2026-12-03T11:00:00Z"))).toBe("hacia las 14:30");
    expect(haciaLas("2026-12-04T08:10:00Z", new Date("2026-12-03T22:00:00Z"))).toBe("el 4 dic hacia las 09:10");
    expect(tituloDeLaEspera("2026-12-03T13:30:00Z", new Date("2026-12-03T11:00:00Z"))).toBe("Tu plan estará listo hacia las 14:30");
  });

  it("el .ics: un evento a esa hora, 15 min, aviso a la hora, el enlace dentro, líneas de 75 y CRLF", () => {
    const ics = recordatorioIcs({ inicio: "2026-12-03T13:30:00Z", carrera: "Maratón Valencia, 2026", enlace: ENLACE, uid: "u-1", ahora: new Date("2026-12-03T11:30:00Z") });
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("DTSTART:20261203T133000Z");
    expect(ics).toContain("DTEND:20261203T134500Z");
    expect(ics).toContain("TRIGGER:PT0M");
    expect(ics).toContain("SUMMARY:Mi plan para Maratón Valencia\\, 2026: ya está listo");
    // Desplegado, el enlace está entero.
    expect(ics.replace(/\r\n /g, "")).toContain(`URL:${ENLACE}`);
    for (const l of ics.split("\r\n")) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
  });

  it("WhatsApp SIN número, con el enlace", () => {
    expect(enlaceDeWhatsApp(mensajeDeWhatsApp("Maratón Valencia", ENLACE))).toBe(`https://wa.me/?text=${encodeURIComponent(`Mi plan para Maratón Valencia: ${ENLACE}`)}`);
  });

  it("el navegador de una app: Instagram, Facebook, TikTok; Safari no", () => {
    expect(navegadorDeApp(UA_INSTAGRAM_IOS)).toEqual({ app: "Instagram", sistema: "ios" });
    expect(navegadorDeApp(UA_INSTAGRAM_ANDROID)).toEqual({ app: "Instagram", sistema: "android" });
    expect(navegadorDeApp(UA_FACEBOOK)).toEqual({ app: "Facebook", sistema: "ios" });
    expect(navegadorDeApp(UA_TIKTOK)).toEqual({ app: "TikTok", sistema: "android" });
    expect(navegadorDeApp(UA_SAFARI)).toBeNull();
    expect(navegadorDeApp(null)).toBeNull();
    expect(lineaDeAbrirFuera({ app: "Instagram", sistema: "ios" })).toBe("Ábrelo en Safari para no perderlo");
    expect(lineaDeAbrirFuera({ app: "Instagram", sistema: "android" })).toBe("Ábrelo en Chrome para no perderlo");
    expect(lineaDeAbrirFuera({ app: "Instagram", sistema: "ios" }, "formulario")).toBe("Estás dentro de Instagram: para no perder tu plan, ábrelo en Safari");
    expect(lineaDeAbrirFuera({ app: "TikTok", sistema: "android" }, "pdf")).toBe("Para guardarlo en PDF, ábrelo en Chrome");
    expect(navegadorDeApp("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36 WhatsApp/2.24.1")).toEqual({ app: "WhatsApp", sistema: "android" });
    expect(abrirEnChrome(ENLACE)).toBe(`intent://nexo.example/preparar/mis-datos/${"a".repeat(64)}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(ENLACE)};end`);
  });
});

const T = {
  peticionId: "p",
  email: null,
  avisoPorCorreo: false,
  tramoEdad: "18_o_mas",
  actualizarD7: true,
  respuestas: {},
  fechaCarrera: "2027-02-21",
  pedidaAt: new Date().toISOString(),
  confirmadaAt: null,
  carrera: { clave: "maraton-sevilla", nombre: "Maratón de Sevilla", edicion: 2027, ciudad: "Sevilla" },
  casillas: [],
  listaComercial: false,
  informe: null,
  estado: "pendiente",
  rechazoMotivo: null,
  preparando: false,
  listoHacia: new Date(Date.now() + 2 * 3600_000).toISOString(),
  avisoListo: "ana.corredora@gmail.com",
  entregadoAt: null,
  crudo: {},
} as unknown as LoQueTenemos;
const nada = async () => undefined;

describe("la página de la espera", () => {
  it("«Pedido. Tu plan estará listo hacia las…», WhatsApp y «Recuérdamelo»; el correo enmascarado con «Quitar»", () => {
    const html = renderToStaticMarkup(
      <PaginaDelEnlacePersonal t={T} ficha={"a".repeat(64)} enlace={ENLACE} entrenador="Borja" contacto="datos@ejemplo.es" borrar={false} nuevo mapas={null} acciones={{ quitarD7: nada, quitarAviso: nada, bajaComercial: nada, borrarTodo: nada }} />,
    );
    expect(html).toMatch(/Pedido\. Tu plan estará listo (el \d+ \w+ )?hacia las \d\d:\d\d/);
    expect(html).toContain("Envíatelo por WhatsApp");
    expect(html).toContain("https://wa.me/?text=");
    expect(html).toContain("Recuérdamelo");
    expect(html).toContain("a•••@gmail.com");
    expect(html).not.toContain("ana.corredora@gmail.com");
    expect(html).toContain("Quitar");
    // El aviso de «Guarda esta página» ya no dice que no se manda por correo.
    expect(html).toContain("Te la mandamos una vez por correo cuando esté listo");
    expect(html).not.toContain("No te la mandamos por correo");
  });

  it("sin hora (la 52, al momento): «Estoy preparando…» y los recordatorios ARRIBA (4-dic: en Instagram, cerrar es perderlo)", () => {
    const html = renderToStaticMarkup(
      <PaginaDelEnlacePersonal t={{ ...T, listoHacia: null, avisoListo: null, preparando: true }} ficha={"a".repeat(64)} enlace={ENLACE} entrenador="Borja" contacto="datos@ejemplo.es" borrar={false} nuevo={false} mapas={null} acciones={{ quitarD7: nada, quitarAviso: nada, bajaComercial: nada, borrarTodo: nada }} />,
    );
    expect(html).toContain("Estoy preparando tu plan…");
    expect(html).toContain("Envíatelo por WhatsApp");
    expect(html).toContain("Recuérdamelo");
    // Arriba: antes de «Cómo va».
    expect(html.indexOf("Envíatelo por WhatsApp")).toBeLessThan(html.indexOf("Cómo va"));
    expect(html).not.toMatch(/revisad|lo revisa|revisarlo/);
  });
});

describe("el campo del correo del formulario", () => {
  const pintar = (conCorreo: boolean) =>
    renderToStaticMarkup(
      <FormularioPublico
        accion={async () => null}
        clave="maraton-valencia"
        abiertoEn="x"
        responsable="Borja"
        textoCasillaInforme="He leído…"
        textoCasillaComercial="Sí, quiero…"
        triatlon={false}
        productos={null}
        conCorreo={conCorreo}
        privacidadHref="/preparar/borja/privacidad"
        entregaAutomatica
        conRetraso
      />,
    );

  it("ESCONDIDO sin configurar Resend (las dos variables): ni la casilla ni el correo en la capa", () => {
    expect(enviadorDelEntorno({}).real).toBe(false);
    expect(enviadorDelEntorno({ RESEND_API_KEY: "re_1234567890" }).real).toBe(false);
    const html = pintar(enviadorDelEntorno({}).real);
    expect(html).not.toContain("aviso_correo");
    expect(html).not.toContain("Avísame por correo");
    expect(html).not.toContain("avisarte cuando esté listo");
    // El campo oculto apunta la entrega con retraso (lo que cambia está en la información completa, no en la página).
    expect(html).toContain('value="retraso"');
  });

  it("aun con Resend, hasta elegir 18 o más no sale (lleva su enlace dentro)", () => {
    expect(pintar(true)).not.toContain("aviso_correo");
  });
});
