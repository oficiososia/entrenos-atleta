import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { ENLACES_A_GOOGLE_MAPS, VERSIONES } from "@/lib/consentimientos/textos";
import { CONTACTO_DATOS } from "@/lib/legal/titular";

import PrivacidadPage from "./page";

// «Volver» (MarcoLegal) usa el router del cliente: aquí solo se pinta el texto.
vi.mock("next/navigation", () => ({ useRouter: () => ({ back: () => {}, push: () => {} }) }));

/**
 * La política publica «Preparar la carrera» (VALIDACION-DATOS.md §10,
 * decisión P-4 del dueño) y dice lo que el código hace (art. 5.1.a RGPD):
 * quién redacta y con qué garantía, el chat solo con 18, la puerta de salud,
 * que el entrenador lee el chat desde que se acepta esta versión, los plazos
 * y BotID. Con la versión nueva sube la de `terminos` (el aviso en la app).
 */

const html = renderToStaticMarkup(<PrivacidadPage />)
  .replace(/<[^>]+>/g, " ")
  .replace(/&quot;/g, '"')
  .replace(/&#x27;/g, "'")
  .replace(/\s+/g, " ");
const marcado = renderToStaticMarkup(<PrivacidadPage />);

describe("la política: Preparar la carrera", () => {
  it("versión nueva y el apartado con su ancla, antes de «Cambios en esta política»", () => {
    // 2-dic (migración 52): la entrega automática del formulario público sube la versión del texto; 3-dic (55), con retraso.
    expect(html).toContain("privacidad-2026-12-14.1");
    expect(html).toContain("14 de diciembre de 2026");
    expect(html).not.toMatch(/sin que él lo haya revisado|lo revisa|revisarlo/);
    // VALIDACION-PESO §6: el peso no se recibe; la calculadora cuenta en su dispositivo.
    expect(html).toContain("No recibimos tu peso. Si lo escribes en la calculadora del plan, la cuenta se hace en tu dispositivo y no se envía ni se guarda.");
    expect(marcado).toContain('id="preparar-carrera"');
    expect(html.indexOf("14. Preparar la carrera")).toBeGreaterThan(0);
    expect(html.indexOf("15. Cambios en esta política")).toBeGreaterThan(html.indexOf("14. Preparar la carrera"));
  });

  it("la IA: Anthropic Ireland y Anthropic, PBC, cláusulas tipo y cómo pedir copia; nada de DPF para Anthropic", () => {
    expect(html).toContain("Anthropic Ireland, Limited");
    expect(html).toContain("Anthropic, PBC");
    expect(html).toMatch(/cláusulas contractuales tipo de la Comisión Europea: pide una copia en/);
    expect(html).toContain(CONTACTO_DATOS);
    expect(html).toContain("no entrena sus modelos con ello");
    expect(html).toContain("lo borra a los 30 días");
  });

  it("el chat: solo con 18, la puerta de salud y que lo lee el entrenador desde esta versión", () => {
    expect(html).toContain("Solo con 18 años o más; si no, te contestan reglas fijas, sin IA.");
    expect(html).toContain("no se envía a la IA ni se guarda su texto");
    expect(html).toContain("Tu entrenador puede leer tus conversaciones del chat");
    expect(html).toContain("desde que aceptas esta versión de la política");
  });

  it("plazos, derechos, externos y BotID", () => {
    expect(html).toContain("hasta 30 días después de la carrera y nunca más de 12 meses");
    expect(html).toContain("el chat, 30 días desde cada mensaje");
    expect(html).toContain("Solo con 14 años o más.");
    expect(html).toContain("Vercel BotID");
    // Lo de la página pública ({pública} en la validación) espera a que se encienda.
    expect(html).not.toContain("{pública}");
  });

  it("«dónde te alojas» (VALIDACION-DATOS §13): solo un punto, nunca la dirección; Nominatim nombrado; ni IA ni más plazo", () => {
    expect(html).toMatch(/guardamos solo un punto aproximado \(unos 100 m\), nunca la dirección ni el nombre del alojamiento/);
    expect(html).toMatch(/lo escrito no se guarda/);
    expect(html).toContain("sin piso ni puerta");
    expect(html).toMatch(/El punto no va a la IA/);
    expect(html).toMatch(/se borra con el plan/);
    // Punto 6: el destinatario, su país y lo que dice su política.
    expect(html).toMatch(/Nominatim , el buscador de direcciones de OpenStreetMap, de la Fundación OpenStreetMap \(Reino Unido\)/);
    expect(html).toContain("Recibe desde nuestros servidores ese texto, nunca quién eres");
    // El Reino Unido tiene decisión de adecuación (art. 45): la frase general del punto 6 la cubre.
    expect(html).toContain("para Suiza y el Reino Unido, la decisión de adecuación");
  });

  it("los enlaces a Google Maps (2-dic): la línea de transparencia, junto a «Dónde te alojas»; sin subir la versión", () => {
    expect(html).toContain(ENLACES_A_GOOGLE_MAPS);
    expect(html.indexOf("Los enlaces a Google Maps.")).toBeGreaterThan(html.indexOf("Dónde te alojas (opcional)."));
    // Informativo, sin destinatario nuevo de nuestros datos: no subió la versión (la del 2-dic es por la entrega automática, migración 52; la del 3-dic, por su retraso, la 55).
    expect(VERSIONES.terminos).toBe("terminos-2026-12-01.1");
    expect(html).toContain("privacidad-2026-12-14.1");
  });

  it("la versión de términos (la que se pide al entrar) es de la misma fecha o posterior", () => {
    // 1-dic: dato y destinatario nuevos ⇒ se vuelve a pedir (art. 12.1 y la promesa del punto 15).
    expect(VERSIONES.terminos >= "terminos-2026-12-01.1").toBe(true);
    // La RLS del chat compara con `>=`: la nueva sigue dejando leer el chat (migración 20261129130000).
    expect(VERSIONES.terminos >= "terminos-2026-11-29.1").toBe(true);
  });
});

describe("(14-dic) la IA va con Claude; OpenAI solo dictado y búsqueda en la metodología", () => {
  it("el copiloto, los borradores y Dónde entrenar los hace Claude; OpenAI ya no hace el copiloto", () => {
    expect(html).toContain("El copiloto y los borradores de respuesta también los hace Claude , de Anthropic");
    expect(html).toContain("inteligencia artificial (Claude, de Anthropic) solo cuando no entiende tu frase");
    expect(html).toContain("el copiloto y los borradores de respuesta de tu entrenador y el buscador de Dónde entrenar");
    expect(html).toContain("pasar a texto su dictado por voz y la búsqueda del copiloto en la biblioteca de metodología");
    expect(html).not.toMatch(/OpenAI \(EE\. UU\.\) — el copiloto/);
    expect(html).not.toContain("Lo demás lo hace el modelo de lenguaje de OpenAI");
  });

  it("no sube la versión de términos (el aviso en la app lo decide el dueño)", () => {
    expect(VERSIONES.terminos).toBe("terminos-2026-12-01.1");
    expect(VERSIONES.ia_salud).toBe("ia-salud-2026-11-10.1");
  });
});

describe("(55) el aviso por correo en la política: solo con Resend configurado", () => {
  it("sin las dos variables, ni el párrafo ni Resend; con ellas, los dos y la versión con «-c»", () => {
    expect(html).not.toContain("El aviso por correo (opcional");
    expect(html).not.toContain("Resend");
    vi.stubEnv("RESEND_API_KEY", "re_1234567890");
    vi.stubEnv("CORREO_REMITENTE", "Nexo <avisos@nexo.example>");
    const con = renderToStaticMarkup(<PrivacidadPage />).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    vi.unstubAllEnvs();
    expect(con).toContain("El aviso por correo (opcional, 18 años o más).");
    expect(con).toContain("Resend (EE. UU.)");
    expect(con).toContain("privacidad-2026-12-14.1-c");
  });
});
