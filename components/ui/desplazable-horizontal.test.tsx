import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { DesplazableHorizontal } from "@/components/ui/desplazable-horizontal";

type Props = Parameters<typeof DesplazableHorizontal>[0];

/**
 * La fila deslizable en el HTML del servidor: el grupo nombrado y las dos
 * flechas con su nombre y `aria-controls` a la pista, ESCONDIDAS hasta que el
 * cliente mide que hay más a ese lado (sin medir no se promete nada).
 */
describe("DesplazableHorizontal", () => {
  const html = renderToStaticMarkup(
    createElement(
      DesplazableHorizontal,
      // `children` llega como tercer argumento; el tipo de las props lo pide igual.
      { etiqueta: "Día", anteriores: "Ver días anteriores", siguientes: "Ver días siguientes" } as Props,
      createElement("button", { type: "button" }, "Hoy"),
    ),
  );

  it("la pista es un grupo con nombre y lleva los hijos", () => {
    expect(html).toMatch(/role="group" aria-label="Día"/);
    expect(html).toContain(">Hoy</button>");
  });

  it("las flechas tienen nombre, controlan la pista y empiezan escondidas", () => {
    const id = /id="([^"]+)" role="group"/.exec(html)?.[1];
    expect(id).toBeTruthy();
    for (const nombre of ["Ver días anteriores", "Ver días siguientes"]) {
      const flecha = new RegExp(`<button[^>]*aria-label="${nombre}"[^>]*>`).exec(html)?.[0] ?? "";
      expect(flecha).toContain(`aria-controls="${id}"`);
      expect(flecha).toContain("hidden");
    }
  });
});
