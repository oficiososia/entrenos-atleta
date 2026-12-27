/**
 * «Tu forma» cuando pueden faltar actividades (27-dic-2026): la tarjeta acaba
 * en el último día con datos y no dice nada de hoy, ni con el color.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { FormaDelDia } from "@/components/calendario/forma-del-dia";

import type { PuntoDeLaPmc } from "./forma";
import { FormaInteractiva } from "./forma-interactiva";
import { hastaElDia } from "./serie";
import { FormaVacia, TarjetaDeForma } from "./tarjeta-de-forma";

const HOY = "2026-12-26";
const FIN = "2026-12-20";
const t0 = Date.parse("2026-10-01T00:00:00Z");
/** Entrena hasta el 20 con carga (−8) y desde ahí la frescura sube sola hasta +24. */
const serie: PuntoDeLaPmc[] = Array.from({ length: 87 }, (_, i) => {
  const date = new Date(t0 + i * 86_400_000).toISOString().slice(0, 10);
  return date <= FIN ? { date, ctl: 60, atl: 68, tsb: -8 } : { date, ctl: 54, atl: 30, tsb: 24 };
});
const texto = (html: string) => html.replace(/<[^>]+>/g, "|").replace(/\|+/g, "|");
const pinta = (n: React.ReactElement) => {
  const html = renderToStaticMarkup(n);
  return { html, texto: texto(html) };
};
const sinHoy = (r: { html: string; texto: string }) => {
  expect(r.html).toContain('data-frescura="neutra"');
  expect(r.texto).toContain("Datos hasta el 20 dic");
  expect(r.texto).toContain("La del 20 dic: la de después no se sabe");
  expect(r.texto).toContain("\u22128");
  expect(r.texto).not.toContain("+24");
  expect(r.texto).not.toMatch(/\bhoy\b/i);
  expect(r.texto).not.toMatch(/llega|vas con|ibas/);
};

describe("la tarjeta (Hoy)", () => {
  it("con los datos al día, la de siempre", () => {
    const r = pinta(<TarjetaDeForma serie={serie} />);
    expect(r.html).toContain('data-frescura="positiva"');
    expect(r.texto).toContain("hoy llegas con frescura");
  });
  it("si pueden faltar, acaba en el último día con datos y no habla de hoy", () => {
    sinHoy(pinta(<TarjetaDeForma serie={hastaElDia(serie, FIN, HOY)} sinDatosDesde={FIN} />));
  });
});

describe("la gráfica con rango (Analítica)", () => {
  it("igual, y el deslizador dice la fecha", () => {
    const r = pinta(<FormaInteractiva serie={hastaElDia(serie, FIN, HOY)} sinDatosDesde={FIN} />);
    sinHoy(r);
    expect(r.html).toContain('aria-valuetext="20 dic: fondo 60, fatiga 68, frescura \u22128"');
  });
});

describe("el día del Calendario", () => {
  it("hoy, un día del hueco y uno futuro enseñan el último con datos", () => {
    for (const dia of [HOY, "2026-12-23", "2026-12-31"]) sinHoy(pinta(<FormaDelDia serie={serie} dia={dia} hoy={HOY} sinDatosDesde={FIN} />));
  });
  it("un día anterior enseña el suyo, como siempre", () => {
    const r = pinta(<FormaDelDia serie={serie} dia="2026-12-12" hoy={HOY} sinDatosDesde={FIN} />);
    expect(r.html).toContain('data-frescura="negativa"');
    expect(r.texto).toContain("6 semanas hasta el 12 dic");
  });
});

describe("sin ninguna carga", () => {
  it("se dice qué saldrá aquí", () => {
    expect(pinta(<FormaVacia />).texto).toContain("Con tus primeros entrenos registrados verás aquí");
  });
});
