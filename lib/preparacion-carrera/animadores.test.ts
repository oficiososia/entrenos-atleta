import { describe, expect, it } from "vitest";

import { caducariaDeLaFecha, etiquetaDelPunto, fmtCaduca, paginaDelAnimador, pasoParaAnimar, resultadoDeCrear } from "./animadores";
import { animadorDeMuestra } from "./animadores-de-muestra";

const CRUDO = {
  carrera: {
    clave: "maraton-valencia",
    edicion: 2026,
    nombre: "Maratón Valencia",
    fecha: "2026-12-06",
    ciudad: "Valencia",
    distancia_oficial: "Maratón",
    web_oficial: "https://www.valenciaciudaddelrunning.com",
    hora_salida: "08:15",
    recorrido: { bici: { distancia_m: null }, carrera: { distancia_m: 42195 } },
  },
  logistica: {
    salida: { lugar: "Plaça de la Marató", lat: 39.45, lon: -0.35 },
    meta: { lugar: "Ciutat de les Arts", lat: null, lon: null },
    encuentro: { puntos: [{ nombre: "A", lugar: "Jardines del Aqua", lat: 39.456, lon: -0.345 }, { nombre: "B", lugar: "Sin situar", lat: null, lon: null }] },
    llegada: [
      { tema: "transporte", texto: "Metro L10", url: "https://x.es/guia" },
      { tema: "transporte", texto: "Sin fuente", url: "http://x.es" },
      { tema: "aparcamiento", texto: "No para quien anima", url: "https://x.es" },
    ],
    tras_la_meta: [{ tema: "encuentro", texto: "Quedad en A", url: "https://x.es" }],
  },
  triatlon: false,
  salida: { hora: "09:25", oficial: "08:15", oleada: { n: 8, hora: "09:25" } },
  pasos: [
    { km: 10, tipo: "km", tiempo_s: { rapido: 3340, lento: 3480 }, hora: { desde: "10:20", hasta: "10:23" } },
    { km: 5, tipo: "km", tiempo_s: { rapido: 1670, lento: 1740 }, hora: { desde: "09:53", hasta: "09:54" } },
    { km: 21.1, tipo: "media", tiempo_s: { rapido: 7050, lento: 7350 }, hora: { desde: "11:22", hasta: "11:28" } },
    { km: 42.2, tipo: "meta", tiempo_s: { rapido: 14100, lento: 14700 }, hora: { desde: "13:20", hasta: "13:30" } },
    { km: "x", tipo: "km" },
  ],
  fecha_carrera: "2026-12-06",
  caduca_at: "2026-12-08T23:00:00+00:00",
};

describe("paginaDelAnimador", () => {
  it("arma la página de lo que devuelve la base, ordenada y sin lo mal formado", () => {
    const p = paginaDelAnimador(CRUDO)!;
    expect(p.carrera).toMatchObject({ clave: "maraton-valencia", nombre: "Maratón Valencia", fecha: "2026-12-06", web: "https://www.valenciaciudaddelrunning.com" });
    expect(p.salida).toEqual({ hora: "09:25", oleada: 8, oficial: "08:15", lugar: "Plaça de la Marató" });
    expect(p.pasos.map((x) => [x.km, x.hora])).toEqual([
      [5, "09:53–09:54"],
      [10, "10:20–10:23"],
      [21.1, "11:22–11:28"],
    ]);
    expect(p.meta).toEqual({ lugar: "Ciutat de les Arts", paso: { km: 42.2, tipo: "meta", hora: "13:20–13:30", desdeLaSalida: "3:55:00–4:05:00" } });
    expect(p.encuentro).toEqual([
      { letra: "A", lugar: "Jardines del Aqua", situado: true },
      { letra: "B", lugar: "Sin situar", situado: false },
    ]);
    // Solo los temas de quien anima y con fuente https.
    expect(p.hechos).toEqual([
      { texto: "Metro L10", url: "https://x.es/guia" },
      { texto: "Quedad en A", url: "https://x.es" },
    ]);
  });

  it("los mapas: solo lo situado, sin puestos ni sitios del entorno", () => {
    const m = paginaDelAnimador(CRUDO)!.mapa;
    expect(m.logistica.salida).toEqual({ lugar: "Plaça de la Marató", lat: 39.45, lon: -0.35 });
    expect(m.logistica.meta).toBeNull();
    expect(m.logistica.encuentro.puntos).toEqual([{ nombre: "A", lugar: "Jardines del Aqua", lat: 39.456, lon: -0.345 }]);
    expect(m.recorrido).toEqual({ bici: null, carrera: { distancia_m: 42195 } });
    expect(m.avituallamientos).toBeNull();
    expect(m.lugares).toBeNull();
  });

  it("aunque la base trajera de más, no pasa nada de salud ni del plan de comida", () => {
    const conDeMas = { ...CRUDO, peso_kg: 70, hidratos: { g_h: 60 }, salida: { ...CRUDO.salida, oleada: { n: 8, hora: "09:25", marca_desde: "3:56:00" } }, carrera: { ...CRUDO.carrera, atleta: { nombre: "Ana" } } };
    const texto = JSON.stringify(paginaDelAnimador(conDeMas));
    for (const x of ["peso", "hidratos", "marca_desde", "Ana", "atleta"]) expect(texto).not.toContain(x);
  });

  it("sin lo mínimo (clave, nombre o caducidad), null", () => {
    expect(paginaDelAnimador(null)).toBeNull();
    expect(paginaDelAnimador({ ...CRUDO, caduca_at: "mañana" })).toBeNull();
    expect(paginaDelAnimador({ ...CRUDO, carrera: { ...CRUDO.carrera, clave: "../x" } })).toBeNull();
    expect(paginaDelAnimador({ ...CRUDO, carrera: { ...CRUDO.carrera, nombre: "" } })).toBeNull();
  });

  it("sin hora de salida, el tiempo desde su salida; un triatlón sin ritmo, sin pasos", () => {
    const sinHora = paginaDelAnimador({ ...CRUDO, salida: { hora: null, oficial: null, oleada: null }, carrera: { ...CRUDO.carrera, hora_salida: null }, pasos: [{ km: 5, tipo: "km", tiempo_s: { rapido: 1670, lento: 1740 }, hora: null }] })!;
    expect(sinHora.salida.hora).toBeNull();
    expect(sinHora.pasos[0]).toEqual({ km: 5, tipo: "km", hora: null, desdeLaSalida: "27:50–29:00" });
    const tri = paginaDelAnimador(animadorDeMuestra("muestra-triatlon", { ANIMAR_DE_MUESTRA: "1" }))!;
    expect(tri.triatlon).toBe(true);
    expect(tri.pasos).toEqual([]);
    expect(tri.meta.paso).toBeNull();
  });
});

describe("pasoParaAnimar", () => {
  it("descarta lo que no tiene forma y no inventa horas", () => {
    expect(pasoParaAnimar({ km: -1, tipo: "km" })).toBeNull();
    expect(pasoParaAnimar({ km: 5, tipo: "vuelta" })).toBeNull();
    expect(pasoParaAnimar({ km: 5, tipo: "km", hora: { desde: "25:00", hasta: "09:00" } })).toEqual({ km: 5, tipo: "km", hora: null, desdeLaSalida: null });
  });
});

describe("resultadoDeCrear", () => {
  it("ok solo con una ficha de 64 hex y una caducidad", () => {
    expect(resultadoDeCrear({ resultado: "ok", ficha: "a".repeat(64), caduca_at: "2026-12-08T23:00:00+00:00" })).toEqual({ ok: true, ficha: "a".repeat(64), caduca: "2026-12-08T23:00:00.000Z" });
    expect(resultadoDeCrear({ resultado: "ok", ficha: "corta", caduca_at: "2026-12-08T23:00:00+00:00" })).toEqual({ ok: false, motivo: "error" });
    expect(resultadoDeCrear({ resultado: "pasada" })).toEqual({ ok: false, motivo: "pasada" });
    expect(resultadoDeCrear(null)).toEqual({ ok: false, motivo: "error" });
  });
});

describe("las fechas y los rótulos", () => {
  it("la caducidad se dice como el D+2 en España (la base la pone a las 00:00 del D+3)", () => {
    expect(fmtCaduca("2026-12-08T23:00:00.000Z")).toBe("martes, 8 de diciembre");
    expect(fmtCaduca(caducariaDeLaFecha("2026-12-06")!)).toBe("martes, 8 de diciembre");
    expect(caducariaDeLaFecha(null)).toBeNull();
  });

  it("los rótulos de los puntos", () => {
    expect(etiquetaDelPunto({ km: 5, tipo: "km" })).toBe("km 5");
    expect(etiquetaDelPunto({ km: 21.1, tipo: "media" })).toBe("Media · km 21,1");
    expect(etiquetaDelPunto({ km: 42.2, tipo: "meta" })).toBe("Meta · km 42,2");
  });
});

describe("la muestra", () => {
  it("solo con ANIMAR_DE_MUESTRA=1 y nunca en producción de Vercel", () => {
    expect(animadorDeMuestra("muestra", {})).toBeNull();
    expect(animadorDeMuestra("muestra", { ANIMAR_DE_MUESTRA: "1", VERCEL_ENV: "production" })).toBeNull();
    expect(animadorDeMuestra("a".repeat(64), { ANIMAR_DE_MUESTRA: "1" })).toBeNull();
    const p = paginaDelAnimador(animadorDeMuestra("muestra", { ANIMAR_DE_MUESTRA: "1" }))!;
    expect(p.salida).toMatchObject({ hora: "09:25", oleada: 8 });
    expect(p.pasos.length).toBe(9);
    expect(p.meta.paso?.hora).toMatch(/^13:\d\d–13:\d\d$/);
  });
});
