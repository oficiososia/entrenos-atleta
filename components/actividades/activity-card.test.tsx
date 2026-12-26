import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

/**
 * La tarjeta de una actividad ante el histórico de TrainingPeaks. Una sesión que solo
 * llega por TrainingPeaks tiene DÍA y no hora (su `start_date_local` es la
 * medianoche del día), y nunca se empareja a mano con el plan: la tarjeta no
 * pinta una hora inventada ni ofrece el botón de emparejar.
 *
 * `PairModal` se sustituye por una marca: importa la acción de servidor y lo
 * que se comprueba aquí es si la tarjeta lo PONE, no cómo funciona.
 */
vi.mock("@/components/actividades/pair-modal", () => ({
  PairModal: ({ activityId }: { activityId: string }) =>
    createElement("button", { "data-emparejar": activityId }, "Emparejar"),
}));

import { ActivityCard, type ActivityForCard } from "@/components/actividades/activity-card";

const ID_TP = "tp-00000000-0000-0000-0000-000000000001";

function tarjeta(over: Partial<ActivityForCard> = {}): ActivityForCard {
  return {
    id: "i999",
    name: "Rodaje largo",
    sport_type: "Ride",
    start_date_local: "2026-10-10T08:30:00",
    distance_m: 60000,
    moving_time_s: 7200,
    total_elevation_gain: null,
    average_speed_ms: 8.3,
    average_heartrate: null,
    max_heartrate: null,
    average_watts: null,
    max_watts: null,
    calories: null,
    has_heartrate: null,
    fuentes: ["intervals"],
    origen: "GARMIN_CONNECT",
    ...over,
  };
}

const html = (a: ActivityForCard) => renderToStaticMarkup(createElement(ActivityCard, { activity: a }));

describe("ActivityCard — la fuerza", () => {
  it("lleva su icono y no dice ni distancia ni velocidad", () => {
    const de = (sport_type: string) => html(tarjeta({ sport_type, name: "Sesión", average_speed_ms: 0.3, distance_m: 900, has_heartrate: true, average_heartrate: 104 }));
    const fuerza = de("WeightTraining");
    expect(fuerza).toContain("FC media");
    expect(fuerza).not.toMatch(/Velocidad|Distancia|lucide-activity/);
    expect(de("Ride")).toMatch(/Velocidad/);
  });
});

describe("ActivityCard — la hora", () => {
  it("una actividad con hora la pinta", () => {
    const out = html(tarjeta());

    expect(out).toContain("<time");
    expect(out).toContain("08:30");
  });

  it("una solo de TrainingPeaks (sin_hora) no pinta ninguna hora, ni la medianoche", () => {
    const out = html(
      tarjeta({
        id: ID_TP,
        start_date_local: "2026-10-10T00:00:00+00:00",
        sin_hora: true,
        fuentes: ["trainingpeaks"],
        origen: "TRAININGPEAKS",
        // Menos de una hora: «1:00 h» también lleva dos puntos y aquí se busca una hora del día.
        moving_time_s: 2700,
      }),
    );

    expect(out).not.toContain("<time");
    expect(out).not.toMatch(/\d{1,2}:\d{2}/);
  });

  it("no repite de dónde llega en cada tarjeta (lo dice el detalle)", () => {
    const out = html(
      tarjeta({ id: ID_TP, sin_hora: true, fuentes: ["trainingpeaks"], origen: "TRAININGPEAKS" }),
    );

    expect(out).not.toContain("Vía");
  });
});

describe("ActivityCard — nada repetido ni vacío", () => {
  it("las cifras sin dato no se pintan", () => {
    const out = html(tarjeta({ total_elevation_gain: null }));

    expect(out).toContain("Distancia");
    expect(out).not.toContain("Desnivel");
    expect(out).not.toContain("—");
  });

  it("la disciplina no se repite en un chip", () => {
    const out = html(tarjeta({ name: "Bici 1h30 Z2" }));

    expect(out.match(/Bici/g)).toHaveLength(1);
  });
});

describe("ActivityCard — emparejar con el plan", () => {
  it("una de intervals.icu ofrece emparejar", () => {
    expect(html(tarjeta())).toContain('data-emparejar="i999"');
  });

  it("una solo de TrainingPeaks NO ofrece emparejar: nunca marca «hecho»", () => {
    const out = html(
      tarjeta({ id: ID_TP, sin_hora: true, fuentes: ["trainingpeaks"], origen: "TRAININGPEAKS" }),
    );

    expect(out).not.toContain("data-emparejar");
    expect(out).not.toContain("Emparejar");
  });

  it("intervals.icu + TrainingPeaks lleva el id de intervals.icu y sí se empareja (y conserva su hora)", () => {
    const out = html(tarjeta({ fuentes: ["intervals", "trainingpeaks"], sin_hora: false }));

    expect(out).toContain('data-emparejar="i999"');
    expect(out).toContain("08:30");
  });
});
