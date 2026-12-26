/**
 * Tests de `lib/actividades/format.ts`.
 *
 * El bug que este fichero existe para cazar: antes de este cambio, las
 * funciones de aquí escribían números con `.toFixed()` crudo — punto inglés,
 * sin separador de miles, un decimal fijo sin mirar la magnitud. Una
 * distancia de sesión de 28.740.500 m salía como "28740.5 km", ilegible para
 * un atleta hispanohablante.
 *
 * Cada `it` de magnitud fija un umbral concreto de la tabla que pidió el
 * dueño de la app (decimales que escalan con la magnitud), no solo "un
 * ejemplo cualquiera" — así que si alguien mueve un corte sin querer, esto
 * grita con un valor exacto, no con un `toBeCloseTo` que lo disimula.
 *
 * EL SEPARADOR DE MILES SIGUE LA CONVENCIÓN RAE (2026-08-28): agrupa desde
 * 5 cifras, no desde 4 — "2122 km" sin punto, "28.741 km" con él. Es el
 * criterio que ya vivía en `lib/actividades/totales.ts`; una primera versión de
 * este fichero forzó `useGrouping: "always"` (agrupar desde 4 cifras) porque
 * el encargo original traía "2.122 km" como ejemplo sin haber comprobado esa
 * decisión previa, y se corrigió el mismo día. Ver el comentario de
 * `localeNumber` en `./format.ts`.
 */
import { afterEach, describe, expect, it } from "vitest";

import {
  cadenceLabel,
  formatCadence,
  formatCalories,
  formatDateShort,
  formatDistance,
  formatDuration,
  formatElevation,
  formatElevationDelta,
  formatHR,
  formatIntensity,
  formatPace,
  formatPaceFromSec,
  formatPercent,
  formatPower,
  formatSpeed,
  formatSwimPace,
  formatTimeShort,
  formatTimePrecise,
  intensityLabel,
} from "./format";

/* ========================================================================== */
/* formatDistance — el bug original, con los tres ejemplos LITERALES del      */
/* encargo (28.740.500 m / 2.122.200 m / 90.700 m)                            */
/* ========================================================================== */

describe("formatDistance · la natación, siempre en metros", () => {
  it("3200 m y no 3,2 km", () => {
    expect(formatDistance(3200, "natacion")).toBe("3200 m");
    expect(formatDistance(3200, "carrera")).toBe("3,2 km");
    expect(formatDistance(3200)).toBe("3,2 km");
  });
});

describe("formatDistance · los tres ejemplos exactos del encargo", () => {
  it("28.740.500 m → «28.741 km» (antes: «28740.5 km»; 5 cifras, SÍ agrupa)", () => {
    expect(formatDistance(28_740_500)).toBe("28.741 km");
  });

  it("2.122.200 m → «2122 km» (antes: «2122.2 km»; 4 cifras, RAE NO agrupa)", () => {
    // El encargo original pedía "2.122 km" con punto — era el propio error
    // que este test existe ahora para no repetir: 2122 son 4 cifras, y la
    // convención RAE (ya en stats.ts) no las agrupa. Solo el decimal
    // ".2" cambia de verdad respecto al bug original (se pierde al redondear).
    expect(formatDistance(2_122_200)).toBe("2122 km");
  });

  it("90.700 m → «90,7 km» (antes: «90.7 km»)", () => {
    expect(formatDistance(90_700)).toBe("90,7 km");
  });
});

describe("formatDistance · null y unidad", () => {
  it("null/undefined no inventan un 0", () => {
    expect(formatDistance(null)).toBe("—");
    expect(formatDistance(undefined)).toBe("—");
  });

  it("0 m es una distancia real, no un hueco: se enseña", () => {
    expect(formatDistance(0)).toBe("0 m");
  });

  it("por debajo de 1.000 m NUNCA cambia a km — la semántica no se toca", () => {
    expect(formatDistance(1)).toBe("1 m");
    expect(formatDistance(500)).toBe("500 m");
    expect(formatDistance(999)).toBe("999 m");
  });
});

describe("formatDistance · umbrales de magnitud (decimales que escalan)", () => {
  it("cruza a km justo en 1.000 m, con 1 decimal", () => {
    expect(formatDistance(1000)).toBe("1,0 km");
  });

  it("< 100 km: 1 decimal, coma española (el caso de 90,7 km del encargo)", () => {
    expect(formatDistance(5_000)).toBe("5,0 km");
    expect(formatDistance(21_097)).toBe("21,1 km"); // media maratón
    expect(formatDistance(99_700)).toBe("99,7 km");
  });

  it("100–999 km: sigue con 1 decimal (mismo criterio, sin salto de estilo)", () => {
    expect(formatDistance(100_000)).toBe("100,0 km");
    expect(formatDistance(999_900)).toBe("999,9 km");
  });

  it("1.000–9.999 km: sin decimales, pero SIN punto de millar (4 cifras, RAE)", () => {
    expect(formatDistance(1_000_000)).toBe("1000 km");
    expect(formatDistance(9_999_000)).toBe("9999 km");
  });

  it("≥ 10.000 km: mismo criterio sin decimales, y AQUÍ SÍ entra el punto (5 cifras)", () => {
    expect(formatDistance(10_000_000)).toBe("10.000 km");
  });

  it("redondea al entero más cercano en el tramo sin decimales", () => {
    // 2122.2 → 2122 (no 2123): el .2 se pierde al redondear, no al truncar.
    expect(formatDistance(2_122_200)).toBe("2122 km");
    // 2122.6 → 2123: confirma que SÍ redondea (no trunca) en ese tramo.
    expect(formatDistance(2_122_600)).toBe("2123 km");
  });
});

/* ========================================================================== */
/* formatSpeed — mismo bug, coma en vez de punto                              */
/* ========================================================================== */

describe("formatSpeed", () => {
  it("da 1 decimal con coma española (antes: punto inglés)", () => {
    expect(formatSpeed(10)).toBe("36,0 km/h"); // 10 m/s · 3.6
  });

  it("velocidades de bici reales", () => {
    expect(formatSpeed(8.33)).toBe("30,0 km/h");
    expect(formatSpeed(22.22)).toBe("80,0 km/h"); // bajada rápida
  });

  it("sin dato o negativo/cero → raya, no 0,0 km/h falso", () => {
    expect(formatSpeed(null)).toBe("—");
    expect(formatSpeed(undefined)).toBe("—");
    expect(formatSpeed(0)).toBe("—");
    expect(formatSpeed(-5)).toBe("—");
  });
});

/* ========================================================================== */
/* formatHR / formatPower / formatElevation / formatCalories / formatCadence  */
/* — sin decimales; el separador de miles sigue la convención RAE (desde     */
/* 5 cifras, no desde 4 — ver el comentario de localeNumber en ./format.ts)   */
/* ========================================================================== */

describe("formatHR", () => {
  it("bpm normal, sin separador (nunca llega a 4 cifras)", () => {
    expect(formatHR(148)).toBe("148 bpm");
  });

  it("sin dato → raya", () => {
    expect(formatHR(null)).toBe("—");
    expect(formatHR(0)).toBe("—");
  });
});

describe("formatPower", () => {
  it("vatios normales de sesión, sin decimales", () => {
    expect(formatPower(235)).toBe("235 W");
  });

  it("un pico de sprint de 4 cifras NO lleva punto (RAE agrupa desde 5)", () => {
    expect(formatPower(1200)).toBe("1200 W");
  });

  it("5 cifras SÍ agrupan, aunque en vatios sea un valor irreal", () => {
    expect(formatPower(12_000)).toBe("12.000 W");
  });

  it("sin dato → raya", () => {
    expect(formatPower(null)).toBe("—");
    expect(formatPower(0)).toBe("—");
  });
});

describe("formatElevation", () => {
  it("desnivel normal, sin decimales", () => {
    expect(formatElevation(450)).toBe("450 m");
  });

  it("un puerto largo de 4 cifras NO lleva punto (RAE agrupa desde 5)", () => {
    expect(formatElevation(2400)).toBe("2400 m");
  });

  it("null → raya; 0 es un desnivel real y se enseña", () => {
    expect(formatElevation(null)).toBe("—");
    expect(formatElevation(0)).toBe("0 m");
  });
});

describe("formatElevationDelta", () => {
  it("signo correcto, sin +0 raro", () => {
    expect(formatElevationDelta(0)).toBe("0 m");
    expect(formatElevationDelta(150)).toBe("+150 m");
    expect(formatElevationDelta(-150)).toBe("-150 m");
  });

  it("4 cifras conservan el signo y NO llevan punto (RAE agrupa desde 5)", () => {
    expect(formatElevationDelta(1500)).toBe("+1500 m");
    expect(formatElevationDelta(-1500)).toBe("-1500 m");
  });

  it("null → raya", () => {
    expect(formatElevationDelta(null)).toBe("—");
  });
});

describe("formatCalories", () => {
  it("calorías normales, sin decimales", () => {
    expect(formatCalories(650)).toBe("650 kcal");
  });

  it("una sesión larga de 4 cifras NO lleva punto (RAE agrupa desde 5)", () => {
    expect(formatCalories(3200)).toBe("3200 kcal");
  });

  it("sin dato → raya", () => {
    expect(formatCalories(null)).toBe("—");
    expect(formatCalories(0)).toBe("—");
  });
});

describe("formatCadence", () => {
  it("carrera dobla el valor de la actividad (un solo pie → ppm)", () => {
    expect(formatCadence(85, "ppm")).toBe("170 ppm");
  });

  it("bici y natación no doblan", () => {
    expect(formatCadence(90, "rpm")).toBe("90 rpm");
    expect(formatCadence(32, "strokes")).toBe("32 br/min");
  });

  it("sin valor o sin tipo → raya", () => {
    expect(formatCadence(null, "rpm")).toBe("—");
    expect(formatCadence(90, null)).toBe("—");
  });
});

/* ========================================================================== */
/* formatPercent — función nueva: sustituye los `.toFixed(0)` de compliance   */
/* en components/agenda/* y la ficha de la sesión                            */
/* ========================================================================== */

describe("formatPercent", () => {
  it("sin decimales, redondeado", () => {
    expect(formatPercent(87.6)).toBe("88%");
    expect(formatPercent(50)).toBe("50%");
    expect(formatPercent(0)).toBe("0%");
  });

  it("admite pasarse del 100% (sobre-cumplimiento del plan)", () => {
    expect(formatPercent(112)).toBe("112%");
  });

  it("null/undefined/NaN → raya, no 0%", () => {
    expect(formatPercent(null)).toBe("—");
    expect(formatPercent(undefined)).toBe("—");
    expect(formatPercent(NaN)).toBe("—");
  });
});

/* ========================================================================== */
/* Sin cambios: ritmo/duración en su formato propio mm:ss, y los que solo     */
/* mapean texto. Un smoke test cada uno para dejar constancia de que el       */
/* fichero entero se sigue comportando igual donde no se tocó nada.           */
/* ========================================================================== */

describe("funciones sin tocar (mm:ss propio, no decimal-locale)", () => {
  it("formatDuration", () => {
    // La regla de toda la app (`lib/duracion.ts`), con raya si no hay dato.
    expect(formatDuration(null)).toBe("—");
    expect(formatDuration(2700)).toBe("45 min");
    expect(formatDuration(3600)).toBe("1:00 h");
    expect(formatDuration(5000)).toBe("1:23 h");
    // Redondea: antes truncaba y 87 min y medio eran «1h 27min».
    expect(formatDuration(5250)).toBe("1:28 h");
  });

  it("formatTimePrecise", () => {
    expect(formatTimePrecise(299)).toBe("4:59");
    expect(formatTimePrecise(5025)).toBe("1:23:45");
  });

  it("formatPace (m/s → /km) y formatSwimPace (m/s → /100m)", () => {
    expect(formatPace(4)).toBe("4:10/km");
    expect(formatSwimPace(1.5)).toBe("1:07/100m");
  });

  it("formatPaceFromSec", () => {
    expect(formatPaceFromSec(90)).toBe("1:30/100m");
    expect(formatPaceFromSec(null)).toBe("—");
  });

  it("formatIntensity e intensityLabel despachan por disciplina", () => {
    expect(formatIntensity(4, "carrera")).toContain("/km");
    expect(formatIntensity(4, "natacion")).toContain("/100m");
    expect(formatIntensity(10, "ciclismo")).toContain("km/h");
    expect(intensityLabel("ciclismo")).toBe("Velocidad");
  });

  it("cadenceLabel", () => {
    expect(cadenceLabel("strokes")).toBe("Brazadas");
    expect(cadenceLabel("rpm")).toBe("Cadencia");
  });

  it("formatDateShort no toca números, solo fecha", () => {
    // Mediodía UTC: ningún huso horario real lo empuja a mayo o julio.
    expect(formatDateShort("2026-06-01T12:00:00Z")).toMatch(/jun/);
  });
});

/**
 * LA HORA DE UNA ACTIVIDAD ES LA DEL RELOJ DEL ATLETA, la pinte quien la pinte.
 *
 * `start_date_local` guarda la hora local del atleta COMO SI fuera UTC (un
 * `timestamptz`: la base lo devuelve «2026-12-19T08:30:00+00:00» para una
 * salida a las 8:30 de su reloj). Formatearla en el huso de quien pinta daba
 * «08:30» en el servidor (UTC) y «09:30» en el navegador (Europe/Madrid): el
 * error de hidratación #418 del día sin plan (25-dic-2026) y, una vez
 * hidratado, una hora falsa en pantalla.
 */
describe("la hora y el día de una actividad no dependen del huso de quien pinta", () => {
  // Node no vuelve a la zona del sistema al borrar `TZ`: se le dice cuál era.
  const ZONA_AL_ENTRAR = new Intl.DateTimeFormat().resolvedOptions().timeZone;
  afterEach(() => {
    process.env.TZ = ZONA_AL_ENTRAR;
  });

  // El servidor (UTC), el navegador de casi todos (Madrid, en invierno y en
  // verano), Canarias y los dos extremos del mapa.
  const ZONAS = ["UTC", "Europe/Madrid", "Atlantic/Canary", "America/Los_Angeles", "Pacific/Auckland"];

  for (const zona of ZONAS) {
    it(`${zona}: las 08:30 del reloj son «08:30»`, () => {
      process.env.TZ = zona;
      expect(formatTimeShort("2026-12-19T08:30:00+00:00")).toBe("08:30");
      expect(formatTimeShort("2026-07-19T08:30:00+00:00")).toBe("08:30");
      expect(formatTimeShort("2026-12-19T08:30:00Z")).toBe("08:30");
    });

    it(`${zona}: una salida de madrugada o de última hora no cambia de día`, () => {
      process.env.TZ = zona;
      expect(formatTimeShort("2026-12-19T00:10:00+00:00")).toBe("00:10");
      expect(formatTimeShort("2026-12-19T23:50:00+00:00")).toBe("23:50");
      expect(formatDateShort("2026-12-19T00:10:00+00:00")).toBe("sáb, 19 dic");
      expect(formatDateShort("2026-12-19T23:50:00+00:00")).toBe("sáb, 19 dic");
    });

    it(`${zona}: sin desfase escrito (una subida a mano) también es la hora del reloj`, () => {
      process.env.TZ = zona;
      expect(formatTimeShort("2026-12-19T08:30:00")).toBe("08:30");
      expect(formatDateShort("2026-12-19T23:50:00")).toBe("sáb, 19 dic");
    });
  }

  it("con el desfase de otra zona, sigue siendo el mismo instante", () => {
    // Si la base contestara en otra zona, «09:30+01:00» es el mismo 08:30 del reloj.
    expect(formatTimeShort("2026-12-19T09:30:00+01:00")).toBe("08:30");
  });
});
