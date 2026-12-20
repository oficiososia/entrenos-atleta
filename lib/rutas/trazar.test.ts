import { describe, expect, it } from "vitest";

import { leerGpx } from "./gpx";
import {
  ficheroGpx,
  gpxDelRecorrido,
  largoEnRectaDe,
  perfilDelTrazado,
  problemaDelTrazado,
  puntosDePasoDeUnaLinea,
  TRAZADO,
  urlDelTrazado,
} from "./trazar";

const LOGRONO = { lat: 42.4627, lon: -2.445 };
const ALBERITE = { lat: 42.405, lon: -2.437 };
const CLAVIJO = { lat: 42.349, lon: -2.426 };

describe("urlDelTrazado", () => {
  it("todos los puntos en UNA petición, con el perfil de su deporte, y nada más que coordenadas", () => {
    const url = urlDelTrazado([LOGRONO, ALBERITE, CLAVIJO], "bici");
    expect(url).toContain("lonlats=-2.445000,42.462700|-2.437000,42.405000|-2.426000,42.349000");
    expect(url).toContain("profile=fastbike-lowtraffic");
    expect(urlDelTrazado([LOGRONO, ALBERITE], "carrera")).toContain("profile=hiking-beta");
    expect(new URL(url).searchParams.size).toBe(4);
  });
});

describe("problemaDelTrazado", () => {
  it("pide dos puntos, pone tope de puntos y de largo", () => {
    expect(problemaDelTrazado([LOGRONO], "bici")).toMatch(/dos puntos/);
    expect(problemaDelTrazado([LOGRONO, CLAVIJO], "bici")).toBeNull();
    expect(problemaDelTrazado(Array.from({ length: TRAZADO.maxPuntos + 1 }, () => LOGRONO), "bici")).toMatch(/Como mucho/);
    const lejos = { lat: 40.4, lon: -3.7 }; // Madrid: ~250 km en recta
    expect(problemaDelTrazado([LOGRONO, lejos], "carrera")).toMatch(/Demasiado largo/);
  });
});

describe("puntosDePasoDeUnaLinea", () => {
  const linea = Array.from({ length: 101 }, (_, i) => ({ lat: 42.4 + i * 0.0009, lon: -2.44 })); // ~10 km hacia el norte
  it("principio, final y uno cada km por medio, con tope", () => {
    const p = puntosDePasoDeUnaLinea(linea);
    expect(p[0]).toEqual(linea[0]);
    expect(p.at(-1)).toEqual(linea[100]);
    expect(p.length).toBe(2 + TRAZADO.seguirMaxIntermedios);
    for (let i = 1; i < p.length; i++) expect(p[i].lat).toBeGreaterThan(p[i - 1].lat);
  });
  it("una línea corta: solo sus dos puntas", () => {
    expect(puntosDePasoDeUnaLinea(linea.slice(0, 5))).toHaveLength(2);
  });
  it("largoEnRecta suma los tramos", () => {
    expect(largoEnRectaDe(linea) / 1000).toBeCloseTo(10, 0);
  });
});

describe("perfilDelTrazado", () => {
  it("distancia acumulada y alturas solo si las tienen todos", () => {
    const con = perfilDelTrazado([
      { ...LOGRONO, ele: 380 },
      { ...ALBERITE, ele: 450 },
    ]);
    expect(con.distancias[0]).toBe(0);
    expect(con.distancias[1]).toBeGreaterThan(6000);
    expect(con.alturas).toEqual([380, 450]);
    expect(perfilDelTrazado([{ ...LOGRONO, ele: 380 }, { ...ALBERITE, ele: null }]).alturas).toBeNull();
  });
});

describe("gpxDelRecorrido", () => {
  it("se vuelve a leer igual (nombre, puntos y altitud) y escapa el nombre", () => {
    const puntos = [
      { ...LOGRONO, ele: 384.4 },
      { ...ALBERITE, ele: 452 },
      { ...CLAVIJO, ele: 870 },
    ];
    const gpx = gpxDelRecorrido("Vuelta <Clavijo> & más", puntos);
    expect(gpx).toContain("&lt;Clavijo&gt; &amp; más");
    const leido = leerGpx(gpx);
    expect(leido.ok).toBe(true);
    if (!leido.ok) return;
    expect(leido.ruta.nombre).toBe("Vuelta <Clavijo> & más");
    expect(leido.ruta.puntos).toHaveLength(3);
    expect(leido.ruta.puntos[2].ele).toBe(870);
    expect(leido.ruta.puntos[0].lat).toBeCloseTo(LOGRONO.lat, 5);
  });
  it("sin altitud, sin <ele>", () => {
    expect(gpxDelRecorrido("x", [{ ...LOGRONO, ele: null }, { ...ALBERITE, ele: null }])).not.toContain("<ele>");
  });
});

describe("ficheroGpx", () => {
  it("sin tildes ni signos", () => {
    expect(ficheroGpx("Vuelta por Clavijo · 42 km")).toBe("vuelta-por-clavijo-42-km.gpx");
    expect(ficheroGpx("¿?")).toBe("recorrido.gpx");
  });
});
