import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CargandoElPlan } from "./cargando-el-plan";
import { QUE_GUARDO_DEL_HOTEL, QueGuardoDelHotel } from "./hotel-del-formulario-publico";

/* (6-dic) El banner de la espera y el aviso del alojamiento, compacto. */

describe("CargandoElPlan", () => {
  it("un estado anunciado, cuánto suele tardar y que se actualiza sola; nada de revisión", () => {
    const html = renderToStaticMarkup(<CargandoElPlan pedidaAt="2026-12-06T10:00:00Z" />);
    expect(html).toContain('role="status"');
    expect(html).toContain("Suele tardar menos de un minuto");
    expect(html.toLowerCase()).not.toMatch(/revis/);
  });
});

describe("QueGuardoDelHotel (art. 13 RGPD, plegado)", () => {
  it("la «i» y «Quitarlo» en una línea; el texto sigue en la página, plegado; sin «No va a la IA»", () => {
    const html = renderToStaticMarkup(<QueGuardoDelHotel onQuitar={() => {}} />);
    expect(html).toContain("Qué guardo de tu alojamiento");
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain("Quitarlo");
    expect(html).toContain(QUE_GUARDO_DEL_HOTEL);
    expect(html).toMatch(/<p[^>]*hidden=""/);
    expect(html).not.toContain("No va a la IA");
  });
});
