import { describe, expect, it } from "vitest";

import { codificarRuta } from "./forma-de-la-ruta";
import { kmDe, rutaDeFila, velocidadHabitual, VELOCIDAD_POR_DEFECTO_KMH, type FilaDeRuta } from "./mis-rutas";

const forma = codificarRuta([
  { lat: 40.6, lon: -3.71, ele: 720 },
  { lat: 40.66, lon: -3.77, ele: 880 },
]);

const fila: FilaDeRuta = {
  id: "00000000-0000-0000-0000-000000000001",
  nombre: "Tres Cantos · Colmenar",
  deporte: "bici",
  origen: "pueblos",
  largo_m: 9000,
  subida_m: 160,
  en_linea_recta: false,
  puntos: forma.polilinea,
  alturas: forma.alturas,
  pueblos: [
    { nombre: "Tres Cantos", lat: 40.6, lon: -3.71 },
    { nombre: "Colmenar Viejo", lat: 40.66, lon: -3.77 },
    { basura: true },
  ],
};

describe("rutaDeFila", () => {
  it("decodifica la forma y lee los pueblos (sin lo que no lo es)", () => {
    const r = rutaDeFila(fila)!;
    expect(r.puntos).toEqual([
      { lat: 40.6, lon: -3.71, ele: 720 },
      { lat: 40.66, lon: -3.77, ele: 880 },
    ]);
    expect(r.pueblos).toHaveLength(2);
    expect(r.largoM).toBe(9000);
  });

  it("una fila que no se entiende no es una ruta", () => {
    expect(rutaDeFila({ ...fila, deporte: "natacion" })).toBeNull();
    expect(rutaDeFila({ ...fila, puntos: null })).toBeNull();
    expect(rutaDeFila({ ...fila, puntos: "" })).toBeNull();
  });
});

describe("velocidadHabitual", () => {
  const rodaje = (km: number, minutos: number, tipo = "Ride", rodillo = false) => ({
    tipo,
    distanciaM: km * 1000,
    enMovimientoS: minutos * 60,
    rodillo,
  });

  it("la mediana de sus salidas de carretera, a medio km/h", () => {
    const v = velocidadHabitual([rodaje(60, 120), rodaje(90, 200), rodaje(50, 100), rodaje(80, 160)], "bici");
    // 30 · 27 · 30 · 30 → 30
    expect(v).toEqual({ kmh: 30, salidas: 4 });
  });

  it("no cuentan el rodillo, la MTB, las cortas ni las de otro deporte", () => {
    const v = velocidadHabitual(
      [rodaje(60, 90, "Ride", true), rodaje(40, 120, "MountainBikeRide"), rodaje(10, 20), rodaje(12, 60, "Run"), rodaje(45, 100)],
      "bici",
    );
    expect(v).toEqual({ kmh: 27, salidas: 1 });
  });

  it("sin salidas, la de por defecto", () => {
    expect(velocidadHabitual([], "carrera")).toEqual({ kmh: VELOCIDAD_POR_DEFECTO_KMH.carrera, salidas: 0 });
  });

  it("solo las diez más recientes", () => {
    const recientes = Array.from({ length: 10 }, () => rodaje(10, 50, "Run"));
    const viejas = Array.from({ length: 20 }, () => rodaje(10, 60, "Run"));
    expect(velocidadHabitual([...recientes, ...viejas], "carrera").kmh).toBe(12);
  });
});

describe("kmDe", () => {
  it("con un decimal por debajo de 10 km", () => {
    expect(kmDe(8_450)).toBe("8,5 km");
    expect(kmDe(84_500)).toBe("85 km");
  });
});
