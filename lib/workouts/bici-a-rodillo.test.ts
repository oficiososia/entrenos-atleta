/**
 * Tests de `bici-a-rodillo.ts` con SESIONES REALES: cada texto es una celda
 * del catálogo del entrenador (o su notación tal cual), pasada por el parser
 * de siempre (`parseWorkoutDescription`). Las reglas, en `docs/bici-a-rodillo.md`.
 */
import { describe, expect, it } from "vitest";

import {
  REGLAS_DEL_RODILLO,
  biciARodillo,
  encadenadoEnRodillo,
  type Convertida,
  type EntradaRodillo,
  type ResultadoRodillo,
} from "@/lib/workouts/bici-a-rodillo";
import { parseWorkoutDescription } from "@/lib/workouts/parser";
import { isValidStructure, type Step, type Target } from "@/lib/workouts/structure";

/* -------------------------------------------------------------------------- */

function entrada(texto: string, conPotencia = true, extra: Partial<EntradaRodillo> = {}): EntradaRodillo {
  const p = parseWorkoutDescription(texto, "ciclismo");
  return { structure: p.structure, estado: p.status, textos: { descripcion: texto, notas: p.executionNotes }, conPotencia, ...extra };
}

function convertida(r: ResultadoRodillo): Convertida {
  if (!r.convertible) throw new Error(`no convertible: ${r.motivo}`);
  return r;
}

function hojas(steps: readonly Step[], veces = 1, out: { s: Step; veces: number }[] = []) {
  for (const s of steps) {
    if (s.type === "repeat") hojas(s.children ?? [], veces * (s.reps ?? 1), out);
    else out.push({ s, veces });
  }
  return out;
}

function objetivos(steps: readonly Step[]): Target[] {
  return hojas(steps).flatMap(({ s }) => [s.target, s.ramp_from, s.ramp_to].filter((t): t is Target => !!t));
}

const zonas = (steps: readonly Step[]) => new Set(objetivos(steps).map((t) => t.zone).filter(Boolean));

/** Segundos por zona del trabajo (sin descansos). */
function segundosDeTrabajo(steps: readonly Step[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const { s, veces } of hojas(steps)) {
    if (s.type === "rest") continue;
    const z = (s.type === "ramp" ? s.ramp_to?.zone : s.target?.zone) ?? "—";
    out[z] = (out[z] ?? 0) + (s.duration_s ?? 0) * veces;
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/* Rodajes largos (§2)                                                         */
/* -------------------------------------------------------------------------- */

describe("rodaje Z2 de 2 a 4 h", () => {
  it("2 h: se quita lo que no se pedalea (mixto 15 %) y el trabajo en Z2 es el mismo", () => {
    const r = convertida(biciARodillo(entrada("120' continuo Z2")));
    expect(r.terreno).toBe("mixto");
    expect(r.rodillo.duracionS).toBe(102 * 60);
    expect(r.techo).toBe(false);
    expect(r.trabajoPct).toBe(100);
    expect(r.resumen[0]).toBe("2:00 h en calle → 1:42 h en rodillo, mismo trabajo en Z2.");
    // kJ = P·t·(1−f): mismo TSS de pedaleo que la calle, con el 15 % a 0 W.
    expect(r.rodillo.tss!).toBeCloseTo(r.calle.tss! * 0.85, 0);
    expect(zonas(r.structure.steps)).toEqual(new Set(["Z2"]));
    expect(isValidStructure(r.structure)).toBe(true);
  });

  it("2 h 11 (131′ del catálogo): sin techo y partido en bloques de 10′ con cadencia alta o de pie", () => {
    const r = convertida(biciARodillo(entrada("131' continuo Z2")));
    expect(r.rodillo.duracionS).toBe(111 * 60);
    expect(segundosDeTrabajo(r.structure.steps)).toEqual({ Z2: 111 * 60 });
    const mods = objetivos(r.structure.steps).map((t) => t.modifier ?? "");
    expect(mods.some((m) => m.includes("cadencia alta 100-110 rpm"))).toBe(true);
    expect(mods.some((m) => m.includes("de pie"))).toBe(true);
    expect(r.resumen[1]).toBe("Cada 10′, 1′ con cadencia alta o de pie para que no se haga largo.");
  });

  it("3 h: llega al techo de 2 h 30 y lo recupera subiendo dentro de la Z2", () => {
    const r = convertida(biciARodillo(entrada("180' continuo Z2")));
    expect(r.rodillo.duracionS).toBe(REGLAS_DEL_RODILLO.TECHO_RODILLO_S);
    expect(r.techo).toBe(true);
    expect(r.resumen[0]).toBe("3:00 h en calle → 2:30 h en rodillo (el techo): mismo trabajo, con la Z2 en su parte alta.");
    for (const t of objetivos(r.structure.steps)) {
      expect(t.zone).toBe("Z2");
      expect(t.pct_low).toBe(75.5);
      expect(t.pct_high).toBe(78); // nunca por encima del borde de la Z2
    }
  });

  it("3 h 28 (208′): el techo recorta y se dice cuánto trabajo se pierde", () => {
    const r = convertida(biciARodillo(entrada("208' continuo Z2")));
    expect(r.rodillo.duracionS).toBe(150 * 60);
    expect(r.trabajoPct).toBe(88);
    expect(r.resumen[0]).toBe("3:28 h en calle → 2:30 h en rodillo (el techo): el 88 % del trabajo, con la Z2 en su parte alta.");
  });

  it("3 h 30 (210′) sin potencia: por pulso, «parte alta» como indicación y aviso de deriva", () => {
    const r = convertida(biciARodillo(entrada("210' continuo Z2", false)));
    expect(r.rodillo.duracionS).toBe(150 * 60);
    for (const t of objetivos(r.structure.steps)) {
      expect(t.pct_low).toBeUndefined();
      expect(t.modifier).toContain("en la parte alta de la zona");
    }
    expect(objetivos(r.structure.steps).filter((t) => t.metric === "hr").length).toBeGreaterThan(0);
    expect(r.avisos).toContain("Manda el pulso: si sube sin que aprietes más, afloja para seguir en la zona.");
    expect(r.resumen[1]).toBe("Sin potencia: por pulso lo de 3′ o más; lo corto, por sensación.");
  });

  it("4 h con un techo de 4 h (constante cambiada): solo se quita lo que no se pedalea", () => {
    const reglas = { ...REGLAS_DEL_RODILLO, TECHO_RODILLO_S: 4 * 3600 };
    const r = convertida(biciARodillo(entrada("240' continuo Z2"), reglas));
    expect(r.rodillo.duracionS).toBe(204 * 60);
    expect(r.techo).toBe(false);
  });

  it("en llano se quita menos (10 %) que en montaña (20 %)", () => {
    const llano = convertida(biciARodillo(entrada("120' continuo Z2", true, { textos: { notas: "en llano" } })));
    const monte = convertida(biciARodillo(entrada("120' continuo Z2", true, { textos: { notas: "por el puerto de Piqueras" } })));
    expect(llano.rodillo.duracionS).toBe(108 * 60);
    expect(monte.rodillo.duracionS).toBe(96 * 60);
  });

  it("si el entrenador ya metió cadencia, no se añade la variedad", () => {
    const r = convertida(biciARodillo(entrada("120' continuo Z2", true, { textos: { notas: "con cadencia alta" } })));
    expect(r.structure.steps).toHaveLength(1);
  });
});

/* -------------------------------------------------------------------------- */
/* Tempo, umbral y VO2 (§3.3): las series no se tocan                          */
/* -------------------------------------------------------------------------- */

describe("series de tempo, umbral y VO2", () => {
  it("tempo 4x(10′ PZ2 + 5′ PZ3): igual en duración, zona y vatios", () => {
    const e = entrada("4x(10’ PZ2 + 5’ PZ3)");
    const r = convertida(biciARodillo(e));
    expect(r.rodillo.duracionS).toBe(r.calle.duracionS);
    expect(segundosDeTrabajo(r.structure.steps)).toEqual(segundosDeTrabajo(e.structure!.steps));
    expect(r.rodillo.tss).toBe(r.calle.tss);
    expect(r.resumen[0]).toBe("1:00 h en calle → 1:00 h en rodillo: las mismas series.");
  });

  it("umbral 10x4′ PZ4 r=2′ PZ1: el árbol sale idéntico con potencia", () => {
    const e = entrada("10x4’ PZ4 r=2’ PZ1");
    const r = convertida(biciARodillo(e));
    expect(r.structure).toEqual(e.structure);
  });

  it("umbral sin potencia: los 4′ por pulso, los 2′ de recuperación por sensación", () => {
    const r = convertida(biciARodillo(entrada("10x4’ PZ4 r=2’ PZ1", false)));
    const [serie, rec] = r.structure.steps[0]!.children!;
    expect(serie!.target).toEqual({ zone: "Z4", metric: "hr" });
    expect(rec!.target).toEqual({ zone: "Z1", modifier: "por sensación" });
  });

  it("VO2 4x4′ PZ6 r′=2′PZ2: igual; sin potencia, los 4′ por pulso", () => {
    const con = convertida(biciARodillo(entrada("4x4’ PZ6 r’=2’PZ2")));
    expect(con.rodillo.duracionS).toBe(con.calle.duracionS);
    const sin = convertida(biciARodillo(entrada("4x4’ PZ6 r’=2’PZ2", false)));
    expect(objetivos(sin.structure.steps).find((t) => t.zone === "Z6")).toEqual({ zone: "Z6", metric: "hr" });
  });

  it("calentamiento y vuelta a la calma de hasta 20′ no se acortan", () => {
    const r = convertida(biciARodillo(entrada("20' Z1 + 3x10' PZ3 r=3' PZ1 + 10' Z1")));
    expect(r.structure.steps[0]!.duration_s).toBe(1200);
    expect(r.structure.steps[2]!.duration_s).toBe(600);
    expect(r.rodillo.duracionS).toBe(r.calle.duracionS);
  });

  it("un rodaje largo detrás de las series sí se acorta, y se dice", () => {
    const r = convertida(biciARodillo(entrada("10x4’ PZ4 r=2’ PZ1 + 60' Z2")));
    expect(r.rodillo.duracionS).toBe(60 * 60 + 51 * 60);
    expect(r.resumen[0]).toBe("2:00 h en calle → 1:51 h en rodillo: las mismas series y el rodaje con el mismo trabajo.");
  });

  it("AJUSTE_POTENCIA_RODILLO cambia los % pero no la zona", () => {
    const reglas = { ...REGLAS_DEL_RODILLO, AJUSTE_POTENCIA_RODILLO: 0.97 };
    const r = convertida(biciARodillo(entrada("2x30\" al 100% R’=3’. R:5’Z1  + 3x20\" al 100% R’=2’"), reglas));
    const t = objetivos(r.structure.steps).find((x) => x.pct_low != null)!;
    expect(t.pct_low).toBe(97);
    expect(t.zone).toBeUndefined();
  });
});

/* -------------------------------------------------------------------------- */
/* Sprints (§4.3)                                                              */
/* -------------------------------------------------------------------------- */

describe("sprints", () => {
  it("«al 100 %»: misma duración y recuperación, fuera de ERG", () => {
    const e = entrada("2x30\" al 100% R’=3’. R:5’Z1  + 3x20\" al 100% R’=2’");
    const r = convertida(biciARodillo(e));
    expect(r.rodillo.duracionS).toBe(r.calle.duracionS);
    const sprints = objetivos(r.structure.steps).filter((t) => t.modifier?.includes("al 100%"));
    expect(sprints.every((t) => t.modifier!.includes("sin ERG (modo nivel o pendiente)"))).toBe(true);
    expect(r.avisos).toContain("Los sprints, con el ERG apagado: en ERG el rodillo no te deja ir a tope.");
  });

  it("Z7 de pie y sentado: se conserva el «de pie» y va por sensación sin potencia", () => {
    const r = convertida(biciARodillo(entrada("3x(2x 40\"Z7 - 10\" de pie + 30\" sentado r’:2’) R’:4’ Z1", false)));
    const z7 = hojas(r.structure.steps).filter(({ s }) => s.target?.zone === "Z7");
    expect(z7.every(({ s }) => s.target!.modifier!.includes("por sensación"))).toBe(true);
    expect(z7.some(({ s }) => s.note === "de pie")).toBe(true);
    // sin potencia, la carga del «al 100 %» se mantiene (su % se queda)
    const al100 = convertida(biciARodillo(entrada("2x30\" al 100% R’=3’", false)));
    const al100Con = convertida(biciARodillo(entrada("2x30\" al 100% R’=3’", true)));
    expect(al100.rodillo.tss).toBe(al100Con.rodillo.tss);
  });
});

/* -------------------------------------------------------------------------- */
/* Cuestas y bajadas (§4.1)                                                    */
/* -------------------------------------------------------------------------- */

describe("cuestas y puertos", () => {
  it("4x2′ progresivo PZ5 a PZ6 cuesta 5-7 % r= bajada: la cuesta es cadencia, la bajada 2′ suaves", () => {
    const r = convertida(biciARodillo(entrada("4x2’ progresivo PZ5 a PZ6 cuesta 5-7% r= bajada")));
    const [subida, bajada] = r.structure.steps[0]!.children!;
    expect(subida!.type).toBe("ramp");
    expect(subida!.ramp_from!.zone).toBe("Z5");
    expect(subida!.ramp_to!.zone).toBe("Z6");
    expect(subida!.note).toBe("progresivo PZ5 a PZ6 · cadencia 70-80 rpm (como en la cuesta)");
    expect(bajada).toEqual({ type: "rest", duration_s: 120, target: { zone: "Z1", metric: "power" }, note: "suave, en lugar de la bajada" });
    expect(r.calle.conBajadas).toBe(true);
    expect(r.resumen[0]).toBe("8 min + bajadas en calle → 16 min en rodillo: las mismas series y 2 min suaves en lugar de cada bajada.");
  });

  it("6x5′ PZ5 cuesta 5 %, r′:la bajada: bajada de 5′ y la cuesta como cadencia en el modificador", () => {
    const r = convertida(biciARodillo(entrada("6x5’ PZ5 cuesta 5%, r’:la bajada")));
    const [subida, bajada] = r.structure.steps[0]!.children!;
    expect(subida!.target).toEqual({ zone: "Z5", metric: "power", modifier: "cadencia 70-80 rpm (como en la cuesta)" });
    expect(bajada!.duration_s).toBe(300);
    expect(r.rodillo.duracionS).toBe(3600);
  });

  it("6x8′ PZ4, subiendo puerto: sin descanso escrito se le pone la bajada (no son 48′ seguidos de Z4)", () => {
    const r = convertida(biciARodillo(entrada("6x8’ PZ4, subiendo puerto")));
    const hijos = r.structure.steps[0]!.children!;
    expect(hijos.map((h) => h.type)).toEqual(["interval", "rest"]);
    expect(hijos[1]!.duration_s).toBe(300);
    expect(r.resumen[0]).toBe("48 min en calle → 1:18 h en rodillo: las mismas series y 5 min suaves en lugar de cada bajada.");
  });

  it("escalera 10′PZ4/bajada…1′ all out: cada bajada igual al esfuerzo, de 1′ a 5′", () => {
    const r = convertida(biciARodillo(entrada("10’PZ4/bajada; 7’ prog PZ4-PZ5/bajada; 5’PZ5/bajada; 3’PZ6/bajada; 1’all out")));
    const bajadas = r.structure.steps.filter((s) => s.type === "rest").map((s) => s.duration_s);
    expect(bajadas).toEqual([300, 300, 300, 180]);
    const ultimo = r.structure.steps[r.structure.steps.length - 1]!;
    expect(ultimo.target!.modifier).toContain("sin ERG");
  });

  it("los metros pasan a tiempo con la velocidad de subida y se avisa de que es estimado", () => {
    const r = convertida(biciARodillo(entrada("Puerto 4km sensacion PZ4/Z5 últimos 300m PZ6")));
    const [paso] = r.structure.steps;
    expect(paso!.distance_m).toBeUndefined();
    expect(paso!.duration_s).toBe(77); // 300 m a 14 km/h
    expect(r.avisos.some((a) => a.includes("estimación"))).toBe(true);
    expect(r.avisos).toContain("Parte de la sesión va en texto: «Puerto 4km sensacion PZ4/Z5».");
  });

  it("las cuestas no cambian la zona de nada", () => {
    for (const t of ["4x(3’+1’ cuesta 5-7% PZ6 r’=3’/2’)r’=5’ PZ1", "2x15' PZ5 cuesta 5%", "10x2’ cuesta 5-7% PZ6 r’=2’ PZ2"]) {
      const e = entrada(t);
      const r = convertida(biciARodillo(e));
      const antes = zonas(e.structure!.steps);
      for (const z of zonas(r.structure.steps)) expect(antes.has(z) || z === "Z1").toBe(true);
      expect(JSON.stringify(r.structure)).not.toMatch(/cuesta \d/);
      expect(isValidStructure(r.structure)).toBe(true);
    }
  });
});

/* -------------------------------------------------------------------------- */
/* Texto libre y sensaciones (§4.2)                                            */
/* -------------------------------------------------------------------------- */

describe("texto libre", () => {
  it("«1h30 rodaje Z2» (el parser no la entiende): estructura propuesta en Z2", () => {
    const r = convertida(biciARodillo(entrada("1h30 rodaje Z2", true, { duracionPlanificadaS: 5400 })));
    expect(r.propuesta).toBe(true);
    expect(r.calle.duracionS).toBe(5400);
    expect(r.structure.steps[0]).toEqual({ type: "interval", duration_s: 600, target: { zone: "Z1" } });
    expect(segundosDeTrabajo(r.structure.steps).Z2).toBe(64 * 60); // 75′ × 0,85
    expect(r.resumen[0]).toBe("1:30 h en calle → 1:19 h en rodillo, mismo trabajo en Z2.");
    expect(r.resumen[1]).toBe("Va en texto: te proponemos un rodaje en Z2, con 10′ suaves al empezar y 5′ al acabar.");
  });

  it("«2h por sensaciones» sin intensidad: rodaje en Z1", () => {
    const r = convertida(biciARodillo(entrada("2h por sensaciones", true, { duracionPlanificadaS: 7200 })));
    expect(zonas(r.structure.steps)).toEqual(new Set(["Z1"]));
  });

  it("«2h bici Z4 con cadencia alta» sin estructura: no se inventa, se explica", () => {
    const r = biciARodillo(entrada("2h bici Z4 con cadencia alta", true, { duracionPlanificadaS: 7200 }));
    expect(r).toEqual({
      convertible: false,
      motivo: "sensaciones",
      explicacion: "Esta sesión va por sensaciones: pregúntale a tu entrenador cómo hacerla en rodillo.",
    });
  });

  it("sin estructura ni duración: no hay nada que convertir", () => {
    expect(biciARodillo({ structure: null, conPotencia: true })).toMatchObject({ convertible: false, motivo: "vacia" });
    expect(biciARodillo(entrada("por sensaciones"))).toMatchObject({ convertible: false, motivo: "sensaciones" });
  });
});

/* -------------------------------------------------------------------------- */
/* Lo que no se convierte (§5)                                                 */
/* -------------------------------------------------------------------------- */

describe("cuándo no se convierte", () => {
  it.each([
    ["salida en grupo 3h", "grupo"],
    ["90' Z2 técnica de bajada en el puerto", "tecnica"],
    ["Simulación de carrera: 2x20' PZ4 con bajada técnica", "tecnica"],
    ["Simulación de carrera 2x20' PZ4 y bajada del puerto", "simulacion"],
    ["120' Z2 en MTB", "fuera_de_carretera"],
    ["180' Z2 con la grupeta", "grupo"],
  ])("«%s» → %s", (texto, motivo) => {
    const r = biciARodillo(entrada(texto, true, { duracionPlanificadaS: 7200 }));
    expect(r.convertible).toBe(false);
    if (!r.convertible) {
      expect(r.motivo).toBe(motivo);
      expect(r.explicacion.length).toBeGreaterThan(20);
    }
  });

  it("una simulación sin bajadas sí se convierte", () => {
    const r = biciARodillo(entrada("2x20' PZ4 r=5' PZ1", true, { textos: { titulo: "Simulación de carrera" } }));
    expect(r.convertible).toBe(true);
  });
});

/* -------------------------------------------------------------------------- */
/* Encadenados (§6)                                                            */
/* -------------------------------------------------------------------------- */

describe("encadenado", () => {
  it("la bici se convierte y la carrera no se toca", () => {
    const carrera = parseWorkoutDescription("30' continuo Z2", "carrera");
    const [bici, run] = encadenadoEnRodillo([
      { deporte: "ciclismo", entrada: entrada("104' continuo Z2") },
      { deporte: "carrera", entrada: { structure: carrera.structure, conPotencia: false } },
    ]);
    expect(run).toEqual({ deporte: "carrera", rodillo: null });
    const b = convertida(bici!.rodillo!);
    expect(b.rodillo.duracionS).toBe(88 * 60);
    expect(b.avisos).toContain("Deja las zapatillas junto al rodillo: la transición, igual de corta.");
  });

  it("un encadenado con natación delante: solo la bici", () => {
    const tramos = encadenadoEnRodillo([
      { deporte: "natacion", entrada: { structure: null, conPotencia: false } },
      { deporte: "ciclismo", entrada: entrada("10x4’ PZ4 r=2’ PZ1") },
    ]);
    expect(tramos[0]!.rodillo).toBeNull();
    expect(tramos[1]!.rodillo!.convertible).toBe(true);
  });
});

/* -------------------------------------------------------------------------- */
/* Invariantes sobre todo el catálogo de bici de los tests                     */
/* -------------------------------------------------------------------------- */

describe("invariantes", () => {
  const CATALOGO = [
    "120' continuo Z2", "180' continuo Z2", "208' continuo Z2", "4x(10’ PZ2 + 5’ PZ3)", "6x(10’ PZ2 + 1’ PZ3)",
    "10x4’ PZ4 r=2’ PZ1", "12x4’ PZ4 r=2’ PZ1", "4x4’ PZ6 r’=2’PZ2", "2x(60\"PZ6/20\"; 40\"PZ6/20\"; 20\"PZ6/20\")r’=3’ en llano",
    "4x2’ progresivo PZ5 a PZ6 cuesta 5-7% r= bajada", "2x(4’ progresivos PZ3 a PZ6)r’:bajada", "8’ puerto progresivos PZ3 a PZ6",
    "13x1’30 cuesta 5-7%PZ6 r’=2’PZ2", "2x30\" al 100% R’=3’. R:5’Z1  + 3x20\" al 100% R’=2’",
  ];

  it.each(CATALOGO)("«%s»: estructura válida, zonas de la calle (o Z1 de recuperación) y nunca más largo que el techo sin series", (texto) => {
    for (const conPotencia of [true, false]) {
      const e = entrada(texto, conPotencia);
      const r = convertida(biciARodillo(e));
      expect(isValidStructure(r.structure)).toBe(true);
      const antes = zonas(e.structure!.steps);
      for (const z of zonas(r.structure.steps)) expect(antes.has(z) || z === "Z1").toBe(true);
      expect(r.resumen.length).toBeGreaterThanOrEqual(1);
      expect(r.resumen.length).toBeLessThanOrEqual(2);
      expect(r.resumen[0]).toMatch(/ en calle → .* en rodillo/);
      expect(r.avisos[0]).toContain("ventilador");
      // No se toca la entrada.
      expect(e.structure).toEqual(parseWorkoutDescription(texto, "ciclismo").structure);
    }
  });
});
