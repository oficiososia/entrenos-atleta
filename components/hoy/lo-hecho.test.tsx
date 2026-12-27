import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { ActividadLite } from "@/lib/athlete/queries";

/** La pareja del elemento compartido, a la vista: el nombre tiene que ser el del detalle. */
vi.mock("@/components/layout/transiciones", () => ({
  Compartido: ({ nombre, children }: { nombre: string; children: React.ReactNode }) => <div data-compartido={nombre}>{children}</div>,
  IR_AL_DETALLE: ["nav-adelante"],
  nombreCompartido: { actividad: (id: string) => `actividad-${id}` },
}));

import { HechoAdemas, HechoSinSesion } from "./lo-hecho";

const HOY = "2026-12-27";
const act = (id: string, name: string | null, sport_type: string, hora: string, extra: Partial<ActividadLite> = {}): ActividadLite => ({
  id,
  name,
  sport_type,
  start_date_local: `${HOY}T${hora}:00`,
  distance_m: 9100,
  moving_time_s: 2880,
  total_elevation_gain: null,
  average_speed_ms: null,
  average_heartrate: null,
  max_heartrate: null,
  average_watts: null,
  max_watts: null,
  calories: null,
  has_heartrate: false,
  sin_hora: false,
  tss: null,
  fuentes: [],
  origen: null,
  ...extra,
});
const texto = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("lo hecho sin sesión", () => {
  it("una: su tarjeta, hacia su detalle, que sabe que se vino de Hoy", () => {
    const html = renderToStaticMarkup(<HechoSinSesion actividades={[act("i1", "Rodaje por el Ebro", "Run", "09:05")]} fecha={HOY} hoy={HOY} />);
    expect(texto(html)).toContain("Carrera · 09:05 Hecho Rodaje por el Ebro");
    expect(texto(html)).toContain("No hay entreno planificado hoy.");
    expect(texto(html)).not.toContain("Descanso");
    expect(html).toContain('href="/actividades/i1?desde=hoy"');
    expect(html).toContain('data-compartido="actividad-i1"');
  });

  it("varias: todas, por hora, con lo que suman", () => {
    const html = renderToStaticMarkup(
      <HechoSinSesion
        actividades={[act("i1", "Nado", "Swim", "07:20", { distance_m: 1900 }), act("i2", "Vuelta", "Ride", "11:40"), act("i3", null, "WeightTraining", "19:10", { distance_m: null })]}
        fecha={HOY}
        hoy={HOY}
      />,
    );
    expect(html.match(/data-compartido=/g)).toHaveLength(3);
    expect(texto(html)).toContain("Hecho hoy 2:24 h");
    expect(texto(html)).toMatch(/Nado.*Vuelta.*Fuerza/);
  });

  it("un día de otra fecha no dice «hoy»", () => {
    const html = texto(renderToStaticMarkup(<HechoSinSesion actividades={[act("i1", "A", "Run", "09:05"), act("i2", "B", "Run", "10:05")]} fecha="2026-12-24" hoy={HOY} />));
    expect(html).toContain("Hecho ese día");
    expect(html).toContain("No había entreno planificado este día.");
  });

  it("sin hora en la fuente, no se inventa la medianoche", () => {
    const html = texto(renderToStaticMarkup(<HechoSinSesion actividades={[act("tp-1", "Rodaje", "Run", "00:00", { sin_hora: true })]} fecha={HOY} hoy={HOY} />));
    expect(html).not.toContain("00:00");
  });
});

describe("lo hecho además de la sesión", () => {
  it("en filas con su rótulo, y sin nada no pinta nada", () => {
    const html = renderToStaticMarkup(<HechoAdemas actividades={[act("i1", "Nado con Iñaki", "Swim", "07:20")]} rotulo="Hecho hoy" />);
    expect(texto(html)).toMatch(/Hecho hoy.*Nado con Iñaki/);
    expect(html).toContain('aria-labelledby="hoy-hecho"');
    expect(renderToStaticMarkup(<HechoAdemas actividades={[]} rotulo="Hecho hoy" />)).toBe("");
  });
});
