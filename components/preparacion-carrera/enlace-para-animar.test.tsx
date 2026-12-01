// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { EnlaceParaAnimar } from "./enlace-para-animar";

const gestionar = async () => null;

describe("EnlaceParaAnimar", () => {
  it("antes de crear: qué ven, qué no, hasta cuándo y «Crear el enlace» (nada sale sin pulsarlo)", () => {
    const html = renderToStaticMarkup(<EnlaceParaAnimar gestionar={gestionar} vivo={null} caducaria="2026-12-08T12:00:00.000Z" />);
    expect(html).toContain("No ven");
    expect(html).toContain("tu salud ni tu plan de comida");
    expect(html).toContain("el martes, 8 de diciembre");
    expect(html).toContain("Crear el enlace");
    expect(html).not.toContain("Quitar el enlace");
  });

  it("con uno vivo: crear otro (el de antes deja de valer) o quitarlo", () => {
    const html = renderToStaticMarkup(<EnlaceParaAnimar gestionar={gestionar} vivo={{ caduca: "2026-12-08T23:00:00.000Z" }} caducaria={null} />);
    expect(html).toContain("Tienes un enlace activo");
    expect(html).toContain("Crear otro enlace");
    expect(html).toContain("Quitar el enlace");
  });
});
