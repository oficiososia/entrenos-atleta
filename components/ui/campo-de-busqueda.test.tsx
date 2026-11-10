import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CampoDeBusqueda } from "@/components/ui/campo-de-busqueda";

/**
 * La cápsula de búsqueda: un `<form role="search">` con el campo y el botón
 * dentro; la lupa con nombre accesible y, con texto, sin `aria-label` (el
 * texto lo nombra). La forma va en `data-forma` (el CSS saca de ahí el radio).
 */
const base = { valor: "", alCambiar: () => {}, alBuscar: () => {}, etiqueta: "Buscar un municipio" };

describe("CampoDeBusqueda", () => {
  it("es un buscador con campo y lupa nombrada, en píldora por defecto", () => {
    const html = renderToStaticMarkup(createElement(CampoDeBusqueda, base));
    expect(html).toContain('role="search"');
    expect(html).toContain('type="search"');
    expect(html).toContain('aria-label="Buscar un municipio"');
    expect(html).toContain('aria-label="Buscar"');
    expect(html).toContain('data-forma="pildora"');
  });

  it("con texto en el botón no repite el nombre y respeta la forma interior y el vidrio", () => {
    const html = renderToStaticMarkup(
      createElement(CampoDeBusqueda, { ...base, textoBoton: "Buscar", forma: "interior", material: "vidrio" }),
    );
    expect(html).not.toContain('aria-label="Buscar"');
    expect(html).toContain('data-forma="interior"');
    expect(html).toContain("vidrio-pastilla");
  });

  it("buscando, el botón está ocupado y desactivado", () => {
    const html = renderToStaticMarkup(createElement(CampoDeBusqueda, { ...base, buscando: true }));
    expect(html).toContain('aria-busy="true"');
    expect(html).toMatch(/<button[^>]*disabled/);
  });

  it("apagado (falta texto) se ve gris pero no bloquea el envío: Enter sigue llegando a quien valida", () => {
    const html = renderToStaticMarkup(createElement(CampoDeBusqueda, { ...base, botonDesactivado: true }));
    expect(html).toContain('aria-disabled="true"');
    expect(html).not.toMatch(/<button[^>]*\sdisabled=""/);
  });
});
