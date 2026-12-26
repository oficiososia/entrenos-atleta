import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh() {}, replace() {} }) }));

import type { ClimaDeActividad } from "@/lib/meteo/historico";

import { ElTiempoQueHizo, HuecoDelTiempo } from "./tiempo";

const CLIMA = {
  v: 1, hora: "2026-03-14T06:00", lat: 42.46, lng: -2.45, temperaturaC: 6.2, humedadPct: 78.4, puntoRocioC: 2, vientoKmh: 9.3,
  vientoDirGrados: 315, rachaKmh: 18, nubosidadPct: 40, wbgtC: 5.1, wbgtConfianza: "alta", api: "archive", capturadoEn: "2026-03-15T00:00:00Z",
} as unknown as ClimaDeActividad;

/** Las etiquetas en su orden, sin atributos ni textos: lo que decide el alto. El `abbr` del rumbo va dentro de su línea. */
const cajas = (html: string) => [...html.matchAll(/<\/?([a-z0-9]+)/g)].map((m) => m[0]).filter((x) => !x.includes("abbr"));

describe("el hueco del tiempo que hizo", () => {
  const hueco = renderToStaticMarkup(createElement(HuecoDelTiempo));
  const lleno = renderToStaticMarkup(createElement(ElTiempoQueHizo, { clima: CLIMA, hora: "7:00" }));

  it("son las mismas cajas que la sección, una por una: al llegar no se mueve nada", () => {
    expect(cajas(hueco)).toEqual(cajas(lleno));
  });

  it("se anuncia como ocupado y no da ningún dato: lo tapado va fuera del lector de pantalla y el enlace no se pulsa", () => {
    expect(hueco).toContain('aria-busy="true"');
    expect(hueco.match(/<(dl|p)\b/g)).toHaveLength(3);
    expect(hueco.match(/<(dl|p)\b[^>]*aria-hidden="true"/g)).toHaveLength(3);
    expect(hueco).not.toContain("href");
    expect(lleno).not.toContain("aria-hidden");
    expect(lleno).not.toContain("esqueleto");
  });

  it("la hora va en el reloj del atleta y sin «UTC»; si no se sabe, no se inventa", () => {
    const con = (hora: string | null) => renderToStaticMarkup(createElement(ElTiempoQueHizo, { clima: CLIMA, hora }));
    expect(con("6:40")).toContain("Dato de las 6:40.");
    expect(con("1:00")).toContain("Dato de la 1:00.");
    expect(con("13:00")).toContain("Dato de las 13:00.");
    expect(con(null)).toContain("Dato de la hora de salida.");
    expect(con("6:40") + hueco).not.toContain("UTC");
  });
});
