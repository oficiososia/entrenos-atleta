import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AvisosDelChat, Respuesta } from "@/components/preparacion-carrera/chat-de-la-carrera";
import { AVISO_DEL_CHAT_CON_IA, AVISO_DEL_CHAT_SIN_IA, AVISO_LO_LEE_EL_ENTRENADOR, NO_LO_TENGO, RESPUESTA_DE_SALUD } from "@/lib/preparacion-carrera/chat-modelo";

/**
 * La hoja del chat (VALIDACION-DATOS §5, §7 y §9): los avisos fijos de arriba
 * (RIA art. 50.1 y 50.5) y la marca legible por máquina de lo que redacta la
 * IA (RIA art. 50.2), que las reglas no llevan.
 */

const sin = { citas: [], tablas: [] };

describe("AvisosDelChat", () => {
  it("con IA: dice que contesta Claude, que puede equivocarse, nada de salud y que lo lee su entrenador", () => {
    const html = renderToStaticMarkup(<AvisosDelChat conIa />);
    expect(html).toContain(AVISO_DEL_CHAT_CON_IA);
    expect(html).toContain(AVISO_LO_LEE_EL_ENTRENADOR);
    expect(html).not.toContain(AVISO_DEL_CHAT_SIN_IA);
  });

  it("sin IA (un menor, o sin clave): contestan las reglas, y lo demás igual", () => {
    const html = renderToStaticMarkup(<AvisosDelChat conIa={false} />);
    expect(html).toContain(AVISO_DEL_CHAT_SIN_IA);
    expect(html).toContain(AVISO_LO_LEE_EL_ENTRENADOR);
    expect(html).not.toContain("Claude");
  });
});

describe("Respuesta: la marca de la IA", () => {
  it("lo que redacta la IA lleva «Redactada por IA» y data-ai-generated", () => {
    const html = renderToStaticMarkup(<Respuesta turno={{ texto: "La consigna cierra a las 07:45.", ...sin }} />);
    expect(html).toContain('data-ai-generated="true"');
    expect(html).toContain("Redactada por IA");
  });

  it("las de reglas, la de salud y «eso no lo tengo», no", () => {
    for (const texto of ["Respuesta automática, sin IA: esto es lo que dice tu informe.", RESPUESTA_DE_SALUD, NO_LO_TENGO]) {
      const html = renderToStaticMarkup(<Respuesta turno={{ texto, ...sin }} />);
      expect(html).not.toContain("data-ai-generated");
      expect(html).not.toContain("Redactada por IA");
    }
  });
});
