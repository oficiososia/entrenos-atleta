import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

import { EstadoDePicos } from "./estado-de-picos";

/** Ninguno de los estados es un esqueleto: siempre se dice algo (23-dic). */
describe("EstadoDePicos", () => {
  it("la primera vez dice que calcula, en una región que se anuncia", () => {
    const html = renderToStaticMarkup(<EstadoDePicos modo="calculando" />);
    expect(html).toContain("Calculando tus curvas… tarda un momento la primera vez.");
    expect(html).toContain('role="status"');
  });

  it("un fallo es un aviso con «Reintentar»", () => {
    const html = renderToStaticMarkup(<EstadoDePicos modo="error" />);
    expect(html).toContain('role="alert"');
    expect(html).toContain("No se pudieron leer tus curvas.");
    expect(html).toContain(">Reintentar</button>");
  });

  it("poniéndose al día no pinta nada propio (la fecha la pone la página)", () => {
    expect(renderToStaticMarkup(<EstadoDePicos modo="al-dia" />)).toBe("");
  });
});
