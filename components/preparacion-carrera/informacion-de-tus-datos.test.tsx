/**
 * La información de protección de datos del formulario público por capas (4-dic;
 * art. 11 LOPDGDD, WP260 rev.01 §§ 35-38; TEXTOS §1.1, CHECKLIST A-02): junto a la
 * casilla, UNA línea (responsable, para qué y dónde están los derechos) con el enlace
 * a la completa EN OTRA PESTAÑA; la completa, entera, en su página. Ninguna capa dice
 * nada de la revisión del entrenador. Los textos son los de `lib/consentimientos/textos.ts`.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ENLACES_A_GOOGLE_MAPS } from "@/lib/consentimientos/textos";

import { FormularioPublico } from "./formulario-publico";
import { PaginaDeInformacionCompleta } from "./informacion-de-tus-datos";
import { rutaDeLaInformacionCompleta } from "./pagina-del-formulario";

const accion = async () => null;

function formulario(entregaAutomatica = false) {
  return renderToStaticMarkup(
    <FormularioPublico
      accion={accion}
      clave="maraton-valencia"
      abiertoEn="x"
      responsable="Borja Pérez"
      textoCasillaInforme="He leído la información sobre protección de datos y las condiciones del plan."
      textoCasillaComercial="Sí, quiero…"
      triatlon={false}
      productos={null}
      conCorreo={false}
      privacidadHref="/preparar/borja/privacidad"
      condicionesHref="/preparar/condiciones?de=borja"
      entregaAutomatica={entregaAutomatica}
    />,
  );
}

/** El texto de la primera capa (la línea marcada). */
function primeraCapa(html: string): string {
  const m = /<p[^>]*data-primera-capa[^>]*>([\s\S]*?)<\/p>/.exec(html);
  expect(m).not.toBeNull();
  return m![1]!.replace(/<[^>]+>/g, "");
}

describe("la primera capa del formulario público", () => {
  it("una línea: responsable, para qué y dónde están los derechos y lo demás, con el enlace", () => {
    const html = formulario();
    expect(primeraCapa(html)).toBe("Responsable: Borja Pérez. Para preparar tu plan. Tus derechos y todo lo demás, en Información sobre tus datos (se abre en otra pestaña).");
    // Ni recuadro ni título ni «borrador»; lo largo, fuera.
    expect(html).not.toContain("Información básica sobre protección de datos");
    expect(html).not.toContain("Texto en borrador");
    expect(html).not.toMatch(/Nominatim|Google Maps|cláusulas contractuales|Hasta 30 días|La IA nunca recibe/);
    expect(html).toContain("Pedir mi plan");
    expect(html).not.toContain("Pedir mi informe");
  });

  it("los dos enlaces (la información completa y las condiciones) abren otra pestaña: el formulario se queda como estaba", () => {
    const html = formulario();
    expect(html).toMatch(/<a [^>]*href="\/preparar\/borja\/privacidad"[^>]*target="_blank"[^>]*rel="noopener"|<a [^>]*target="_blank"[^>]*href="\/preparar\/borja\/privacidad"/);
    expect(html).toMatch(/href="\/preparar\/condiciones\?de=borja"[^>]*target="_blank"|target="_blank"[^>]*href="\/preparar\/condiciones\?de=borja"/);
  });

  it("con o sin la entrega automática, la misma línea y NADA de la revisión en la página", () => {
    for (const auto of [false, true]) {
      const html = formulario(auto);
      expect(primeraCapa(html)).toContain("Responsable: Borja Pérez. Para preparar tu plan.");
      expect(html).not.toMatch(/revisad|lo revisa|revisarlo|entrega automática/i);
    }
  });
});

describe("la página de la información completa", () => {
  it("la tabla entera de TEXTOS §1.1 con las circunstancias del formulario, y el enlace a la política", () => {
    const html = renderToStaticMarkup(
      <PaginaDeInformacionCompleta circunstancias={{ responsable: "Borja Pérez", contacto: "datos@ejemplo.es", conHotel: true, conCorreo: false, entregaAutomatica: false }} />,
    );
    for (const titulo of ["Responsable", "Para qué", "Por qué podemos", "Quién más los trata", "Perfil", "Cuánto tiempo", "Tus derechos", "Más información"]) expect(html).toContain(`<dt>${titulo}</dt>`);
    expect(html).toContain("Nominatim, de la Fundación OpenStreetMap");
    expect(html).toContain("<strong>La IA nunca recibe tu nombre, tu correo ni dónde te alojas.</strong>");
    expect(html).toContain(ENLACES_A_GOOGLE_MAPS);
    expect(html).toContain('href="/privacidad#preparar-carrera"');
    expect(html).not.toContain("Texto en borrador");
    expect(html).toContain("parte del texto lo redacta una inteligencia artificial");
    expect(html).not.toMatch(/revisad|lo revisa|revisarlo/);
  });

  it("su ruta: la del entrenador, o la de la muestra (con `?auto=1` si la entrega es automática)", () => {
    expect(rutaDeLaInformacionCompleta("borja", true)).toBe("/preparar/borja/privacidad");
    expect(rutaDeLaInformacionCompleta(null, false)).toBe("/formulario-de-muestra/privacidad");
    expect(rutaDeLaInformacionCompleta(null, true)).toBe("/formulario-de-muestra/privacidad?auto=1");
  });
});
