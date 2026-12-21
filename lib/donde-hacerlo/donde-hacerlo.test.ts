import { describe, expect, it } from "vitest";

import type { WorkoutStructure } from "@/lib/workouts/structure";
import type { ZoneRange } from "@/lib/zones";

import { repartoDelCalentamiento, repartoDeLaVuelta, textoDelCalentamiento, textoDeLaVuelta } from "./calentamiento";
import { escribirCasa, leerCasaGuardada, redondearCasa } from "./casa";
import { gpxDeDondeHacerlo } from "./gpx";
import { largoDe, recortarLinea } from "./linea";
import { comoHacerLaSerie, lineaDeLaSerie } from "./serie";
import { partesDeLaSesion, tieneSeries } from "./sesion";
import { proponerSitios, type SitioPosible } from "./sitios";

const zonas: ZoneRange[] = [
  { zoneCode: "Z1", label: "Z1", low: 420, high: 380 },
  { zoneCode: "Z2", label: "Z2", low: 380, high: 340 },
  { zoneCode: "Z4", label: "Z4", low: 250, high: 230 },
];

const sesion: WorkoutStructure = {
  version: 1,
  steps: [
    { type: "interval", duration_s: 900, target: { zone: "Z2" } },
    {
      type: "repeat",
      reps: 6,
      children: [
        { type: "interval", distance_m: 1000, target: { zone: "Z4" } },
        { type: "rest", duration_s: 90 },
      ],
    },
    { type: "interval", duration_s: 600, target: { zone: "Z1" } },
  ],
} as WorkoutStructure;

describe("partes de la sesión", () => {
  it("corta calentamiento, serie y vuelta a la calma", () => {
    const p = partesDeLaSesion(sesion, "carrera", zonas)!;
    // 15′ a 6:00/km (media de Z2) = 2.500 m.
    expect(p.calentamiento).toEqual({ segundos: 900, metros: 2500, zona: "Z2", estimado: false });
    expect(p.serie).toMatchObject({ etiqueta: "6×1 km en Z4", repeticiones: 6, largoM: 1000, pendiente: { min: -2, max: 2 } });
    expect(p.serie.recuperacion).toEqual({ segundos: 90, metros: null });
    // 10′ a 6:40/km = 1.500 m.
    expect(p.vueltaALaCalma?.metros).toBe(1500);
  });

  it("en bici, con la velocidad típica y marcado como estimado; la cuesta, por el modificador", () => {
    const bici = {
      version: 1,
      steps: [{ type: "repeat", reps: 4, children: [{ type: "interval", duration_s: 300, target: { zone: "Z4", modifier: "cuesta 5-7%" } }] }],
    } as WorkoutStructure;
    const p = partesDeLaSesion(bici, "bici", [])!;
    expect(p.calentamiento).toBeNull();
    expect(p.serie).toMatchObject({ repeticiones: 4, largoM: Math.round((300 * 14) / 3.6), pendiente: { min: 5, max: 7 }, estimado: true });
  });

  it("sin series no hay botón", () => {
    const rodaje = { version: 1, steps: [{ type: "interval", duration_s: 3600, target: { zone: "Z2" } }] } as WorkoutStructure;
    expect(partesDeLaSesion(rodaje, "carrera", zonas)).toBeNull();
    expect(tieneSeries({ discipline_code: "carrera", structure: rodaje })).toBe(false);
    expect(tieneSeries({ discipline_code: "carrera", structure: sesion })).toBe(true);
    expect(tieneSeries({ discipline_code: "carrera", structure: sesion, status: "completed" })).toBe(false);
    expect(tieneSeries({ discipline_code: "natacion", structure: sesion })).toBe(false);
  });
});

describe("reparto del calentamiento", () => {
  it("camino más largo: primero solo de ir, el calentamiento al final", () => {
    expect(repartoDelCalentamiento({ metros: 2500 }, 3900)).toEqual({ antesM: 1400, calentamientoM: 2500, faltaM: 0 });
  });
  it("camino más corto: lo que falta, al llegar", () => {
    const r = repartoDelCalentamiento({ metros: 2500 }, 1300);
    expect(r).toEqual({ antesM: 0, calentamientoM: 1300, faltaM: 1200 });
    expect(textoDelCalentamiento({ segundos: 900, metros: 2500, zona: "Z2", estimado: false }, r)).toBe(
      "15′ en Z2: 1,3 km hasta el sitio y, al llegar, 1,2 km más por allí",
    );
  });
  it("dentro de la holgura no se dice nada", () => {
    expect(repartoDelCalentamiento({ metros: 2500 }, 2700)).toEqual({ antesM: 0, calentamientoM: 2700, faltaM: 0 });
  });
  it("sin calentamiento en la sesión, el camino entero es suave", () => {
    expect(repartoDelCalentamiento(null, 2000)).toEqual({ antesM: 0, calentamientoM: 2000, faltaM: 0 });
  });
  it("la vuelta: la calma primero y el resto suave", () => {
    const r = repartoDeLaVuelta({ metros: 1500 }, 2800);
    expect(r).toEqual({ calmaM: 1500, despuesM: 1300, faltaM: 0 });
    expect(textoDeLaVuelta({ segundos: 600, metros: 1500, zona: "Z1", estimado: false }, r)).toBe(
      "10′ en Z1: los primeros 1,5 km; el resto, 1,3 km, suave hasta casa",
    );
  });
});

describe("vueltas de la serie", () => {
  const llano = { min: -2, max: 2 };
  it("llano y varias series: idas y vueltas; con pasadas pares acaba donde empezó", () => {
    const c = comoHacerLaSerie({ repeticiones: 6, largoM: 1000, pendiente: llano }, { largoM: 1400, cerrado: false });
    expect(c).toMatchObject({ modo: "idas-y-vueltas", pasadas: 6, pasadaM: 1000, recorridoM: 6000, acabaEn: "inicio" });
  });
  it("serie más larga que el sitio: varias pasadas por serie", () => {
    const c = comoHacerLaSerie({ repeticiones: 3, largoM: 2000, pendiente: llano }, { largoM: 1200, cerrado: false });
    expect(c).toMatchObject({ modo: "idas-y-vueltas", pasadas: 6, pasadaM: 1000 });
  });
  it("una sola: de punta a punta", () => {
    expect(comoHacerLaSerie({ repeticiones: 1, largoM: 3000, pendiente: llano }, { largoM: 5000, cerrado: false })).toMatchObject({ modo: "seguido", acabaEn: "otra-punta" });
  });
  it("en cuesta: subir y bajar, y se acaba arriba", () => {
    const c = comoHacerLaSerie({ repeticiones: 5, largoM: 400, pendiente: { min: 4, max: 8 } }, { largoM: 600, cerrado: false });
    expect(c).toMatchObject({ modo: "subir-y-bajar", pasadas: 9, pasadaM: 400, recorridoM: 3600, acabaEn: "otra-punta" });
  });
  it("en un circuito: vueltas, con un decimal", () => {
    const c = comoHacerLaSerie({ repeticiones: 6, largoM: 1000, pendiente: llano }, { largoM: 400, cerrado: true });
    expect(c).toMatchObject({ modo: "vueltas", vueltas: 15, pasadas: 15, acabaEn: "inicio" });
    const d = comoHacerLaSerie({ repeticiones: 4, largoM: 1000, pendiente: llano }, { largoM: 1500, cerrado: true });
    expect(d).toMatchObject({ vueltas: 2.7, pasadas: 3, acabaEn: "otra-punta" });
  });
  it("la línea de idas y vueltas va y viene; la del circuito se recorta al total", () => {
    const pasada = [
      { lat: 42.46, lon: -2.45, ele: 380 },
      { lat: 42.469, lon: -2.45, ele: 382 },
    ];
    const ida = largoDe(pasada);
    const ids = lineaDeLaSerie(pasada, { modo: "idas-y-vueltas", pasadas: 4, recorridoM: 4 * ida });
    expect(ids).toHaveLength(5);
    expect(largoDe(ids)).toBeCloseTo(4 * ida, 0);
    expect(ids.at(-1)).toEqual(pasada[0]);
    const anillo = [
      { lat: 42.46, lon: -2.45 },
      { lat: 42.461, lon: -2.45 },
      { lat: 42.461, lon: -2.449 },
      { lat: 42.46, lon: -2.45 },
    ];
    const vuelta = largoDe(anillo);
    const v = lineaDeLaSerie(anillo, { modo: "vueltas", pasadas: 3, recorridoM: vuelta * 2.5 });
    expect(largoDe(v)).toBeCloseTo(vuelta * 2.5, 0);
  });
  it("recortar interpola la altura en el corte", () => {
    const l = [
      { lat: 0, lon: 0, ele: 100 },
      { lat: 0.01, lon: 0, ele: 200 },
    ];
    const r = recortarLinea(l, 0, largoDe(l) / 2);
    expect(r).toHaveLength(2);
    expect(r[1].ele).toBeCloseTo(150, 5);
  });
});

describe("sitios", () => {
  const salida = { lat: 42.465, lon: -2.445 };
  const recta = (id: string, desdeLat: number, largoGrados: number, extra: Partial<SitioPosible> = {}): SitioPosible => ({
    id,
    fuente: "tramo",
    nombre: id,
    linea: [
      { lat: desdeLat, lon: -2.445 },
      { lat: desdeLat + largoGrados, lon: -2.445 },
    ],
    largoM: Math.round(largoGrados * 111_195),
    pendientePct: 0,
    desnivelPorKm: 5,
    ...extra,
  });
  const serie = { largoM: 1000, pendiente: { min: -2, max: 2 } };

  it("el mejor queda a la distancia del calentamiento; los que no sirven, fuera", () => {
    const cerca = recta("cerca", 42.468, 0.012); // ~0,3 km de camino
    const justo = recta("justo", 42.484, 0.012); // ~2,5 km de camino
    const tobogan = recta("tobogan", 42.482, 0.012, { desnivelPorKm: 40 });
    const lejos = recta("lejos", 42.6, 0.012);
    const r = proponerSitios([cerca, justo, tobogan, lejos], salida, serie, "carrera", 2500);
    expect(r.map((s) => s.id)).toEqual(["justo", "cerca"]);
  });

  it("en cuesta sale de abajo arriba, aunque se guardara bajando", () => {
    const bajando = recta("rampa", 42.47, 0.006, { pendientePct: -6, desnivelPorKm: 60 });
    const [s] = proponerSitios([bajando], salida, { largoM: 600, pendiente: { min: 4, max: 8 } }, "carrera", null);
    expect(s.inicio).toEqual(bajando.linea[1]);
  });

  it("a igualdad, el segmento del atleta va antes que el tramo del mapa", () => {
    const tramo = recta("tramo", 42.484, 0.012);
    const suyo = recta("suyo", 42.4845, 0.012, { fuente: "segmento", linea: [{ lat: 42.4845, lon: -2.444 }, { lat: 42.4965, lon: -2.444 }] });
    expect(proponerSitios([tramo, suyo], salida, serie, "carrera", 2500)[0].id).toBe("suyo");
  });
});

describe("la casa", () => {
  it("se redondea a 3 decimales (~100 m), como el hotel de «Preparar la carrera»", () => {
    expect(redondearCasa({ lat: 42.465_349, lon: -2.445_651 })).toEqual({ lat: 42.465, lon: -2.446 });
  });
  it("lo guardado en el dispositivo vuelve redondeado, y lo roto no vale", () => {
    expect(leerCasaGuardada(escribirCasa({ lat: 42.46549, lon: -2.4451 }))).toEqual({ lat: 42.465, lon: -2.445 });
    expect(leerCasaGuardada('{"lat":42.4654,"lon":-2.4456}')).toEqual({ lat: 42.465, lon: -2.446 });
    expect(leerCasaGuardada("no")).toBeNull();
    expect(leerCasaGuardada('{"lat":200,"lon":0}')).toBeNull();
    expect(leerCasaGuardada(null)).toBeNull();
  });
});

describe("GPX", () => {
  it("un track con todo seguido y los avisos de la serie", () => {
    const a = { lat: 42.465, lon: -2.445, ele: 380 };
    const b = { lat: 42.47, lon: -2.445, ele: 385.26 };
    const c = { lat: 42.475, lon: -2.445, ele: null };
    const gpx = gpxDeDondeHacerlo("6×1 km <Z4> & casa", { calentamiento: [a, b], serie: [b, c, b], vuelta: [b, a] });
    expect(gpx).toContain('<gpx version="1.1" creator="Nexo"');
    expect(gpx).toContain("<name>6×1 km &lt;Z4&gt; &amp; casa</name>");
    expect(gpx.match(/<trk>/g)).toHaveLength(1);
    expect(gpx.match(/<trkseg>/g)).toHaveLength(1);
    // a, b, c, b, a: las juntas no se repiten.
    expect(gpx.match(/<trkpt /g)).toHaveLength(5);
    expect(gpx).toContain('<wpt lat="42.470000" lon="-2.445000"><ele>385.3</ele><name>Empieza la serie</name>');
    expect(gpx).toContain("<name>Acaba la serie</name>");
    expect(gpx).toContain('<trkpt lat="42.475000" lon="-2.445000"></trkpt>');
  });
});
