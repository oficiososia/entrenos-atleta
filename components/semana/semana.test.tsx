import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type { ResumenSemanal } from "@/lib/athlete/resumen-semanal";

import { BarrasDeLaSemana } from "./barras";
import { cifrasDeLaSemana } from "./pantalla";
import { textosDeLaTarjeta } from "./tu-semana";

const BASE: ResumenSemanal = {
  lunes: "2026-12-21",
  domingo: "2026-12-27",
  enCurso: true,
  conPlan: true,
  tiempo: { plan: 29_400, hecho: 15_600 },
  sinDuracion: 0,
  carga: { plan: 400, hecho: 212.4 },
  sesiones: { previstas: 5, hechas: 3, porHacer: 2, marcadasSinDatos: 0 },
  actividades: 3,
  deportes: [],
  dias: [],
  media: null,
  datos: { tipo: "al-dia" },
};
const CALLADO = { tipo: "callado", ultima: "2026-12-21" } as const;
const SIN_NADA = { tiempo: { plan: 29_400, hecho: 0 }, sesiones: { previstas: 5, hechas: 0, porHacer: 1, marcadasSinDatos: 0 } };
const limpio = (o: object) => JSON.parse(JSON.stringify(o).replaceAll("\u00a0", " "));
const tarjeta = (p: Partial<ResumenSemanal> = {}, sinLeer = false) => limpio(textosDeLaTarjeta({ ...BASE, ...p }, sinLeer));

describe("la tarjeta «Tu semana»", () => {
  it("con plan: lo que lleva de lo previsto y las sesiones", () => {
    expect(tarjeta()).toEqual({ cifra: "4:20 h", detalle: "de 8:10 h", derecha: "3 de 5 sesiones", nota: null });
  });

  it("si puede faltar algo lo dice, y no escribe un «0 min» que no sabe", () => {
    expect(tarjeta({ datos: CALLADO }).nota).toBe("Sin actividades desde el 21 dic");
    expect(tarjeta({ ...SIN_NADA, datos: CALLADO })).toEqual({ cifra: "8:10 h", detalle: "previstas", derecha: "5 sesiones", nota: "Sin actividades desde el 21 dic" });
    expect(tarjeta(SIN_NADA, true)).toMatchObject({ cifra: "8:10 h", nota: "No hemos podido leer tus actividades" });
    // Con los datos al día, el cero es un cero.
    expect(tarjeta(SIN_NADA)).toMatchObject({ cifra: "0 min", detalle: "de 8:10 h", derecha: "0 de 5 sesiones" });
  });

  it("sin plan: se compara con lo suyo, salvo que falten datos", () => {
    const sinPlan = { conPlan: false, tiempo: { plan: 0, hecho: 5400 }, actividades: 1, media: { segundos: 10_800, semanas: 4, hastaElMismoDia: true } };
    expect(tarjeta(sinPlan)).toEqual({ cifra: "1:30 h", detalle: "en 1 actividad", derecha: null, nota: "A estas alturas, tu media de 4 semanas es de 3:00 h" });
    expect(tarjeta({ ...sinPlan, datos: CALLADO }).nota).toBe("Sin actividades desde el 21 dic");
    expect(tarjeta({ ...sinPlan, media: null }).nota).toBeNull();
    expect(tarjeta({ ...sinPlan, tiempo: { plan: 0, hecho: 0 }, actividades: 0 }, true).cifra).toBe("Sin datos");
    expect(tarjeta({ ...sinPlan, tiempo: { plan: 0, hecho: 0 }, actividades: 0, sesiones: SIN_NADA.sesiones, datos: CALLADO })).toEqual({ cifra: "Sin datos", detalle: "de esta semana", derecha: null, nota: "Sin actividades desde el 21 dic" });
  });
});

describe("los siete días", () => {
  const dias = [
    { iso: "2026-12-21", esHoy: false, plan: 3600, hecho: 4500 },
    { iso: "2026-12-22", esHoy: true, plan: 2700, hecho: 0 },
    { iso: "2026-12-23", esHoy: false, plan: 0, hecho: null },
  ];
  it("en la pantalla, cada día su cifra: lo hecho o, si no hay, lo previsto y marcado como tal", () => {
    const html = renderToStaticMarkup(<BarrasDeLaSemana dias={dias} grande />);
    const cifras = [...html.matchAll(/<span class="[^"]*valor[^"]*"( data-previsto="true")?>(.*?)<\/span>/g)].map((m) => [m[2]!.replace(/<[^>]+>/g, ""), Boolean(m[1])]);
    expect(cifras).toEqual([["1:15h", false], ["45min", true], ["", true]]);
    expect(html.match(/data-barra/g)).toHaveLength(3);
  });
  it("en la tarjeta de Hoy, sin cifras", () => {
    expect(renderToStaticMarkup(<BarrasDeLaSemana dias={dias} />)).not.toMatch(/valor/);
  });
});

describe("las cifras de la pantalla", () => {
  const cifras = (p: Partial<ResumenSemanal>, faltan = false) => cifrasDeLaSemana({ ...BASE, ...p }, faltan).map((c) => [c.etiqueta, c.valor, c.unidad ?? null]);
  it("tiempo, sesiones y carga", () => {
    expect(cifras({})).toEqual([["Tiempo", "4:20", "h"], ["Sesiones", "3", "de 5"], ["Carga", "212", "TSS"]]);
  });
  it("sin la carga leída no sale su cifra; sin plan, las actividades", () => {
    expect(cifras({ carga: null })).toHaveLength(2);
    expect(cifras({ conPlan: false, carga: { plan: 0, hecho: 90 } })[1]).toEqual(["Actividades", "3", null]);
    expect(cifras({ conPlan: false, carga: { plan: 0, hecho: 90 } })[2]).toEqual(["Carga", "90", "TSS"]);
  });
  it("sin plan y sin nada, ninguna", () => {
    expect(cifras({ conPlan: false, tiempo: { plan: 0, hecho: 0 }, sesiones: { previstas: 0, hechas: 0, porHacer: 0, marcadasSinDatos: 0 }, actividades: 0 })).toEqual([]);
  });
  it("nada hecho y datos que faltan: lo previsto, con su nombre", () => {
    expect(cifras(SIN_NADA, true)).toEqual([["Previsto", "8:10", "h"], ["Sesiones", "5", null], ["Carga prevista", "400", "TSS"]]);
  });
});
