import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * La sesión que no se hizo. Lo que se mira aquí:
 *
 *  · «Lo que tocaba» son las piezas de la ficha de la sesión planificada (la
 *    hoja de la piscina por bloques, el perfil con sus pasos, las cifras con
 *    su regla de duración), no un dibujo propio.
 *  · La vuelta dice de dónde se vino: «Hoy» con `?desde=hoy`; si no, el
 *    Calendario, como la ficha de la sesión.
 *  · Solo es para lo que no consta: hecha, omitida, de hoy o con actividad,
 *    se va a la ficha que toca.
 */

const { notFound, redirect, fetchMyAssignments, rangosDeZonaPorDeporte } = vi.hoisted(() => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  redirect: vi.fn((to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  }),
  fetchMyAssignments: vi.fn(async (): Promise<unknown[]> => []),
  rangosDeZonaPorDeporte: vi.fn(async (): Promise<unknown> => ({})),
}));

vi.mock("next/navigation", () => ({
  notFound,
  redirect,
  useRouter: () => ({ refresh() {}, replace() {} }),
  usePathname: () => "/actividades/sin-hacer",
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));
vi.mock("@/lib/auth", () => ({ requireAthlete: vi.fn(async () => ({ id: "a1", body_weight_kg: 70, coach_id: "c1" })) }));
vi.mock("@/lib/athlete/agenda", () => ({ todayIso: () => "2026-12-25" }));
vi.mock("@/lib/athlete/queries", () => ({ fetchMyAssignments }));
vi.mock("@/lib/athlete/zones-queries", () => ({ rangosDeZonaPorDeporte }));
vi.mock("@/app/(app)/actions", () => ({ updateAssignmentStatus: vi.fn() }));
vi.mock("@/components/actividades/ficha/menu", () => ({
  MenuDeLaFicha: ({ opciones }: { opciones: { etiqueta: string; href: string }[] }) =>
    createElement(
      "div",
      { "data-pieza": "menu" },
      opciones.map((o) => createElement("a", { key: o.etiqueta, href: o.href }, o.etiqueta)),
    ),
}));

import type { AthleteAssignment } from "@/lib/athlete/queries";
import type { Step } from "@/lib/workouts/structure";

import SesionSinHacerPage from "./page";

const FECHA = "2026-12-19";
const ID = "00000000-0000-4000-8000-000000000101";

function sesion(over: Partial<AthleteAssignment> = {}): AthleteAssignment {
  return {
    id: ID,
    scheduled_date: FECHA,
    scheduled_time: null,
    status: "planned",
    athlete_feedback: null,
    athlete_rpe: null,
    athlete_feeling: null,
    title: "Umbral en llano",
    tipo: null,
    discipline_code: "carrera",
    description: "",
    structure: null,
    strength: [],
    bloques: null,
    planned: { distance_m: 12_000, duration_s: 4_200 },
    planned_tss: 74,
    sin_datos_del_reloj: false,
    actividades_emparejadas: [],
    compliance: { kind: "missed", pct: null, basis: null },
    ...over,
  };
}

const nado = (zone: string, distance_m: number, extra: Partial<Step> = {}): Step => ({ type: "interval", distance_m, target: { zone }, ...extra });
const veces = (reps: number, ...children: Step[]): Step => ({ type: "repeat", reps, children });

const PISCINA = sesion({
  title: "Series de 100",
  discipline_code: "natacion",
  planned: { distance_m: 2_000, duration_s: 2_700 },
  planned_tss: null,
  structure: {
    version: 1,
    pool_length_m: 25,
    steps: [
      nado("Z1", 200),
      veces(4, nado("Z1", 50, { send_off_s: 70, mode: "tecnica" })),
      veces(10, nado("Z3", 100, { send_off_s: 110 })),
      veces(4, nado("Z2", 100, { send_off_s: 115, equipment: ["palas", "pull_buoy"] })),
      nado("Z1", 200),
    ],
  },
});

const CARRERA = sesion({
  structure: {
    version: 1,
    steps: [
      { type: "interval", duration_s: 900, target: { zone: "Z2" } },
      {
        type: "repeat",
        reps: 3,
        children: [
          { type: "interval", duration_s: 600, target: { zone: "Z4" } },
          { type: "rest", duration_s: 300, target: { zone: "Z1" } },
        ],
      },
      { type: "interval", duration_s: 600, target: { zone: "Z1" } },
    ],
  },
});

async function pintar(desde?: string) {
  const arbol = await SesionSinHacerPage({
    params: Promise.resolve({ fecha: FECHA, asignacion: ID }),
    searchParams: Promise.resolve(desde ? { desde } : {}),
  });
  return renderToStaticMarkup(arbol);
}

beforeEach(() => {
  vi.clearAllMocks();
  fetchMyAssignments.mockResolvedValue([CARRERA]);
  rangosDeZonaPorDeporte.mockResolvedValue({ carrera: { Z1: "> 5:30 /km", Z2: "5:00–5:30 /km", Z4: "4:05–4:15 /km" } });
});

describe("la sesión que no se hizo", () => {
  it("lo dice llano y deja marcarla como hecha", async () => {
    const out = await pintar();
    expect(out).toContain("No realizado");
    expect(out).toContain("No consta que la hicieras.");
    expect(out).toContain("Marcar como hecha");
    // Solo lee ESE día.
    expect(fetchMyAssignments).toHaveBeenCalledWith({ from: FECHA, to: FECHA });
  });

  it("las cifras son las de la ficha de la sesión, con su regla de duración", async () => {
    const out = await pintar();
    // 70 minutos son «1:10 h» en toda la app (`partesDeDuracion`), no «1h 10min».
    expect(out).toContain("1:10");
    expect(out).not.toContain("1h 10min");
    expect(out).toContain("Duración");
    expect(out).toContain("TSS");
  });

  it("«Lo que tocaba» de una carrera es el perfil con sus pasos, con el ritmo de cada zona", async () => {
    const out = await pintar();
    expect(out).toContain("Lo que tocaba");
    expect(out).toContain("Perfil de «Umbral en llano»");
    // El rango va con guion corto, como en la ficha de la sesión.
    expect(out).toContain("4:05-4:15 /km");
    expect(out).not.toMatch(/[—–]/);
  });

  it("«Lo que tocaba» de una natación es la hoja de la piscina por bloques, con su material", async () => {
    fetchMyAssignments.mockResolvedValue([PISCINA]);
    rangosDeZonaPorDeporte.mockResolvedValue({});
    const out = await pintar();
    expect(out).toContain("Lo que tocaba");
    expect(out).toContain("Material");
    // Los bloques de la hoja de la ficha (`hojaPorBloques`), con su subtotal.
    expect(out).toContain("Calentamiento");
    expect(out).toContain("Serie principal");
    expect(out).toContain("Vuelta a la calma");
    expect(out).toContain("1.400 m");
    expect(out).toContain("10 × 100");
    // Las cifras de la natación: el total en metros y la piscina.
    expect(out).toContain("2.000");
    expect(out).toContain("Piscina");
    // Sin umbral, la última fila lleva a ponerlo.
    expect(out).toContain('href="/zonas"');
  });

  it("sin pasos, lo que escribió el entrenador (y nada del reloj: el día ya pasó)", async () => {
    fetchMyAssignments.mockResolvedValue([sesion({ description: "Rodaje libre por el parque, sin mirar el reloj." })]);
    const out = await pintar();
    expect(out).toContain("Rodaje libre por el parque, sin mirar el reloj.");
    expect(out).not.toContain("Sin archivo para el reloj");
  });

  it("un fallo al leer las zonas solo quita los rangos", async () => {
    rangosDeZonaPorDeporte.mockRejectedValue(new Error("sin red"));
    const out = await pintar();
    expect(out).toContain("Lo que tocaba");
    expect(out).not.toContain("4:05-4:15 /km");
  });
});

describe("la vuelta dice de dónde se vino", () => {
  it("sin `?desde=`, el Calendario con su día elegido", async () => {
    const out = await pintar();
    expect(out).toContain('href="/calendario?ym=2026-12&amp;dia=2026-12-19"');
    expect(out).toContain("Calendario");
    // «Ver el día» abre ESTA sesión en su ficha.
    expect(out).toContain(`href="/calendario/dia/${FECHA}?sesion=${ID}"`);
  });

  it("con `?desde=hoy`, «Hoy» y el día que se miraba allí; el origen viaja a la ficha", async () => {
    const out = await pintar("hoy");
    expect(out).toContain(`href="/?day=${FECHA}"`);
    expect(out).toContain(">Hoy<");
    expect(out).toContain(`href="/calendario/dia/${FECHA}?sesion=${ID}&amp;desde=hoy"`);
  });

  it("un `?desde=` que no se conoce no se cree", async () => {
    const out = await pintar("https://otra.parte");
    expect(out).toContain('href="/calendario?ym=2026-12&amp;dia=2026-12-19"');
    expect(out).not.toContain("otra.parte");
  });
});

describe("solo es para lo que no consta", () => {
  it("con actividad, a su ficha", async () => {
    fetchMyAssignments.mockResolvedValue([sesion({ actividades_emparejadas: [{ activity: { id: "i5001" } } as never] })]);
    await expect(pintar()).rejects.toThrow("NEXT_REDIRECT /actividades/i5001");
  });

  it.each(["completed", "skipped"] as const)("%s: a la ficha de la sesión", async (status) => {
    fetchMyAssignments.mockResolvedValue([sesion({ status })]);
    await expect(pintar()).rejects.toThrow(`NEXT_REDIRECT /calendario/dia/${FECHA}?sesion=${ID}`);
  });

  it("la de hoy todavía se puede hacer: a la ficha de la sesión", async () => {
    fetchMyAssignments.mockResolvedValue([sesion({ scheduled_date: "2026-12-25" })]);
    const arbol = SesionSinHacerPage({
      params: Promise.resolve({ fecha: "2026-12-25", asignacion: ID }),
      searchParams: Promise.resolve({}),
    });
    await expect(arbol).rejects.toThrow(`NEXT_REDIRECT /calendario/dia/2026-12-25?sesion=${ID}`);
  });

  it("de otro día o de otra persona (no está entre las suyas): 404", async () => {
    fetchMyAssignments.mockResolvedValue([]);
    await expect(pintar()).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("una dirección mal formada no llega a la base", async () => {
    const arbol = SesionSinHacerPage({
      params: Promise.resolve({ fecha: "ayer", asignacion: "1" }),
      searchParams: Promise.resolve({}),
    });
    await expect(arbol).rejects.toThrow("NEXT_NOT_FOUND");
    expect(fetchMyAssignments).not.toHaveBeenCalled();
  });
});
