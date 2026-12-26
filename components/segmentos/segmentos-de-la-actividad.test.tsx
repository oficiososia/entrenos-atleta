import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh() {}, replace() {} }) }));
vi.mock("@/app/(app)/rutas/segmentos/actions", () => ({ buscarEnMisSalidas: vi.fn(), crearSegmento: vi.fn(), renombrarSegmento: vi.fn() }));

import type { SegmentosDeLaActividad as Datos } from "@/lib/segmentos/segmentos-queries";

import { HuecoDeSegmentos, SegmentosDeLaActividad } from "./segmentos-de-la-actividad";

const subida = (desdeM: number) => ({ desdeM, hastaM: desdeM + 900, largoM: 900, pendientePct: 6.5, subidaM: 40 + desdeM / 1000, duracionS: 262, potenciaW: 262, velocidadMs: 3.9 });
const SUBIDAS = [1, 2, 3, 4, 5, 6, 7].map((n) => subida(n * 2000));
const LARGO = "Subida del puente viejo a la ermita por la pista de los pinos";
/** Lo que ya sabe la primera fase de cada paso. */
const previsto = (id: string, { ok, ...segmento }: { ok: boolean; nombre?: string; delEntrenador?: boolean }, enEstaSalida = 1, indice = 1) => ({
  paso: { id, segmentoId: `s-${id}`, actividadId: "i1", indice, inicioAt: "2026-10-12T08:10:00Z", duracionS: 400, pausaS: 0, calidad: ok ? "ok" : "gps_dudoso", potenciaW: 250, velocidadMs: 4 },
  segmento: { id: `s-${id}`, nombre: "Cuesta de la presa", deporte: "bici", tipo: "subida", delEntrenador: false, ...segmento },
  enEstaSalida,
  conPuesto: ok,
});
const PREVISTOS = [previsto("a", { ok: true }, 2), previsto("b", { ok: true, nombre: LARGO, delEntrenador: true }), previsto("c", { ok: false }, 2, 2)];
/** Y lo que añade la segunda. */
const PASOS = PREVISTOS.map(({ conPuesto, ...p }) => ({ ...p, esElMejor: false, deltaS: 12, puesto: conPuesto ? 2 : null, de: 3 }));
const pintarLleno = (deporte: string) =>
  renderToStaticMarkup(createElement(SegmentosDeLaActividad, { actividadId: "i1", datos: { actividadId: "i1", deporte, pasos: PASOS, subidas: SUBIDAS } as unknown as Datos }));
const pintarHueco = (deporte: string) =>
  renderToStaticMarkup(createElement(HuecoDeSegmentos, { deporte, previsto: { pasos: PREVISTOS, subidas: SUBIDAS } } as unknown as Parameters<typeof HuecoDeSegmentos>[0]));
const lleno = pintarLleno("bici");
const hueco = pintarHueco("bici");
const cuantas = (html: string, que: RegExp) => (html.match(que) ?? []).length;

describe("el hueco de los segmentos de una salida", () => {
  it("las mismas tablas que llegarán: sus columnas, una fila por paso, las subidas a la vista y «Ver las N»", () => {
    for (const que of [/<section/g, /<h2/g, /<th\b/g, /<tr/g, /<td/g, /Ver las 7/g]) expect(cuantas(hueco, que), String(que)).toBe(cuantas(lleno, que));
    // Tres pasos, cinco subidas a la vista, el control y las dos cabeceras.
    expect(cuantas(hueco, /<tr/g)).toBe(11);
    expect(hueco).toContain("Segmentos · 3");
    expect(hueco).toContain("Subidas · 7");
  });

  it.each(["bici", "carrera"])("en %s, las filas de los pasos son las mismas, caja a caja y en su orden: solo cambian el puesto y la diferencia", (deporte) => {
    // El hueco, sin la tapa de cada valor; la tabla, con el nombre sin su enlace; y los dos valores que faltan, borrados.
    const filas = (html: string) => {
      const cuerpo = html.slice(html.indexOf("<tbody>"), html.indexOf("</tbody>"));
      return cuerpo
        .replace(/<span class="esqueleto[^>]*>([^<]*)<\/span>/g, "$1")
        .replace(/<a [^>]*>/g, "<span>")
        .replaceAll("</a>", "</span>")
        .replace(/<(\w+) [^>]*>/g, "<$1>")
        .replace(/\d+ de \d+/g, "PUESTO")
        .replace(/\+\d+:\d\d/g, "DELTA");
    };
    const delHueco = filas(pintarHueco(deporte));
    expect(delHueco).toBe(filas(pintarLleno(deporte)));
    expect(delHueco).toContain(LARGO);
    expect(cuantas(delHueco, /De tu entrenador/g)).toBe(1);
    // En estrecho y en ancho, de los dos pasos limpios.
    expect(cuantas(delHueco, /PUESTO/g)).toBe(4);
    expect(cuantas(delHueco, /DELTA/g)).toBe(3);
  });

  it("lo que aún no se sabe va tapado, y nada más", () => {
    const tapados = [...hueco.matchAll(/<span class="[^"]*esqueleto[^"]*"[^>]*>([^<]*)<\/span>/g)].map((m) => m[1]);
    expect(tapados.filter((t) => t === "+0:00")).toHaveLength(3);
    expect(tapados.filter((t) => t === "0 de 0")).toHaveLength(4);
    expect(tapados.filter((t) => t === "Guardar")).toHaveLength(5);
    expect(tapados).toHaveLength(12);
    expect(lleno).not.toContain("esqueleto");
  });

  it("está ocupado e inerte: ni enlaces, ni «Guardar» que se pulse", () => {
    expect(hueco).toContain('aria-busy="true"');
    expect(hueco).toMatch(/<div[^>]*inert=""/);
    expect(hueco).not.toContain("<a ");
    expect(hueco).not.toContain("Guardar la subida");
    expect(lleno).not.toContain("inert");
    expect(cuantas(lleno, /Guardar la subida/g)).toBe(5);
  });
});
