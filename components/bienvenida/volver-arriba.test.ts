import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it, vi } from "vitest";

import { volverArriba } from "./volver-arriba";

const caja = () => ({ scrollTo: vi.fn() });

describe("volverArriba", () => {
  it("sube el contenedor de la carcasa (el padre de #contenido), no el documento", () => {
    const scroll = caja();
    const documento = caja();
    const doc = { getElementById: (id: string) => (id === "contenido" ? { parentElement: scroll } : null), scrollingElement: documento };
    volverArriba(true, doc as never);
    expect(scroll.scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 0, behavior: "smooth" });
    volverArriba(false, doc as never); // «reducir movimiento»: de golpe
    expect(scroll.scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: "auto" });
    expect(documento.scrollTo).not.toHaveBeenCalled();
  });

  it("sin carcasa, el documento; sin nada que desplazar, no lanza", () => {
    const documento = caja();
    volverArriba(false, { getElementById: () => null, scrollingElement: documento } as never);
    expect(documento.scrollTo).toHaveBeenCalledOnce();
    expect(() => volverArriba(true, { getElementById: () => null, scrollingElement: null } as never)).not.toThrow();
  });

  it("`<main id=\"contenido\">` sigue siendo hijo directo del `.scroll` de la carcasa", () => {
    const carcasa = readFileSync(join(process.cwd(), "components/ui/app-shell.tsx"), "utf8").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
    const scroll = carcasa.slice(carcasa.indexOf("className={styles.scroll}"));
    const hasta = scroll.slice(0, scroll.indexOf('<main id="contenido"'));
    // Entre los dos, solo cajas que ya se han cerrado (la franja de arriba).
    const abiertas = (hasta.match(/<(?:div|header)\b(?:[^>]|=>)*[^/]>/g) ?? []).length;
    expect(hasta.length).toBeGreaterThan(0);
    expect(abiertas).toBe((hasta.match(/<\/(?:div|header)>/g) ?? []).length);
  });
});
