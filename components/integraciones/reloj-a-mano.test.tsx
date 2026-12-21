import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { RelojAMano } from "@/components/integraciones/reloj-a-mano";
import { DescargarParaMiReloj } from "@/components/descargar-al-reloj/descargar-para-mi-reloj";

/**
 * Integraciones sin alta de OAuth: la tarjeta que sustituye al asistente que
 * no se podía terminar. Lo que se comprueba es el HTML del servidor.
 */
describe("RelojAMano", () => {
  it("dice que lo automático llegará pronto y ofrece descargar y subir", () => {
    const html = renderToStaticMarkup(createElement(RelojAMano, { enlazadoAntes: false }));
    expect(html).toContain("Conexión automática");
    expect(html).toContain("Pronto");
    expect(html).toContain('href="/ayuda/reloj"');
    expect(html).toContain("Descargar para mi reloj");
    expect(html).toContain('href="/actividades?subir=1"');
    expect(html).toContain("Subir actividad");
  });

  it("sin el bucle del asistente ni «Conectado»", () => {
    const html = renderToStaticMarkup(createElement(RelojAMano, { enlazadoAntes: true }));
    expect(html).not.toContain("Ya lo he hecho");
    expect(html).not.toContain("Vuelve a probar");
    expect(html).not.toContain("Conectado");
  });

  it("a quien se enlazó a mano antes del 20-dic le dice que ese enlace está en pausa", () => {
    expect(renderToStaticMarkup(createElement(RelojAMano, { enlazadoAntes: true }))).toContain("en pausa");
    expect(renderToStaticMarkup(createElement(RelojAMano, { enlazadoAntes: false }))).not.toContain("en pausa");
  });
});

describe("DescargarParaMiReloj con otro disparador (el acceso de «Hoy»)", () => {
  it("pinta el disparador que le dan, con lo que abre la hoja", () => {
    const html = renderToStaticMarkup(
      createElement(DescargarParaMiReloj, {
        id: "a1",
        titulo: "Rodaje",
        disponibilidad: { ok: true, formatos: ["fit"] },
        disparador: (p) => createElement("button", { type: "button", "data-tour": "hoy-reloj", ...p }, "Acceso"),
      }),
    );
    expect(html).toContain('data-tour="hoy-reloj"');
    expect(html).toContain('aria-label="Descargar «Rodaje» para mi reloj"');
    expect(html).toContain('aria-haspopup="dialog"');
  });
});
