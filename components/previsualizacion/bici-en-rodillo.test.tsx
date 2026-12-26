import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { BiciEnRodillo } from "@/components/previsualizacion/bici-en-rodillo";
import { parseWorkoutDescription } from "@/lib/workouts/parser";

/** El antes / después de «Hacerlo en rodillo». Preparado, sin conectar a ninguna pantalla. */
function pintar(texto: string, conPotencia = true) {
  const p = parseWorkoutDescription(texto, "ciclismo");
  return renderToStaticMarkup(
    createElement(BiciEnRodillo, { entrada: { structure: p.structure, estado: p.status, textos: { descripcion: texto, notas: p.executionNotes }, conPotencia } }),
  );
}

describe("BiciEnRodillo", () => {
  it("pinta las dos versiones con su duración y el resumen", () => {
    const html = pintar("120' continuo Z2");
    expect(html).toContain("En la calle");
    expect(html).toContain("En rodillo");
    expect(html).toContain("2:00 h en calle → 1:42 h en rodillo, mismo trabajo en Z2.");
    expect(html.match(/role="img"/g)).toHaveLength(2);
    expect(html).toContain("Para hacerla bien");
  });

  it("las bajadas sin medida salen como «+ bajadas» en la calle", () => {
    expect(pintar("4x2’ progresivo PZ5 a PZ6 cuesta 5-7% r= bajada")).toContain("8 min + bajadas");
  });

  it("si no se convierte, solo la explicación", () => {
    const html = pintar("salida en grupo 3h");
    expect(html).toContain("Es una salida en grupo");
    expect(html).not.toContain("En rodillo</span>");
  });
});
