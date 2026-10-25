import { describe, expect, it } from "vitest";

import { opcionesParaMandar } from "./mandar-a-mi-reloj";
import type { DayCell, HeroView, ListItem } from "./types";

const SEMANA = ["2026-10-19", "2026-10-20", "2026-10-21", "2026-10-22", "2026-10-23", "2026-10-24", "2026-10-25"];

function dias(hoy: string): DayCell[] {
  return SEMANA.map((iso, i) => ({
    iso,
    weekday: "",
    day: 19 + i,
    isToday: iso === hoy,
    isFocused: false,
    barPx: 0,
    durationLabel: "",
    accent: "",
    eventLabel: null,
  }));
}

const hero = (iso: string) => ({ id: "h", title: "Series de umbral", iso }) as HeroView;
const item = (iso: string) => ({ id: iso, iso, title: "x" }) as ListItem;

describe("opcionesParaMandar", () => {
  it("entre semana, con entreno hoy y más por delante: el día y lo que queda", () => {
    const o = opcionesParaMandar({
      days: dias("2026-10-22"),
      hero: hero("2026-10-22"),
      rest: [item("2026-10-20"), item("2026-10-23"), item("2026-10-25")],
      focusIso: "2026-10-22",
      focusIsToday: true,
    });
    expect(o).toEqual([
      { id: "dia", desde: "2026-10-22", hasta: "2026-10-22", titulo: "El entreno de hoy", detalle: "Series de umbral" },
      { id: "semana", desde: "2026-10-22", hasta: "2026-10-25", titulo: "Lo que queda de semana", detalle: "3 entrenos · de hoy al domingo" },
    ]);
  });

  it("un día futuro en foco se nombra por su día de la semana", () => {
    const o = opcionesParaMandar({
      days: dias("2026-10-22"),
      hero: hero("2026-10-23"),
      rest: [],
      focusIso: "2026-10-23",
      focusIsToday: false,
    });
    expect(o[0].titulo).toBe("El entreno del viernes");
    expect(o[1]).toMatchObject({ id: "semana", detalle: "1 entreno · de hoy al domingo" });
  });

  it("un día pasado en foco no se ofrece; la semana sí si queda algo", () => {
    const o = opcionesParaMandar({
      days: dias("2026-10-22"),
      hero: hero("2026-10-20"),
      rest: [item("2026-10-24")],
      focusIso: "2026-10-20",
      focusIsToday: false,
    });
    expect(o.map((x) => x.id)).toEqual(["semana"]);
  });

  it("sin nada por delante no se ofrece nada", () => {
    const o = opcionesParaMandar({
      days: dias("2026-10-22"),
      hero: null,
      rest: [item("2026-10-19")],
      focusIso: "2026-10-22",
      focusIsToday: true,
    });
    expect(o).toEqual([]);
  });

  it("el domingo, con el foco en hoy, el día y la semana son lo mismo: una sola opción", () => {
    const o = opcionesParaMandar({
      days: dias("2026-10-25"),
      hero: hero("2026-10-25"),
      rest: [item("2026-10-22")],
      focusIso: "2026-10-25",
      focusIsToday: true,
    });
    expect(o.map((x) => x.id)).toEqual(["dia"]);
  });
});
