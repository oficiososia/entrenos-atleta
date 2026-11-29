import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { TEXTO_DEL_DIA_D } from "@/lib/preparacion-carrera/dia-d";
import type { InformeDeCarrera, SeccionDelInforme } from "@/lib/preparacion-carrera/modelo";
import { tituloDe } from "@/lib/preparacion-carrera/motor/secciones";

import FILA from "./informe-impreso.fila-con-ocultas.json";
import { InformeImpreso } from "./informe-impreso";

/*
 * LA MISMA FILA QUE PINTAN EL A4 DEL ENTRENADOR Y LA GUÍA (entrenos-online,
 * `components/competiciones/pintores-con-ocultas.test.tsx`, que la hizo con el
 * motor): el entrenador ocultó «El día D» y «Ritmo y estrategia» y escribió una
 * nota. El pintor de Nexo no enseña lo oculto y enseña la nota, arriba.
 */

const NOTA = "Sal tranquilo y disfruta: nos vemos en meta.";
const informe = FILA as unknown as InformeDeCarrera;
const secciones = informe.secciones as SeccionDelInforme[];
const texto = (k: string) => secciones.find((s) => s.clave === k)!.texto;

const LO_OCULTO = [
  tituloDe("dia_d", "personal"),
  texto("dia_d"),
  TEXTO_DEL_DIA_D.despertador,
  tituloDe("gestion", "personal"),
  texto("gestion"),
  "3:38:55", // el tiempo final (solo en «Ritmo y estrategia»)
  'data-k="Ritmo"', // la cifra del resumen
];

const pintar = (s: SeccionDelInforme[] | null = secciones) => renderToStaticMarkup(<InformeImpreso informe={{ ...informe, secciones: s }} />);

describe("InformeImpreso con dos secciones ocultas y una nota", () => {
  const html = pintar();

  it("es la misma fila que la del entrenador (si el repo hermano está al lado)", () => {
    const original = resolve(__dirname, "../../../entrenos-online/components/competiciones/fila-con-ocultas.json");
    if (!existsSync(original)) return;
    expect(readFileSync(resolve(__dirname, "informe-impreso.fila-con-ocultas.json"), "utf8")).toBe(readFileSync(original, "utf8"));
  });

  it("sin ocultar nada, lo pinta (la prueba no es vacía)", () => {
    const todo = pintar(secciones.map((s) => ({ ...s, visible: true })));
    for (const x of LO_OCULTO) expect(todo, x).toContain(x);
  });

  it("no enseña lo oculto", () => {
    for (const x of LO_OCULTO) expect(html, x).not.toContain(x);
  });

  it("enseña la nota arriba: tras el descargo y antes de la primera cifra", () => {
    expect(html).toContain(NOTA);
    expect(html.indexOf(NOTA)).toBeGreaterThan(html.indexOf('aria-label="Antes de usar este informe"'));
    expect(html.indexOf(NOTA)).toBeLessThan(html.indexOf('id="sec-resumen"'));
  });

  it("una fila de antes (sin `visible` ni nota) se pinta entera", () => {
    const antes = pintar(secciones.filter((s) => s.clave !== "nota").map((s) => ({ ...s, visible: undefined })));
    expect(antes).toContain(texto("gestion"));
    expect(antes).not.toContain(tituloDe("nota", "personal"));
  });
});
