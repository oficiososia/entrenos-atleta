// @vitest-environment jsdom
/**
 * La información de protección de datos del formulario público por capas (3-dic;
 * TEXTOS §1.1, CHECKLIST A-02): a la vista, antes del botón, solo la capa CORTA y el
 * enlace a la completa EN OTRA PESTAÑA (el formulario no pierde nada); la completa,
 * entera, en su página. Los textos son los de `lib/consentimientos/textos.ts`.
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
      contacto="datos@ejemplo.es"
      textoCasillaInforme="He leído la información básica de protección de datos y las condiciones del informe."
      textoCasillaComercial="Sí, quiero…"
      triatlon={false}
      borrador
      productos={null}
      conCorreo={false}
      privacidadHref="/preparar/borja/privacidad"
      condicionesHref="/preparar/condiciones?de=borja"
      entregaAutomatica={entregaAutomatica}
    />,
  );
}

/** El texto del recuadro de la información básica (de su título al botón). */
function recuadro(html: string): string {
  const desde = html.indexOf("Información básica sobre protección de datos");
  const hasta = html.indexOf("Pedir mi informe");
  expect(desde).toBeGreaterThan(-1);
  expect(hasta).toBeGreaterThan(desde);
  return html.slice(desde, hasta).replace(/<[^>]+>/g, "");
}

describe("la capa corta del formulario público", () => {
  it("a la vista, antes del botón: responsable, para qué, la IA, el perfil, los derechos y el enlace a la completa", () => {
    const r = recuadro(formulario());
    expect(r).toContain("Borja Pérez, entrenador. Contacto: datos@ejemplo.es.");
    expect(r).toContain("tu entrenador lo revisa antes de dártelo");
    expect(r).toContain("La IA nunca recibe tu nombre ni tu correo.");
    expect(r).toContain("No se toma ninguna decisión automática que te afecte.");
    expect(r).toContain("oponerte y llevártelos");
    expect(r).toContain("Información completa sobre tus datos");
    expect(r).toContain("(se abre en otra pestaña)");
    // Lo largo ya no está en el formulario.
    expect(r).not.toMatch(/Nominatim|Google Maps|cláusulas contractuales|Hasta 30 días/);
  });

  it("los dos enlaces (la información completa y las condiciones) abren otra pestaña: el formulario se queda como estaba", () => {
    const html = formulario();
    expect(html).toMatch(/<a [^>]*href="\/preparar\/borja\/privacidad"[^>]*target="_blank"[^>]*rel="noopener"|<a [^>]*target="_blank"[^>]*href="\/preparar\/borja\/privacidad"/);
    expect(html).toMatch(/href="\/preparar\/condiciones\?de=borja"[^>]*target="_blank"|target="_blank"[^>]*href="\/preparar\/condiciones\?de=borja"/);
  });

  it("con la entrega automática encendida, lo dice a la vista y en negrita", () => {
    const html = formulario(true);
    expect(html).toContain("<strong>Ahora mismo Borja Pérez tiene activada la entrega automática</strong>");
    expect(html).toContain("<strong>sin que él lo haya revisado</strong>");
    expect(recuadro(html)).not.toContain("tu entrenador lo revisa antes de dártelo");
  });
});

describe("la página de la información completa", () => {
  it("la tabla entera de TEXTOS §1.1 con las circunstancias del formulario, y el enlace a la política", () => {
    const html = renderToStaticMarkup(
      <PaginaDeInformacionCompleta circunstancias={{ responsable: "Borja Pérez", contacto: "datos@ejemplo.es", conHotel: true, conCorreo: false, entregaAutomatica: false }} borrador />,
    );
    for (const titulo of ["Responsable", "Para qué", "Por qué podemos", "Quién más los trata", "Perfil", "Cuánto tiempo", "Tus derechos", "Más información"]) expect(html).toContain(`<dt>${titulo}</dt>`);
    expect(html).toContain("Nominatim, de la Fundación OpenStreetMap");
    expect(html).toContain("<strong>La IA nunca recibe tu nombre, tu correo ni dónde te alojas.</strong>");
    expect(html).toContain(ENLACES_A_GOOGLE_MAPS);
    expect(html).toContain('href="/privacidad#preparar-carrera"');
    expect(html).toContain("Texto en borrador.");
  });

  it("su ruta: la del entrenador, o la de la muestra (con `?auto=1` si la entrega es automática)", () => {
    expect(rutaDeLaInformacionCompleta("borja", true)).toBe("/preparar/borja/privacidad");
    expect(rutaDeLaInformacionCompleta(null, false)).toBe("/formulario-de-muestra/privacidad");
    expect(rutaDeLaInformacionCompleta(null, true)).toBe("/formulario-de-muestra/privacidad?auto=1");
  });
});
