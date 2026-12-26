import { describe, expect, it } from "vitest";

import type { FilaFeed } from "@/lib/grupo-social/contrato";
import type { FilaMetaMes } from "@/lib/grupo-social/metas-mes";
import {
  anillosDelMes,
  cifrasDeEntreno,
  fraseDeHoy,
  horasYMinutos,
  perfilDesdeFeed,
  personasDeHoy,
  pieDeSemana,
  reloj,
} from "@/lib/grupo-social/pulso";

const HOY = "2026-12-23"; // miércoles

function fila(p: Partial<FilaFeed>): FilaFeed {
  return {
    item_tipo: "actividad",
    item_id: Math.random().toString(36).slice(2),
    athlete_id: "a1",
    nombre: "Iñaki R.",
    es_mio: false,
    deporte: "ciclismo",
    titulo: "Salida larga",
    duracion_s: 3600,
    distancia_m: 30000,
    dia: HOY,
    franja: null,
    insignia_clave: null,
    insignia_periodo: null,
    n_aplausos: 0,
    yo_aplaudi: false,
    n_comentarios: 0,
    cursor_feed: "c",
    ...p,
  };
}

function meta(p: Partial<FilaMetaMes>): FilaMetaMes {
  return {
    mes: "2026-12",
    clave: "carrera",
    unidad: "km",
    modo: "auto",
    hecho: 50,
    objetivo: 100,
    record: null,
    alcanzada: false,
    record_batido: false,
    mi_parte: null,
    participantes: 8,
    ...p,
  };
}

describe("la fila «Hoy»", () => {
  it("saca a cada uno una vez, por orden de lo más reciente, y no cuenta insignias ni otros días", () => {
    const feed = [
      fila({ athlete_id: "a1", deporte: "carrera" }),
      fila({ athlete_id: "a2", nombre: "Marta S.", deporte: "natacion" }),
      fila({ athlete_id: "a1", deporte: "ciclismo" }),
      fila({ athlete_id: "a3", item_tipo: "insignia" }),
      fila({ athlete_id: "a4", dia: "2026-12-22" }),
    ];
    const p = personasDeHoy(feed, HOY);
    expect(p.map((x) => x.athleteId)).toEqual(["a1", "a2"]);
    expect(p[0]).toMatchObject({ deporte: "carrera", entrenos: 2 });
  });

  it("dice cuántos sin inventar el total del grupo", () => {
    expect(fraseDeHoy([])).toBe("Nadie ha entrenado aún");
    expect(fraseDeHoy(personasDeHoy([fila({})], HOY))).toBe("Iñaki ha entrenado hoy");
    expect(fraseDeHoy(personasDeHoy([fila({ es_mio: true })], HOY))).toBe("Has entrenado hoy");
    expect(fraseDeHoy(personasDeHoy([fila({}), fila({ athlete_id: "b" })], HOY))).toBe("2 han entrenado hoy");
  });
});

describe("las cifras de una tarjeta", () => {
  it("bici: distancia y tiempo, como el feed de siempre (sin velocidad)", () => {
    expect(cifrasDeEntreno({ deporte: "ciclismo", distancia_m: 96400, duracion_s: 12612 })).toEqual([
      { etiqueta: "Distancia", valor: "96,4", unidad: "km" },
      { etiqueta: "Tiempo", valor: "3:30:12", unidad: null },
    ]);
  });

  it("carrera y natación: sin ritmo; la natación en metros", () => {
    expect(cifrasDeEntreno({ deporte: "carrera", distancia_m: 10000, duracion_s: 2950 })).toHaveLength(2);
    const nado = cifrasDeEntreno({ deporte: "natacion", distancia_m: 2400, duracion_s: 2520 });
    expect(nado).toEqual([
      { etiqueta: "Distancia", valor: "2.400", unidad: "m" },
      { etiqueta: "Tiempo", valor: "42:00", unidad: null },
    ]);
  });

  it("sin distancia, solo el tiempo; sin nada, nada", () => {
    expect(cifrasDeEntreno({ deporte: "gimnasio", distancia_m: null, duracion_s: 2700 })).toEqual([
      { etiqueta: "Tiempo", valor: "45:00", unidad: null },
    ]);
    expect(cifrasDeEntreno({ deporte: "carrera", distancia_m: 0, duracion_s: null })).toEqual([]);
  });

  it("el reloj y las horas", () => {
    expect(reloj(59)).toBe("0:59");
    expect(reloj(3600)).toBe("1:00:00");
    expect(horasYMinutos(35280)).toBe("9:48 h");
    expect(horasYMinutos(2700)).toBe("45 min");
    expect(horasYMinutos(7200)).toBe("2:00 h");
  });
});

describe("los anillos del mes", () => {
  it("pinta nado, bici y carrera de fuera a dentro y no los demás", () => {
    const a = anillosDelMes(
      [
        meta({ clave: "total", unidad: "h" }),
        meta({ clave: "natacion", hecho: 58, objetivo: 70 }),
        meta({ clave: "ciclismo", unidad: "h", hecho: 240, objetivo: 230, alcanzada: true }),
        meta({ clave: "carrera", hecho: 610, objetivo: 700 }),
        meta({ clave: "fuerza", unidad: "sesiones" }),
      ],
      HOY,
    )!;
    expect(a.anillos.map((x) => x.clave)).toEqual(["ciclismo", "carrera", "natacion"]);
    expect(a.anillos[0]).toMatchObject({ tipo: "cifras", hecho: "240", pie: "h / 230 h", fraccion: 1, alcanzada: true });
    expect(a.anillos[2]!.fraccion).toBeCloseTo(58 / 70);
    expect(a.titular).toBe("Bici, ya conseguida");
    expect(a).toMatchObject({ mes: "diciembre", dia: 23, dias: 31 });
  });

  it("sin objetivo ni referencia no inventa nada: el anillo queda vacío y se ve el volumen", () => {
    const a = anillosDelMes([meta({ clave: "carrera", hecho: 312.4, objetivo: null, modo: "sin_meta" })], HOY)!;
    expect(a.anillos[0]).toMatchObject({ tipo: "sin_objetivo", hecho: "312", pie: "km este mes", fraccion: 0 });
    expect(a.referencia).toBeNull();
  });

  it("sin objetivo, el anillo se mide con el mejor de los 3 meses anteriores, y lo dice", () => {
    const historial = [
      meta({ mes: "2026-08", hecho: 900, objetivo: null }), // fuera de los 3 meses
      meta({ mes: "2026-09", hecho: 380, objetivo: null }),
      meta({ mes: "2026-10", hecho: 410.2, objetivo: null }),
      meta({ mes: "2026-11", hecho: 350, objetivo: null }),
      meta({ mes: "2026-11", clave: "natacion", hecho: 999, objetivo: null }), // otro deporte
      meta({ mes: "2026-12", hecho: 999, objetivo: null }), // el mes en curso no cuenta
    ];
    const a = anillosDelMes([meta({ clave: "carrera", hecho: 312.4, objetivo: null, modo: "sin_meta" })], HOY, historial)!;
    expect(a.anillos[0]).toMatchObject({ tipo: "referencia", hecho: "312", pie: "km", nota: "mejor mes 410 km", vara: "meses", alcanzada: false });
    expect(a.anillos[0]!.fraccion).toBeCloseTo(312.4 / 410.2);
    expect(a.anillos[0]!.texto).toBe("Carrera: 312 km este mes, sin meta; su mejor mes de los 3 anteriores fue 410 km");
    expect(a.referencia).toBe("Sin meta, el anillo se mide con el mejor de los 3 meses anteriores.");
  });

  it("sin historial, la referencia es el récord del grupo; pasarla llena el anillo", () => {
    const a = anillosDelMes([meta({ clave: "carrera", hecho: 600, objetivo: null, record: 560 })], HOY)!;
    expect(a.anillos[0]).toMatchObject({ tipo: "referencia", pie: "km", nota: "récord 560 km", fraccion: 1 });
    expect(a.titular).toBe("Carrera, por encima de su récord");
    expect(a.referencia).toBe("Sin meta, el anillo se mide con el récord del grupo.");
  });

  it("en un grupo pequeño (cifras a NULL) no hay anillos ni «En marcha»: una línea", () => {
    const vacio = anillosDelMes(
      [meta({ clave: "ciclismo", unidad: "h", hecho: null, objetivo: null }), meta({ hecho: null, objetivo: null }), meta({ clave: "natacion", hecho: null, objetivo: null })],
      HOY,
    )!;
    expect(vacio).toMatchObject({ forma: "fila", anillos: [], titular: "Las cifras de diciembre se verán cuando más compañeros compartan sus entrenos." });
    expect(JSON.stringify(vacio)).not.toContain("En marcha");
    // Si alguna se alcanzó, la línea lo dice.
    const una = anillosDelMes(
      [meta({ clave: "natacion", hecho: null, objetivo: null, alcanzada: true }), meta({ hecho: null, objetivo: null })],
      HOY,
    )!;
    expect(una).toMatchObject({ forma: "fila", titular: "Natación, ya conseguida" });
  });

  it("sin nada sumado todavía: una línea según el día", () => {
    const ceros = [meta({ clave: "ciclismo", unidad: "h", hecho: 0 }), meta({ hecho: 0 }), meta({ clave: "natacion", hecho: 0 })];
    expect(anillosDelMes(ceros, "2026-12-02")).toMatchObject({ forma: "fila", titular: "Diciembre acaba de empezar para el grupo." });
    expect(anillosDelMes(ceros, HOY)).toMatchObject({ forma: "fila", titular: "El grupo aún no ha sumado nada en diciembre." });
  });

  it("un deporte sin cifra no sale; los demás sí", () => {
    const a = anillosDelMes([meta({ clave: "natacion", hecho: null, objetivo: null }), meta({ hecho: 90 })], HOY)!;
    expect(a.forma).toBe("anillos");
    expect(a.anillos.map((x) => x.clave)).toEqual(["carrera"]);
  });

  it("con totales y sin meta ni mejor mes: las cifras solas, sin anillos", () => {
    const a = anillosDelMes(
      [
        meta({ clave: "ciclismo", unidad: "h", hecho: 96, objetivo: null, modo: "sin_meta" }),
        meta({ hecho: 610, objetivo: null, modo: "sin_meta" }),
        meta({ clave: "natacion", hecho: 58, objetivo: null, modo: "sin_meta" }),
      ],
      HOY,
    )!;
    expect(a.forma).toBe("cifras");
    expect(a.anillos.map((x) => [x.hecho, x.pie])).toEqual([
      ["96", "h este mes"],
      ["610", "km este mes"],
      ["58", "km este mes"],
    ]);
  });

  it("con totales y sin meta pero con mejor mes: anillos medidos con él", () => {
    const historial = [
      meta({ clave: "ciclismo", unidad: "h", mes: "2026-11", hecho: 120 }),
      meta({ mes: "2026-10", hecho: 700 }),
      meta({ clave: "natacion", mes: "2026-11", hecho: 70 }),
    ];
    const a = anillosDelMes(
      [
        meta({ clave: "ciclismo", unidad: "h", hecho: 96, objetivo: null, modo: "sin_meta" }),
        meta({ hecho: 610, objetivo: null, modo: "sin_meta" }),
        meta({ clave: "natacion", hecho: 58, objetivo: null, modo: "sin_meta" }),
      ],
      HOY,
      historial,
    )!;
    expect(a.forma).toBe("anillos");
    expect(a.anillos.map((x) => x.nota)).toEqual(["mejor mes 120 h", "mejor mes 700 km", "mejor mes 70 km"]);
  });

  it("el titular habla en positivo del ritmo, y si no, del día", () => {
    // Día 23 de 31: el ritmo lineal de 100 es ~74.
    expect(anillosDelMes([meta({ hecho: 90 })], HOY)!.titular).toBe("Carrera, por delante del mes");
    // Varias: la primera en mayúscula y las demás en minúscula, a media frase.
    expect(
      anillosDelMes([meta({ hecho: 90 }), meta({ clave: "natacion", hecho: 90 })], HOY)!.titular,
    ).toBe("Carrera y natación, por delante del mes");
    expect(anillosDelMes([meta({ hecho: 74 })], HOY)!.titular).toBe("Al ritmo en carrera");
    expect(anillosDelMes([meta({ hecho: 20 })], HOY)!.titular).toBe("Así va el mes");
  });

  it("sin ninguno de los tres, no hay tarjeta de anillos", () => {
    expect(anillosDelMes([meta({ clave: "total", unidad: "h" })], HOY)).toBeNull();
  });
});

describe("el pie de la semana", () => {
  it("con cifras, sin cifras y sin plan", () => {
    const base = { semana: "2026-12-21", planificadas: 64, hechas: 41, meta_pct: 80, alcanzada: false, participantes: 10 };
    expect(pieDeSemana({ ...base, pct: 64 })).toMatchObject({ valor: "64 %", detalle: "meta 80 %" });
    expect(pieDeSemana({ ...base, pct: null, participantes: null })).toMatchObject({ valor: null, detalle: "Meta 80 %" });
    expect(pieDeSemana({ ...base, pct: null, participantes: 0 })).toMatchObject({ detalle: "Aún nadie tiene plan" });
    expect(pieDeSemana(null)).toBeNull();
  });
});

describe("el perfil desde el feed", () => {
  const feed = [
    fila({ athlete_id: "a1", dia: "2026-12-23", deporte: "ciclismo", duracion_s: 3600 }),
    fila({ athlete_id: "a2", dia: "2026-12-23" }),
    fila({ athlete_id: "a1", dia: "2026-12-21", deporte: "carrera", duracion_s: 1800 }),
    fila({ athlete_id: "a1", dia: "2026-12-21", item_tipo: "insignia", duracion_s: null }),
    fila({ athlete_id: "a1", dia: "2026-12-19", deporte: "ciclismo", duracion_s: 7200 }),
  ];

  it("cuenta su semana desde el lunes y su deporte más repetido", () => {
    const p = perfilDesdeFeed(feed, "a1", HOY, true)!;
    expect(p.deporte).toBe("ciclismo");
    expect(p.semana).toMatchObject({ entrenos: 2, segundos: 5400, completa: true });
    expect(p.semana.dias.map((d) => d.segundos)).toEqual([1800, 0, 3600, 0, 0, 0, 0]);
    expect(p.semana.dias[0]!.deporte).toBe("carrera");
    expect(p.ultimos).toHaveLength(3);
    expect(p.insignias).toHaveLength(1);
  });

  it("si lo cargado no llega al lunes y hay más páginas, la semana no está entera", () => {
    const corto = feed.slice(0, 2);
    expect(perfilDesdeFeed(corto, "a1", HOY, true)!.semana.completa).toBe(false);
    expect(perfilDesdeFeed(corto, "a1", HOY, false)!.semana.completa).toBe(true);
  });

  it("de quien no está en el feed, nada", () => {
    expect(perfilDesdeFeed(feed, "zz", HOY, false)).toBeNull();
  });
});
