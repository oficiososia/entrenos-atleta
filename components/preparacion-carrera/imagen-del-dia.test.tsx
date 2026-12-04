// @vitest-environment node
// Las imágenes del día en PNG (servidor): del tamaño pedido, y lo que llevan es `contenidoDelFondo` (fondo.ts).
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import { contenidoDelFondo } from "@/lib/preparacion-carrera/exportar/fondo";
import { filaConManana } from "@/lib/preparacion-carrera/exportar/muestra-para-tests";
import { planParaLlevar } from "@/lib/preparacion-carrera/exportar/plan-para-llevar";

import { ImagenDelDia, respuestaDeLaImagenDelDia } from "./imagen-del-dia";

const plan = () => planParaLlevar(filaConManana())!;

/** Ancho y alto de un PNG (cabecera IHDR). */
function tamanoDelPng(b: Uint8Array): { ancho: number; alto: number } {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  return { ancho: v.getUint32(16), alto: v.getUint32(20) };
}

describe("imagen del día (PNG en el servidor)", () => {
  it("la ficha: un PNG del tamaño de la pantalla pedida, personal y sin caché compartida", async () => {
    const r = await respuestaDeLaImagenDelDia(plan(), "ficha", { ancho: 1080, alto: 2400 });
    expect(r.headers.get("content-type")).toBe("image/png");
    expect(r.headers.get("cache-control")).toBe("private, no-store");
    expect(r.headers.get("content-disposition")).toContain("maraton-de-muestra-ficha-del-dia-1080x2400.png");
    const b = new Uint8Array(await r.arrayBuffer());
    expect([...b.slice(1, 4)].map((x) => String.fromCharCode(x)).join("")).toBe("PNG");
    expect(tamanoDelPng(b)).toEqual({ ancho: 1080, alto: 2400 });
  }, 30_000);

  it("pinta lo de `contenidoDelFondo`: la mañana en la ficha; en el fondo, el ritmo por tramos y no la mañana", () => {
    const ficha = renderToStaticMarkup(<ImagenDelDia c={contenidoDelFondo(plan(), "ficha")} ancho={1179} alto={2556} />);
    for (const s of ["La mañana", "Salir del hotel", "08:45", "20 min andando", "Ritmo de salida /km", "Geles · km", "Puestos · km", "Nexo"]) expect(ficha).toContain(s);
    const fondo = renderToStaticMarkup(<ImagenDelDia c={contenidoDelFondo(plan(), "bloqueo")} ancho={1179} alto={2556} />);
    expect(fondo).toContain("Ritmo por tramos /km");
    expect(fondo).toContain("6:02–6:06");
    expect(fondo).not.toContain("Salir del hotel");
  });
});
