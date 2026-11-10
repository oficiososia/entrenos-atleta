import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { MenuDeAcciones } from "@/components/ui/menu-de-acciones";

/**
 * El menú «⋯» tal como sale del servidor: cerrado, un botón de icono de 44×44
 * que se anuncia como «Más acciones» y como botón de menú, y sin el menú en el
 * HTML (lo destructivo no está a la vista ni a un toque).
 */
describe("MenuDeAcciones", () => {
  it("cerrado: botón de menú de 44×44 con nombre, y ninguna acción a la vista", () => {
    const html = renderToStaticMarkup(
      createElement(MenuDeAcciones, {
        acciones: [{ etiqueta: "Eliminar", peligro: true, alElegir: () => {} }],
      }),
    );
    expect(html).toContain('aria-label="Más acciones"');
    expect(html).toContain('aria-haspopup="menu"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain("size-[var(--control-chip)]");
    expect(html).toContain("diana");
    expect(html).not.toContain('role="menu"');
    expect(html).not.toContain("Eliminar");
  });
});
