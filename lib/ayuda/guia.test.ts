import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { RECORRIDO } from "@/components/bienvenida/recorrido";

import { GLOSARIO } from "./glosario";
import { GUIA, SIGLAS_CON_TERMINO } from "./guia";

const APP = path.resolve(__dirname, "../../app/(app)");

/**
 * `/ajustes/tiempo?x=1` → `app/(app)/ajustes/tiempo/page.tsx`. Los grupos de
 * rutas (`(inicio)`) no salen en la URL, así que la página puede estar dentro
 * de uno: `/ajustes` vive en `ajustes/(inicio)/page.tsx`.
 */
function paginaDe(href: string): string {
  const ruta = href.split(/[?#]/)[0].replace(/^\//, "");
  const carpeta = path.join(APP, ruta);
  const directa = path.join(carpeta, "page.tsx");
  if (existsSync(directa) || !existsSync(carpeta)) return directa;
  const grupo = readdirSync(carpeta).find(
    (n) => /^\(.+\)$/.test(n) && existsSync(path.join(carpeta, n, "page.tsx")),
  );
  return grupo ? path.join(carpeta, grupo, "page.tsx") : directa;
}

const textoDe = (s: (typeof GUIA)[number]) =>
  [s.titulo, ...s.puntos, RECORRIDO.find((p) => p.ancla === s.recorrido)?.texto ?? ""].join("\n");

describe("la guía", () => {
  it("cada sección tiene id único y algo que decir", () => {
    const ids = GUIA.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of GUIA) expect(s.puntos.length, s.id).toBeGreaterThan(0);
  });

  it("cada «Ir a…» lleva a una pantalla que existe", () => {
    for (const s of GUIA) {
      if (!s.ruta) continue;
      expect(existsSync(paginaDe(s.ruta.href)), `${s.id} → ${s.ruta.href}`).toBe(true);
    }
  });

  it("cada `recorrido` es un paso del tutorial (su frase no se copia aquí)", () => {
    const anclas = new Set(RECORRIDO.map((p) => p.ancla));
    for (const s of GUIA) if (s.recorrido) expect(anclas.has(s.recorrido), s.id).toBe(true);
  });

  it("cada término existe en el glosario", () => {
    for (const s of GUIA) for (const t of s.terminos ?? []) expect(GLOSARIO[t], `${s.id}: ${t}`).toBeDefined();
  });

  it("ninguna sigla sin explicar: si la nombra, la lleva en `terminos`", () => {
    const fallos: string[] = [];
    for (const s of GUIA) {
      const texto = textoDe(s);
      for (const { patron, termino } of SIGLAS_CON_TERMINO) {
        if (patron.test(texto) && !(s.terminos ?? []).includes(termino)) fallos.push(`${s.id}: ${termino}`);
      }
    }
    expect(fallos).toEqual([]);
  });

  it("todo el glosario sale en alguna sección", () => {
    const usados = new Set(GUIA.flatMap((s) => s.terminos ?? []));
    for (const clave of Object.keys(GLOSARIO)) expect(usados.has(clave as keyof typeof GLOSARIO), clave).toBe(true);
  });

  it("la frase de la sección no repite la del tutorial", () => {
    for (const s of GUIA) {
      const delTutorial = RECORRIDO.find((p) => p.ancla === s.recorrido)?.texto;
      if (delTutorial) expect(s.puntos, s.id).not.toContain(delTutorial);
    }
  });
});
