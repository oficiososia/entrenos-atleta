import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AvisosDelChat, Respuesta } from "@/components/preparacion-carrera/chat-de-la-carrera";
import { AVISO_DEL_CHAT_CON_IA, AVISO_DEL_CHAT_SIN_IA, AVISO_DEL_CHAT_SIN_IA_TRAS_IA, AVISO_LO_LEE_EL_ENTRENADOR, CITA_DE_REGLA_PARA_EL_ATLETA, NO_LO_TENGO, RESPUESTA_DE_SALUD } from "@/lib/preparacion-carrera/chat-modelo";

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

  it("sin IA ahora pero con respuestas de IA de antes en el hilo: no dice solo «sin IA» (juicio 29-nov #11)", () => {
    const html = renderToStaticMarkup(<AvisosDelChat conIa={false} hayDeIa />);
    expect(html).toContain(AVISO_DEL_CHAT_SIN_IA_TRAS_IA);
    expect(html).not.toContain(AVISO_DEL_CHAT_SIN_IA);
    expect(html).toContain("Redactada por IA");
  });
});

describe("Respuesta: las citas que ve el atleta (juicio 29-nov #10)", () => {
  it("la de una regla sale como «Tu informe», sin su id ni el grado de evidencia; las de la ficha, igual", () => {
    const html = renderToStaticMarkup(
      <Respuesta
        turno={{
          texto: "Respuesta automática, sin IA: esto es lo que dice tu informe.",
          tablas: [],
          citas: [
            { tipo: "regla", texto: "Regla H1 del informe · evidencia muy baja", url: null },
            { tipo: "regla", texto: "Regla R1 del informe · evidencia alta", url: null },
            { tipo: "ficha", texto: "valenciaciudaddelrunning.com", url: "https://www.valenciaciudaddelrunning.com" },
          ],
        }}
      />,
    );
    expect(html).toContain(CITA_DE_REGLA_PARA_EL_ATLETA);
    expect(html.match(new RegExp(CITA_DE_REGLA_PARA_EL_ATLETA, "g"))).toHaveLength(1);
    expect(html).not.toMatch(/evidencia|Regla H1|Regla R1/);
    expect(html).toContain("valenciaciudaddelrunning.com");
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
