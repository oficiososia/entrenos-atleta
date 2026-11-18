import { describe, expect, it } from "vitest";

import type { PuntoDeRuta } from "./gpx";
import { pasoPorLaRuta, velocidadCorriendo, velocidadEnBici, vientoRelativo } from "./paso-por-la-ruta";

/** Una recta hacia el norte de `km` km, un punto cada 100 m, con la altitud que diga `ele(m)`. */
function haciaElNorte(km: number, ele: (m: number) => number | null = () => 600): PuntoDeRuta[] {
  const grado = 111_195; // m por grado de latitud
  return Array.from({ length: km * 10 + 1 }, (_, i) => ({ lat: 40 + (i * 100) / grado, lon: -3.7, ele: ele(i * 100) }));
}

describe("velocidad según la pendiente", () => {
  it("en bici: más lento al subir, más rápido al bajar, con tope", () => {
    const v0 = 30 / 3.6;
    expect(velocidadEnBici(v0, 0)).toBeCloseTo(v0, 3);
    const al6 = velocidadEnBici(v0, 0.06) * 3.6;
    expect(al6).toBeGreaterThan(8);
    expect(al6).toBeLessThan(14);
    expect(velocidadEnBici(v0, -0.08) * 3.6).toBe(55);
  });

  it("a pie: Minetti al subir, como mucho un 15 % más rápido al bajar", () => {
    const v0 = 12 / 3.6;
    expect(velocidadCorriendo(v0, 0)).toBeCloseTo(v0, 6);
    expect(velocidadCorriendo(v0, 0.1)).toBeLessThan(v0 * 0.7);
    expect(velocidadCorriendo(v0, -0.1)).toBeCloseTo(v0 * 1.15, 6);
  });
});

describe("pasoPorLaRuta", () => {
  it("en llano, el tiempo es largo/velocidad y salen tramos de media hora", () => {
    const r = pasoPorLaRuta(haciaElNorte(30), "bici", 30)!;
    expect(r.largoM).toBeCloseTo(30_000, -2);
    expect(r.duracionS).toBeCloseTo(3600, -1);
    expect(r.tramos).toHaveLength(2);
    expect(r.tramos[0].desdeS).toBe(0);
    expect(r.tramos[1].hastaS).toBeCloseTo(r.duracionS, 6);
    expect(r.tramos[0].hastaM).toBeCloseTo(15_000, -2);
    // El rumbo: al norte. El medio del primer tramo, a 7,5 km.
    expect(r.tramos[0].rumbo).toBeCloseTo(0, 0);
    expect(r.tramos[0].medio.lat).toBeCloseTo(40 + 7500 / 111_195, 3);
  });

  it("la subida tarda más que el llano, y su desnivel se cuenta", () => {
    const llano = pasoPorLaRuta(haciaElNorte(10), "carrera", 12)!;
    const subida = pasoPorLaRuta(haciaElNorte(10, (m) => 600 + m * 0.05), "carrera", 12)!;
    expect(subida.conAltura).toBe(true);
    expect(subida.duracionS).toBeGreaterThan(llano.duracionS * 1.25);
    expect(subida.subidaM).toBeGreaterThan(450);
    expect(subida.bajadaM).toBe(0);
  });

  it("sin altitud en el GPX se calcula llana", () => {
    const r = pasoPorLaRuta(haciaElNorte(5, () => null), "carrera", 10)!;
    expect(r.conAltura).toBe(false);
    expect(r.subidaM).toBe(0);
    expect(r.duracionS).toBeCloseTo(1800, -1);
    expect(r.tramos).toHaveLength(1);
  });

  it("una ida y vuelta dentro del mismo tramo no tiene rumbo", () => {
    const ida = haciaElNorte(3);
    const r = pasoPorLaRuta([...ida, ...ida.slice().reverse()], "carrera", 12)!;
    expect(r.tramos).toHaveLength(1);
    expect(r.tramos[0].rumbo).toBeNull();
  });

  it("una ruta muy larga no pasa de 24 tramos", () => {
    const r = pasoPorLaRuta(haciaElNorte(400), "bici", 25)!;
    expect(r.tramos).toHaveLength(24);
  });

  it("sin ruta o sin velocidad, nada", () => {
    expect(pasoPorLaRuta(haciaElNorte(0), "bici", 30)).toBeNull();
    expect(pasoPorLaRuta(haciaElNorte(5), "bici", 0)).toBeNull();
  });
});

describe("el viento en el horario", () => {
  const v0 = 30 / 3.6;
  const ms = (kmh: number) => kmh / 3.6;

  it("en bici: de cara frena, a favor empuja y de costado también cuesta algo", () => {
    const cara = velocidadEnBici(v0, 0, undefined, { frontal: ms(20), lateral: 0 }) * 3.6;
    const favor = velocidadEnBici(v0, 0, undefined, { frontal: -ms(20), lateral: 0 }) * 3.6;
    const costado = velocidadEnBici(v0, 0, undefined, { frontal: 0, lateral: ms(20) }) * 3.6;
    expect(cara).toBeGreaterThan(19);
    expect(cara).toBeLessThan(24);
    expect(favor).toBeGreaterThan(36);
    expect(costado).toBeLessThan(30);
    expect(costado).toBeGreaterThan(26);
  });

  it("a pie: el 5 % con 20 km/h de cara y la mitad de eso a favor", () => {
    const v = 12 / 3.6;
    expect(velocidadCorriendo(v, 0, undefined, { frontal: ms(20), lateral: 0 })).toBeCloseTo(v / 1.05, 6);
    expect(velocidadCorriendo(v, 0, undefined, { frontal: -ms(20), lateral: 0 })).toBeCloseTo(v / 0.975, 6);
    expect(velocidadCorriendo(v, 0, undefined, { frontal: ms(10), lateral: 0 })).toBeCloseTo(v / 1.0125, 6);
  });

  it("vientoRelativo: del norte y hacia el norte es de cara; hacia el sur, a favor", () => {
    expect(vientoRelativo(0, { kmh: 36, dirGrados: 0 }).frontal).toBeCloseTo(10, 6);
    expect(vientoRelativo(180, { kmh: 36, dirGrados: 0 }).frontal).toBeCloseTo(-10, 6);
    expect(vientoRelativo(90, { kmh: 36, dirGrados: 0 }).lateral).toBeCloseTo(10, 6);
  });

  it("pasoPorLaRuta: la misma ruta tarda más con viento de cara y menos a favor; sin dato, igual", () => {
    const ruta = haciaElNorte(30);
    const sin = pasoPorLaRuta(ruta, "bici", 30)!.duracionS;
    const cara = pasoPorLaRuta(ruta, "bici", 30, { viento: () => ({ kmh: 20, dirGrados: 0 }) })!.duracionS;
    const favor = pasoPorLaRuta(ruta, "bici", 30, { viento: () => ({ kmh: 20, dirGrados: 180 }) })!.duracionS;
    const nulo = pasoPorLaRuta(ruta, "bici", 30, { viento: () => null })!.duracionS;
    expect(cara).toBeGreaterThan(sin * 1.2);
    expect(favor).toBeLessThan(sin * 0.9);
    expect(nulo).toBeCloseTo(sin, 6);
  });

  it("el viento se pide en el sitio y al segundo por el que vas", () => {
    const pedidos: number[] = [];
    pasoPorLaRuta(haciaElNorte(5), "carrera", 10, {
      viento: (_lat, _lon, s) => {
        pedidos.push(s);
        return null;
      },
    });
    expect(pedidos[0]).toBe(0);
    expect(pedidos.at(-1)).toBeGreaterThan(1700);
    expect(pedidos.every((s, i) => i === 0 || s > pedidos[i - 1])).toBe(true);
  });
});
