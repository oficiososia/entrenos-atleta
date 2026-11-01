import { describe, expect, it } from "vitest";

import { motivoDelError } from "@/lib/grupo-social/contrato";
import {
  comparteAlgo,
  deporteDe,
  diaYFranja,
  esFuncionSinDesplegar,
  esSemanaNoPermitida,
  filaDeFeed,
  filaDeMeta,
  filasDeFeed,
  haceCuanto,
  hayQuePedirConsentimiento,
  lecturaDeError,
  metaDeEntreno,
  nombreDelItem,
  tituloDeItemInsignia,
  vistaDeMeta,
} from "@/lib/grupo-social/pantalla";
import { PARAMETROS_GRUPO_SOCIAL } from "@/lib/grupo-social/parametros";

const VIGENTE = PARAMETROS_GRUPO_SOCIAL.versionConsentimiento;

describe("errores de las RPC → lo que se pinta", () => {
  it("sin_consentimiento es reciprocidad, menor es menor, el resto es FALLO (nunca «no hay datos»)", () => {
    expect(lecturaDeError({ message: "grupo_social: sin_consentimiento", code: "42501" })).toEqual({ estado: "reciprocidad" });
    expect(lecturaDeError({ message: "grupo_social: menor", code: "42501" })).toEqual({ estado: "menor" });
    expect(lecturaDeError({ message: "grupo_social: sin_grupo" })).toEqual({ estado: "fallo", mensaje: "grupo_social: sin_grupo" });
    expect(lecturaDeError({ message: "fetch failed" })).toEqual({ estado: "fallo", mensaje: "fetch failed" });
  });

  it("el motivo sale del mensaje de PostgREST (contrato)", () => {
    expect(motivoDelError({ message: "grupo_social: propio" })).toBe("propio");
    expect(motivoDelError({ message: "grupo_social: inventado" })).toBeNull();
    expect(motivoDelError(null)).toBeNull();
  });

  it("función sin desplegar = la migración aún no está (PGRST202 / 42883)", () => {
    expect(esFuncionSinDesplegar({ code: "PGRST202" })).toBe(true);
    expect(esFuncionSinDesplegar({ code: "42883" })).toBe(true);
    expect(esFuncionSinDesplegar({ code: "42501" })).toBe(false);
    expect(esFuncionSinDesplegar(null)).toBe(false);
  });
});

describe("¿abrir la hoja de consentimiento al entrar?", () => {
  it("nunca contestó → sí", () => {
    expect(hayQuePedirConsentimiento({ consentido_en: null, consentimiento_version: null })).toBe(true);
  });
  it("dijo que no (o revocó) con el texto vigente → NO se le vuelve a preguntar", () => {
    expect(hayQuePedirConsentimiento({ consentido_en: null, consentimiento_version: VIGENTE })).toBe(false);
  });
  it("consintió con el texto vigente → no", () => {
    expect(hayQuePedirConsentimiento({ consentido_en: "2026-11-01T10:00:00Z", consentimiento_version: VIGENTE })).toBe(false);
  });
  it("consintió con un texto anterior → sí, se le vuelve a pedir", () => {
    expect(hayQuePedirConsentimiento({ consentido_en: "2026-11-01T10:00:00Z", consentimiento_version: "2020-01-01" })).toBe(true);
  });
  it("comparteAlgo", () => {
    expect(comparteAlgo({ comparte_entrenos: false, comparte_insignias: false, en_rankings: false })).toBe(false);
    expect(comparteAlgo({ comparte_entrenos: false, comparte_insignias: false, en_rankings: true })).toBe(true);
  });
});

describe("tarjeta del feed", () => {
  it("deporte con su color de disciplina; gimnasio es Fuerza sin color", () => {
    expect(deporteDe("natacion")).toEqual({ etiqueta: "Natación", color: "var(--color-discipline-natacion)" });
    expect(deporteDe("gimnasio")).toEqual({ etiqueta: "Fuerza", color: null });
    expect(deporteDe("remo")).toEqual({ etiqueta: "Remo", color: null });
    expect(deporteDe(null)).toBeNull();
  });

  it("duración y distancia; la natación en metros", () => {
    expect(metaDeEntreno({ duracion_s: 3900, distancia_m: 10200, deporte: "carrera" })).toBe("1h 5min · 10,2 km");
    expect(metaDeEntreno({ duracion_s: 2700, distancia_m: 2500, deporte: "natacion" })).toBe("45 min · 2500 m");
    expect(metaDeEntreno({ duracion_s: null, distancia_m: null, deporte: null })).toBe("");
  });

  it("día relativo y franja, nunca la hora", () => {
    expect(diaYFranja("2026-11-01", "mañana", "2026-11-01")).toBe("Hoy por la mañana");
    expect(diaYFranja("2026-10-31", null, "2026-11-01")).toBe("Ayer");
    expect(diaYFranja("2026-10-27", "noche", "2026-11-01")).toBe("mar 27 oct por la noche");
  });

  it("título de una insignia del feed y nombre del ítem para el aviso", () => {
    expect(tituloDeItemInsignia({ insignia_clave: "racha_8", insignia_periodo: "2026-W45" })).toBe("8 semanas seguidas");
    expect(tituloDeItemInsignia({ insignia_clave: null, insignia_periodo: null })).toBe("Una insignia");
    expect(nombreDelItem("sesion", "Rodaje   suave")).toBe("tu Rodaje suave");
    expect(nombreDelItem("actividad", "")).toBe("tu entreno");
    expect(nombreDelItem("insignia", "Mes récord")).toBe("tu insignia «Mes récord»");
    expect(nombreDelItem("sesion", "x".repeat(200))).toHaveLength(3 + 60);
  });

  it("filaDeFeed valida la forma y descarta lo raro (y no deja pasar campos de más)", () => {
    const cruda = {
      item_tipo: "sesion",
      item_id: "a1",
      athlete_id: "u1",
      nombre: "Ana G.",
      es_mio: false,
      deporte: "carrera",
      titulo: "Rodaje",
      duracion_s: "3600",
      distancia_m: 10000,
      dia: "2026-11-01",
      franja: "tarde",
      insignia_clave: null,
      insignia_periodo: null,
      n_aplausos: 2,
      yo_aplaudi: true,
      n_comentarios: 0,
      cursor_feed: "k1",
      average_heartrate: 150,
    };
    const f = filaDeFeed(cruda);
    expect(f).not.toBeNull();
    expect(f!.duracion_s).toBe(3600);
    expect(f!.franja).toBe("tarde");
    expect(f).not.toHaveProperty("average_heartrate");
    expect(filaDeFeed({ ...cruda, item_tipo: "otro" })).toBeNull();
    expect(filaDeFeed({ ...cruda, franja: "08:15" })!.franja).toBeNull();
    expect(filasDeFeed([cruda, null, { item_tipo: "sesion" }])).toHaveLength(1);
    expect(filasDeFeed(null)).toEqual([]);
  });

  it("haceCuanto", () => {
    const ahora = new Date("2026-11-01T12:00:00Z");
    expect(haceCuanto("2026-11-01T11:59:40Z", ahora)).toBe("ahora");
    expect(haceCuanto("2026-11-01T11:55:00Z", ahora)).toBe("hace 5 min");
    expect(haceCuanto("2026-11-01T09:00:00Z", ahora)).toBe("hace 3 h");
    expect(haceCuanto("2026-10-27T09:00:00Z", ahora)).toBe("27 oct");
    expect(haceCuanto("no", ahora)).toBe("");
  });
});

describe("meta común", () => {
  const base = { semana: "2026-10-26", planificadas: 20, hechas: 16, pct: 80, meta_pct: 85, alcanzada: false, participantes: 5 };

  it("con cifras: barra con % y meta", () => {
    expect(vistaDeMeta(base)).toMatchObject({ tipo: "barra", pct: 80, meta: 85, alcanzada: false });
  });
  it("grupo pequeño (cifras a null): solo si se alcanzó", () => {
    const v = vistaDeMeta({ ...base, planificadas: null, hechas: null, pct: null, alcanzada: true, participantes: 2 });
    expect(v).toMatchObject({ tipo: "sin_cifras", alcanzada: true });
    expect(v.texto).not.toMatch(/\d+ %.*lleva/);
  });
  it("sin nadie con plan", () => {
    expect(vistaDeMeta({ ...base, pct: null, participantes: 0 }).tipo).toBe("sin_plan");
  });
  it("filaDeMeta lee la primera fila y rellena la meta por defecto", () => {
    expect(filaDeMeta([{ ...base, meta_pct: null }])!.meta_pct).toBe(85);
    expect(filaDeMeta([])).toBeNull();
  });
  it("participantes null (la base ya no lo dice): con cifras, barra; sin cifras, no afirma «nadie tiene plan»", () => {
    const leida = filaDeMeta([{ ...base, participantes: null }])!;
    expect(leida.participantes).toBeNull();
    expect(vistaDeMeta(leida)).toMatchObject({ tipo: "barra", pct: 80 });
    const sinCifras = filaDeMeta([{ ...base, planificadas: null, hechas: null, pct: null, participantes: null }])!;
    expect(vistaDeMeta(sinCifras).tipo).toBe("sin_cifras");
  });
});

describe("semana no permitida (22023)", () => {
  it("22023 sin motivo conocido es semana no permitida, y se pinta como fallo", () => {
    const e = { code: "22023", message: "grupo_social: semana_no_permitida" };
    expect(esSemanaNoPermitida(e)).toBe(true);
    expect(lecturaDeError(e).estado).toBe("fallo");
  });
  it("otros 22023 con motivo conocido (versión, texto) no lo son; 42501 tampoco", () => {
    expect(esSemanaNoPermitida({ code: "22023", message: "grupo_social: version_no_valida" })).toBe(false);
    expect(esSemanaNoPermitida({ code: "42501", message: "grupo_social: sin_consentimiento" })).toBe(false);
    expect(esSemanaNoPermitida(null)).toBe(false);
  });
});
