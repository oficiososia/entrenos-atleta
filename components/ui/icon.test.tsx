import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  Icon,
  iconoNexo,
  NOMBRES_ICONO,
  pathDeIcono,
  type NombreIcono,
} from "@/components/ui/icon";

/**
 * El set de Nexo: cada nombre pinta SU path de la retícula 24, con el trazo
 * de la marca, y es decorativo salvo que lleve título.
 */

function pinta(props: Parameters<typeof Icon>[0]): string {
  return renderToStaticMarkup(createElement(Icon, props));
}

describe("Icon", () => {
  it("tiene los 21 iconos del handoff (docs/marca/iconos.json), ni uno más", () => {
    expect(NOMBRES_ICONO).toEqual([
      "hoy", "calendario", "coach", "grupo", "analitica", "ajustes",
      "natacion", "ciclismo", "carrera", "fuerza",
      "pulso", "potencia", "tiempo", "distancia",
      "hecho", "anadir", "atras", "cerrar", "avisos", "enviar", "nexo",
    ]);
    // Cada uno tiene un trazo propio: ninguno se ha copiado sobre otro.
    expect(new Set(NOMBRES_ICONO.map(pathDeIcono)).size).toBe(21);
  });

  it.each(NOMBRES_ICONO)("«%s» pinta su path", (nombre: NombreIcono) => {
    const esperado = pathDeIcono(nombre);
    expect(esperado).toMatch(/^M/);
    const html = pinta({ name: nombre });
    expect(html).toContain(`d="${esperado}"`);
    expect(html).toContain(`data-icono="${nombre}"`);
  });

  it("lleva la geometría de la marca: viewBox 24, trazo 1.75, redondeado, sin relleno", () => {
    const html = pinta({ name: "hoy" });
    expect(html).toContain('viewBox="0 0 24 24"');
    expect(html).toContain('stroke="currentColor"');
    expect(html).toContain('stroke-width="1.75"');
    expect(html).toContain('stroke-linecap="round"');
    expect(html).toContain('stroke-linejoin="round"');
    expect(html).toContain('fill="none"');
  });

  it.each([16, 20, 24])("tamaño %i", (size) => {
    const html = pinta({ name: "calendario", size });
    expect(html).toContain(`width="${size}"`);
    expect(html).toContain(`height="${size}"`);
  });

  it("20 por defecto", () => {
    expect(pinta({ name: "calendario" })).toContain('width="20"');
  });

  it("el trazo se puede cambiar (pestaña activa: 2)", () => {
    expect(pinta({ name: "coach", strokeWidth: 2 })).toContain('stroke-width="2"');
  });

  it("es decorativo por defecto", () => {
    const html = pinta({ name: "avisos" });
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain("<title>");
  });

  it("con título es accesible: role img, aria-label y <title>", () => {
    const html = pinta({ name: "avisos", title: "Avisos" });
    expect(html).not.toContain("aria-hidden");
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="Avisos"');
    expect(html).toContain("<title>Avisos</title>");
  });

  it("iconoNexo da un componente estable que pasa sus props", () => {
    const Hoy = iconoNexo("hoy");
    expect(iconoNexo("hoy")).toBe(Hoy);
    const html = renderToStaticMarkup(
      createElement(Hoy, { className: "size-5", strokeWidth: 2 }),
    );
    expect(html).toContain('class="size-5"');
    expect(html).toContain('stroke-width="2"');
    expect(html).toContain(`d="${pathDeIcono("hoy")}"`);
  });
});
