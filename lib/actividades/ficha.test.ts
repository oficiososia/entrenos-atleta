import { describe, expect, it } from "vitest";

import { seDesplaza } from "./discipline-config";
import {
  PUNTOS_DE_LA_FICHA,
  cifrasDeLaFicha,
  estadoContraElPlan,
  filasDeLasRepeticiones,
  filasDelPlan,
  formatIF,
  fraseDeAplausos,
  fraseDelRpe,
  horaDelReloj,
  horaCorta,
  indiceInicialDelCursor,
  motivoSinRecorrido,
  origenDeLaFicha,
  partirCifra,
  reducirSeries,
  repeticionesDeLaFicha,
  resumenDeLaBanda,
  seriesSinDesplazarse,
  textoDeRepeticion,
  tiempoEnZona,
  vueltaDeLaFicha,
  type ActividadParaCifras,
} from "./ficha";

const bici = { discipline: "ciclismo" as const, showElevation: true, showPower: true, showSwimLengths: false };
const carrera = { discipline: "carrera" as const, showElevation: true, showPower: false, showSwimLengths: false };
const nado = { discipline: "natacion" as const, showElevation: false, showPower: false, showSwimLengths: true };

const base: ActividadParaCifras = {
  distance_m: 38600,
  moving_time_s: 4600,
  total_elevation_gain: 431,
  average_speed_ms: 8.39,
  average_heartrate: 146,
  has_heartrate: true,
  average_watts: 231,
  weighted_average_watts: 248,
  tss: 92,
  if_factor: 0.83,
  calories: 900,
};

describe("reducirSeries", () => {
  it("una salida de 5 h llega con 360 puntos por serie, no con 18.000", () => {
    const n = 5 * 3600;
    const s = reducirSeries({
      bucket_s: 1,
      sampled_at_s: Array.from({ length: n }, (_, i) => i),
      watts: Array.from({ length: n }, (_, i) => 150 + (i % 60)),
      heartrate: Array.from({ length: n }, () => 140),
      lat: Array.from({ length: n }, (_, i) => 42 + i / 1e6),
      lng: Array.from({ length: n }, (_, i) => -2 - i / 1e6),
    });
    expect(s).not.toBeNull();
    expect(s!.t).toHaveLength(PUNTOS_DE_LA_FICHA);
    expect(s!.potencia).toHaveLength(PUNTOS_DE_LA_FICHA);
    expect(s!.lat).toHaveLength(PUNTOS_DE_LA_FICHA);
    expect(s!.t[0]).toBe(0);
    expect(s!.t[PUNTOS_DE_LA_FICHA - 1]).toBeLessThan(n);
    expect(s!.pulso![10]).toBe(140);
    expect(s!.altitud).toBeNull();
  });

  it("una serie corta se queda como está", () => {
    const s = reducirSeries({ bucket_s: 1, sampled_at_s: [0, 1, 2], heartrate: [100, 110, 120] });
    expect(s!.t).toEqual([0, 1, 2]);
    expect(s!.pulso).toEqual([100, 110, 120]);
  });

  it("los huecos (NaN) no cuentan en la media y un tramo vacío queda en null", () => {
    const n = 720;
    const s = reducirSeries({
      bucket_s: 1,
      sampled_at_s: Array.from({ length: n }, (_, i) => i),
      heartrate: Array.from({ length: n }, (_, i) => (i < 2 ? Number.NaN : i % 2 ? 150 : Number.NaN)),
    });
    expect(s!.pulso![0]).toBeNull();
    expect(s!.pulso![1]).toBe(150);
  });

  it("sin posición completa no hay marcador; sin series, nada", () => {
    const s = reducirSeries({ bucket_s: 1, sampled_at_s: [0, 1, 2], heartrate: [1, 2, 3], lat: [42, 42, 42] });
    expect(s!.lat).toBeNull();
    expect(s!.lng).toBeNull();
    expect(reducirSeries({ bucket_s: 1, sampled_at_s: [0, 1, 2] })).toBeNull();
    expect(reducirSeries(null)).toBeNull();
  });
});

describe("partirCifra", () => {
  it("separa el número de su unidad", () => {
    expect(partirCifra("38,6 km")).toEqual({ valor: "38,6", unidad: "km" });
    expect(partirCifra("4:35/km")).toEqual({ valor: "4:35", unidad: "/km" });
    expect(partirCifra("1:16:40")).toEqual({ valor: "1:16:40", unidad: "" });
    expect(partirCifra("1:42/100m")).toEqual({ valor: "1:42", unidad: "/100m" });
  });
});

describe("cifrasDeLaFicha", () => {
  it("con potencia: las seis de la maqueta, con el IF junto al TSS", () => {
    const c = cifrasDeLaFicha(base, bici);
    expect(c.map((x) => x.etiqueta)).toEqual(["Distancia", "Tiempo", "Desnivel", "Pot. norm.", "Pulso", "TSS"]);
    expect(c[3]).toEqual({ etiqueta: "Pot. norm.", valor: "248", unidad: "W" });
    expect(c[4]).toEqual({ etiqueta: "Pulso", valor: "146", unidad: "ppm" });
    expect(c[5]).toEqual({ etiqueta: "TSS", valor: "92", unidad: "IF 0,83" });
  });

  it("en el rodillo no hay «0 m» de desnivel: entra la potencia media", () => {
    const c = cifrasDeLaFicha({ ...base, total_elevation_gain: 0 }, bici);
    expect(c.map((x) => x.etiqueta)).toEqual(["Distancia", "Tiempo", "Pot. norm.", "Pulso", "TSS", "Pot. media"]);
    expect(c[5]).toEqual({ etiqueta: "Pot. media", valor: "231", unidad: "W" });
  });

  it("sin potencia: el ritmo ocupa su sitio", () => {
    const c = cifrasDeLaFicha({ ...base, average_watts: null, weighted_average_watts: null, average_speed_ms: 3.5 }, carrera);
    expect(c.map((x) => x.etiqueta)).toEqual(["Distancia", "Tiempo", "Desnivel", "Ritmo", "Pulso", "TSS"]);
  });

  it("sin TSS ni pulso no deja huecos: filas completas de tres", () => {
    const c = cifrasDeLaFicha({ ...base, tss: null, if_factor: null, has_heartrate: false, average_heartrate: null, calories: null, average_watts: null }, carrera);
    expect(c).toHaveLength(3);
  });

  it("natación: largos en vez de desnivel, y nunca inventa el TSS", () => {
    const c = cifrasDeLaFicha({ ...base, total_elevation_gain: null, average_watts: null, tss: null, calories: null }, nado, 96);
    expect(c.map((x) => x.etiqueta)).toEqual(["Distancia", "Tiempo", "Largos"]);
    expect(c.some((x) => x.etiqueta === "TSS")).toBe(false);
  });
});

describe("formatIF", () => {
  it("dos decimales con coma, o nada", () => {
    expect(formatIF(0.826)).toBe("0,83");
    expect(formatIF(null)).toBe("—");
    expect(formatIF(0)).toBe("—");
  });
});

describe("filasDelPlan", () => {
  it("solo compara lo que el plan trae", () => {
    const f = filasDelPlan({ duration_s: 4500, distance_m: null, tss: 90 }, { moving_time_s: 4600, distance_m: 38600, tss: 92 }, "ciclismo");
    expect(f.map((x) => x.concepto)).toEqual(["Duración", "TSS"]);
    expect(f[0].estado).toBe("bien");
    expect(f[1]).toMatchObject({ plan: "90", hecho: "92", estado: "bien" });
  });

  it("fuera del ±10 % avisa; sin dato hecho no compara", () => {
    expect(estadoContraElPlan(3000, 4500)).toBe("aviso");
    expect(estadoContraElPlan(null, 4500)).toBe("sin-comparar");
    const f = filasDelPlan({ duration_s: 3600, distance_m: 10000, tss: 60 }, { moving_time_s: 3600, distance_m: 8000, tss: null }, "carrera");
    expect(f[1].estado).toBe("aviso");
    expect(f[2]).toMatchObject({ hecho: "sin dato", estado: "sin-comparar" });
  });
});

describe("repeticionesDeLaFicha", () => {
  const iv = (w: number) => ({ duration_s: 120, mean_watts: w, mean_hr: 160, mean_pace_s_per_km: null, basis: "power" as const });

  it("cada repetición contra la banda de las series del plan", () => {
    const r = repeticionesDeLaFicha(
      [iv(331), iv(329), iv(306)],
      [
        { kind: "interval", targetMin: 150, targetMax: 180 },
        { kind: "interval", targetMin: 320, targetMax: 340 },
        { kind: "rest", targetMin: null, targetMax: null },
        { kind: "interval", targetMin: 320, targetMax: 340 },
        { kind: "rest", targetMin: null, targetMax: null },
        { kind: "interval", targetMin: 320, targetMax: 340 },
      ],
    );
    expect(r!.banda).toEqual({ min: 320, max: 340 });
    expect(r!.repeticiones.map((x) => x.enBanda)).toEqual([true, true, false]);
  });

  it("sin banda en el plan no juzga; con una sola repetición no hay tira", () => {
    expect(repeticionesDeLaFicha([iv(300), iv(310)], [])!.repeticiones[0].enBanda).toBeNull();
    expect(repeticionesDeLaFicha([iv(300)], [])).toBeNull();
  });

  it("40 repeticiones salen las 40, numeradas", () => {
    const r = repeticionesDeLaFicha(Array.from({ length: 40 }, (_, i) => iv(300 + i)), []);
    expect(r!.repeticiones).toHaveLength(40);
    expect(r!.repeticiones[39].n).toBe(40);
  });

  const plan = (n: number) =>
    Array.from({ length: n }, () => [
      { kind: "interval" as const, targetMin: 320, targetMax: 340 },
      { kind: "rest" as const, targetMin: null, targetMax: null },
    ]).flat();

  it("con banda, las series añaden sus filas a «Lo que tocaba»", () => {
    const r = repeticionesDeLaFicha([iv(331), iv(334), iv(330), iv(312), iv(306)], plan(5));
    expect(r!.delPlan).toBe(5);
    expect(filasDeLasRepeticiones(r)).toEqual([
      { concepto: "Series", plan: "5", hecho: "5", estado: "bien" },
      { concepto: "En las series", plan: "320-340 W", hecho: "323 W", estado: "bien" },
      { concepto: "En la banda", plan: "5 de 5", hecho: "3 de 5", estado: "aviso" },
    ]);
    expect(resumenDeLaBanda(r)).toBe("La 4 y la 5, por debajo");
  });

  it("el resumen de la banda: todas, una sola, por encima o muchas", () => {
    expect(resumenDeLaBanda(repeticionesDeLaFicha([iv(331), iv(334)], plan(2)))).toBe("Todas en la banda");
    expect(resumenDeLaBanda(repeticionesDeLaFicha([iv(331), iv(360)], plan(2)))).toBe("La 2, por encima");
    expect(resumenDeLaBanda(repeticionesDeLaFicha([iv(300), iv(360), iv(330)], plan(3)))).toBe("2 fuera de la banda");
    expect(resumenDeLaBanda(repeticionesDeLaFicha([iv(300), iv(301), iv(302), iv(303), iv(330)], plan(5)))).toBe("4 fuera de la banda");
  });

  it("con potencia, la banda sale de la zona del plan y de las zonas del atleta", () => {
    const soloZona = Array.from({ length: 3 }, () => [
      { kind: "interval" as const, zone: "Z5", targetMin: null, targetMax: null },
      { kind: "rest" as const, zone: "Z1", targetMin: null, targetMax: null },
    ]).flat();
    const vatios = (z: string) => (z === "Z5" ? { min: 320, max: 340 } : null);
    const r = repeticionesDeLaFicha([iv(331), iv(329), iv(306)], soloZona, vatios);
    expect(r).toMatchObject({ banda: { min: 320, max: 340 }, zona: "Z5", delPlan: 3 });
    expect(r!.repeticiones.map((x) => x.enBanda)).toEqual([true, true, false]);
    // Sin sus zonas no se inventa ninguna banda.
    expect(repeticionesDeLaFicha([iv(331), iv(329)], soloZona)!.banda).toBeNull();
    // Con pulso, la zona de potencia no se le aplica a las pulsaciones.
    const porPulso = [165, 168].map((hr) => ({ duration_s: 120, mean_watts: null, mean_hr: hr, mean_pace_s_per_km: null, basis: "hr" as const }));
    expect(repeticionesDeLaFicha(porPulso, soloZona, vatios)!.banda).toBeNull();
  });

  it("sin banda no hay filas ni resumen: no se compara con nada", () => {
    const r = repeticionesDeLaFicha([iv(300), iv(310)], []);
    expect(filasDeLasRepeticiones(r)).toEqual([]);
    expect(resumenDeLaBanda(r)).toBe("");
    expect(filasDeLasRepeticiones(null)).toEqual([]);
  });
});

describe("el cursor, las zonas y la hora", () => {
  const series = (potencia: (number | null)[] | null, pulso: (number | null)[] | null) => ({
    t: [0, 5, 10, 15, 20],
    potencia,
    pulso,
    altitud: null,
    velocidad: null,
    lat: null,
    lng: null,
  });

  it("el cursor arranca en el momento más fuerte", () => {
    expect(indiceInicialDelCursor(series([100, 340, null, 200, 120], [120, 130, 150, 160, 140]), true)).toBe(1);
    // Sin potencia (o sin enseñarla), el pulso.
    expect(indiceInicialDelCursor(series([100, 340, null, 200, 120], [120, 130, 150, 160, 140]), false)).toBe(3);
    expect(indiceInicialDelCursor(series(null, [120, 130, 150, 160, 140]), true)).toBe(3);
    // Sin ninguna de las dos, a la mitad; sin series, no hay cursor.
    expect(indiceInicialDelCursor(series(null, null), true)).toBe(2);
    expect(indiceInicialDelCursor(null, true)).toBeNull();
  });

  it("el tiempo en una zona, en minutos", () => {
    expect(tiempoEnZona(0)).toBe("0 min");
    expect(tiempoEnZona(45)).toBe("45 s");
    expect(tiempoEnZona(1440)).toBe("24 min");
    expect(tiempoEnZona(59.7)).toBe("1 min");
    expect(tiempoEnZona(3600)).toBe("1:00 h");
    expect(tiempoEnZona(5220)).toBe("1:27 h");
  });

  it("la hora, sin el cero de delante", () => {
    expect(horaCorta("07:10")).toBe("7:10");
    expect(horaCorta("19:20")).toBe("19:20");
    expect(horaCorta("00:05")).toBe("0:05");
  });
});

describe("origenDeLaFicha", () => {
  it("vuelve a la pantalla de la que vino, con su nombre", () => {
    expect(origenDeLaFicha("https://nexo.test/calendario/dia/2026-12-22", "nexo.test")).toEqual({
      href: "/calendario/dia/2026-12-22",
      etiqueta: "Calendario",
    });
    expect(origenDeLaFicha("https://nexo.test/grupo", "nexo.test").etiqueta).toBe("Grupo");
  });

  it("otra web, otra ficha o nada: Actividades", () => {
    const d = { href: "/actividades", etiqueta: "Actividades" };
    expect(origenDeLaFicha("https://otra.test/calendario", "nexo.test")).toEqual(d);
    expect(origenDeLaFicha("https://nexo.test/actividades/i123", "nexo.test")).toEqual(d);
    expect(origenDeLaFicha("https://nexo.test/ajustes", "nexo.test")).toEqual(d);
    expect(origenDeLaFicha("no es una url", "nexo.test")).toEqual(d);
    expect(origenDeLaFicha(null, "nexo.test")).toEqual(d);
  });
});

describe("horaDelReloj", () => {
  const a = (start_date: string | null, start_date_local: string, sin_hora = false) => ({ start_date, start_date_local, sin_hora });
  it("en la zona del atleta, en invierno, en verano y de viaje", () => {
    expect(horaDelReloj("2026-12-07T05:40", a("2026-12-07T05:40:00+00:00", "2026-12-07T06:40:00+00:00"))).toBe("6:40");
    expect(horaDelReloj("2026-07-19T06:00", a("2026-07-19T06:12:00Z", "2026-07-19T08:12:00+00:00"))).toBe("8:00");
    expect(horaDelReloj("2026-12-07T18:00", a("2026-12-07T17:50:00Z", "2026-12-08T06:50:00Z"))).toBe("7:00");
    // Un desfase de media hora, y un reloj local escrito sin zona.
    expect(horaDelReloj("2026-12-07T02:00", a("2026-12-07T02:10:00Z", "2026-12-07T07:40:00"))).toBe("7:30");
  });
  it("sin el instante, sin hora o con un desfase imposible, no la inventa", () => {
    expect(horaDelReloj("2026-12-07T05:00", a(null, "2026-12-07T06:40:00Z"))).toBeNull();
    expect(horaDelReloj("2026-12-07T05:00", a("2026-12-07T05:40:00Z", "2026-12-07T00:00:00Z", true))).toBeNull();
    expect(horaDelReloj("2026-12-07T05:00", a("2026-12-05T05:40:00Z", "2026-12-07T06:40:00Z"))).toBeNull();
    expect(horaDelReloj("no es una hora", a("2026-12-07T05:40:00Z", "2026-12-07T06:40:00Z"))).toBeNull();
  });
});

describe("sin desplazarse (el gimnasio)", () => {
  it("de las series solo queda lo que tiene sentido: el pulso", () => {
    const s = reducirSeries({ bucket_s: 1, sampled_at_s: [0, 1, 2], heartrate: [100, 110, 120], velocity_smooth: [0.3, 0.3, 0.3], altitude: [380, 380, 381], lat: [42, 42, 42], lng: [-2, -2, -2] });
    expect(seriesSinDesplazarse(s)).toEqual({ ...s, velocidad: null, altitud: null, lat: null, lng: null });
    expect(seriesSinDesplazarse(reducirSeries({ bucket_s: 1, sampled_at_s: [0, 1], velocity_smooth: [0.3, 0.3] }))).toBeNull();
    expect(seriesSinDesplazarse(null)).toBeNull();
  });
  it("qué deportes: la fuerza nunca; uno sin clasificar, si trae recorrido, sí", () => {
    for (const t of ["WeightTraining", "Crossfit", "Yoga", "Workout", "Padel"]) expect(seDesplaza(t)).toBe(false);
    for (const t of ["Run", "VirtualRide", "Swim", "Walk", "Hike", "Rowing", "NordicSki", null]) expect(seDesplaza(t)).toBe(true);
    expect(seDesplaza("Workout", true)).toBe(true);
    expect(seDesplaza("WeightTraining", true)).toBe(false);
  });
});

describe("textoDeRepeticion", () => {
  it("el ritmo en minutos por kilómetro; vatios y pulso con su unidad", () => {
    expect(textoDeRepeticion({ base: "pace" }, 282)).toBe("4:42\u00a0/km");
    expect(textoDeRepeticion({ base: "pace", nadando: true }, 95)).toBe("1:35\u00a0/100\u00a0m");
    expect(textoDeRepeticion({ base: "power" }, 217)).toBe("217\u00a0W");
    expect(textoDeRepeticion({ base: "hr" }, 162)).toBe("162\u00a0ppm");
  });
});

describe("vueltaDeLaFicha", () => {
  const base = { desde: undefined, referer: null, host: "nexo.test", dia: "2026-12-22" };

  it("`desde=calendario` vuelve al día exacto del que se vino, o al de la actividad si no se sabe", () => {
    const desde = "calendario";
    expect(vueltaDeLaFicha({ ...base, desde, referer: "https://nexo.test/calendario/dia/2026-12-22?sesion=a-1" })).toEqual({
      href: "/calendario/dia/2026-12-22?sesion=a-1",
      etiqueta: "Calendario",
    });
    for (const referer of [null, "https://nexo.test/actividades/i123?desde=calendario", "https://otra.test/calendario/dia/2026-01-01"]) {
      expect(vueltaDeLaFicha({ ...base, desde, referer })).toEqual({ href: "/calendario/dia/2026-12-22", etiqueta: "Calendario" });
    }
  });

  it("los demás orígenes conocidos, por el mapa único", () => {
    expect(vueltaDeLaFicha({ ...base, desde: "avisos" })).toEqual({ href: "/avisos", etiqueta: "Avisos" });
    expect(vueltaDeLaFicha({ ...base, desde: "hoy", referer: "https://nexo.test/" })).toEqual({ href: "/", etiqueta: "Hoy" });
    expect(vueltaDeLaFicha({ ...base, desde: "chat", referer: "https://nexo.test/calendario" })).toEqual({ href: "/coach", etiqueta: "Chat" });
  });

  it("sin `desde`, o con uno inventado o repetido, la pantalla de la que se vino", () => {
    const referer = "https://nexo.test/analitica";
    for (const desde of [undefined, "//otra.web", ["calendario", "hoy"]]) {
      expect(vueltaDeLaFicha({ ...base, desde, referer })).toEqual({ href: "/analitica", etiqueta: "Analítica" });
    }
    expect(vueltaDeLaFicha(base)).toEqual({ href: "/actividades", etiqueta: "Actividades" });
  });
});

describe("fraseDelRpe", () => {
  it("la palabra de la hoja y el número", () => {
    expect(fraseDelRpe(6)).toBe("Duro, 6 de 10");
    expect(fraseDelRpe(10)).toBe("Máximo esfuerzo, 10 de 10");
  });
});

describe("motivoSinRecorrido", () => {
  const a = { origen: null, sin_hora: false, enInterior: false, disciplina: "ciclismo" as const };
  it("dice por qué no hay mapa, lo más concreto primero", () => {
    expect(motivoSinRecorrido({ ...a, origen: "NEXO_FIT" })).toContain("vuelve a subir el .FIT");
    expect(motivoSinRecorrido({ ...a, origen: "NEXO_FIT", enInterior: true })).toContain("rodillo");
    expect(motivoSinRecorrido({ ...a, origen: "NEXO_FIT", disciplina: "natacion" })).toContain("piscina");
    expect(motivoSinRecorrido({ ...a, enInterior: true })).toContain("rodillo");
    expect(motivoSinRecorrido({ ...a, disciplina: "natacion" })).toContain("piscina");
    expect(motivoSinRecorrido({ ...a, sin_hora: true })).toContain("TrainingPeaks");
    expect(motivoSinRecorrido(a)).toContain("no guardó");
  });
});

describe("fraseDeAplausos", () => {
  it("nombres y los que faltan", () => {
    expect(fraseDeAplausos(["Lucía", "Íñigo", "Marta"], 7)).toEqual({ quienes: "Lucía, Íñigo", resto: "y 5 más han aplaudido" });
    expect(fraseDeAplausos(["Lucía", "Íñigo"], 2)).toEqual({ quienes: "Lucía e Íñigo", resto: "han aplaudido" });
    expect(fraseDeAplausos(["Íñigo", "Marta"], 2)!.quienes).toBe("Íñigo y Marta");
    expect(fraseDeAplausos(["Lucía"], 1)).toEqual({ quienes: "Lucía", resto: "ha aplaudido" });
  });
  it("sin nombres, el número; sin aplausos, nada", () => {
    expect(fraseDeAplausos([], 3)!.resto).toBe("3 personas del grupo han aplaudido");
    expect(fraseDeAplausos([], 1)!.resto).toBe("1 persona del grupo ha aplaudido");
    expect(fraseDeAplausos(["Lucía"], 0)).toBeNull();
  });
});
