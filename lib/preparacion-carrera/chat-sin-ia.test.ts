import { describe, expect, it } from "vitest";

import { datosDeMuestra } from "./chat-de-muestra";
import { mandaAlEntrenador, NO_LO_TENGO, RESPUESTA_AUTOMATICA, SIN_IA_NO_LO_SE, type DatosDelChat } from "./chat-modelo";
import { respuestaSinIa, temaDeLaPregunta, TEMAS } from "./chat-sin-ia";
import { fmtRango, marcadoresDelPlan } from "./informe";
import type { ClaveDeSeccion, SeccionDelInforme } from "./modelo";
import { cifraSinFuente, numerosDe, textoAplanado } from "./motor/numeros";
import type { PlanDelInforme } from "./plan";

/**
 * El chat SIN IA (QA 29-nov): por reglas, gratis, con el texto del informe
 * entregado. Qué tema saca de cada pregunta, qué copia, que no se inventa
 * ninguna cifra y que lo que no sabe lo manda al entrenador.
 */

const D = datosDeMuestra();
const plan = D.cifras!.plan as PlanDelInforme;
const m = marcadoresDelPlan(plan, D.carrera);

const sec = (clave: ClaveDeSeccion, titulo: string, texto: string, visible = true): SeccionDelInforme => ({ clave, titulo, texto, fuentes: [], origen: "reglas", visible });

/** Como las de un informe entregado: textos con las cifras de sus marcadores (las del informe). */
const SECCIONES: SeccionDelInforme[] = [
  sec("avituallamientos", "Avituallamientos", "Agua en cada puesto; bebe según la sed."),
  sec("dia_d", "El día de la carrera", `Salida a las ${D.carrera.hora_salida}. Desayuna lo de siempre.`),
  sec("nutricion", "Hidratos, bebida y sodio", `Hidratos: ${m.hidratos}, en tomas pequeñas desde el principio.`),
  sec("gestion", "Ritmo y estrategia", `Ritmo: ${m.ritmo}. No salgas más rápido.`),
  sec("material", "Material y normativa", ""),
  sec("tiempo", "El tiempo y la luz", "Lo habitual en la sede ese mes; mira la previsión la semana de la carrera."),
  sec("logistica", "Logística", "Recoge el dorsal en la feria; la consigna está junto a la salida."),
  sec("recorrido", "El recorrido", "Llano y rápido, con un par de repechos."),
  sec("dias_previos", "Días previos", `Afinamiento: ${m.dias_afinamiento} antes.`),
];

const preguntar = (texto: string, secciones = SECCIONES, d: DatosDelChat = D) => respuestaSinIa(d, secciones, texto);

describe("temaDeLaPregunta — de qué habla, por palabras", () => {
  it.each([
    ["¿Dónde están los avituallamientos con gel?", "avituallamientos"],
    ["¿Dan isotónica en los puestos?", "avituallamientos"],
    ["¿A qué hora es la salida?", "salida"],
    ["¿A qué hora pongo el despertador?", "salida"],
    ["¿Cuántos hidratos por hora dice mi informe?", "comer_y_beber"],
    ["¿Qué desayuno y cuánto bebo?", "comer_y_beber"],
    ["¿A qué ritmo salgo?", "ritmo"],
    ["¿Cuál es mi tiempo final?", "ritmo"],
    ["¿Qué material tengo que llevar?", "material"],
    ["¿Qué me puede descalificar según el reglamento?", "material"],
    ["¿Qué tiempo va a hacer?", "tiempo"],
    ["¿Hará calor o lloverá?", "tiempo"],
    ["¿Cuándo y dónde recojo el dorsal?", "logistica"],
    ["¿Hay consigna?", "logistica"],
    ["¿Cuánto desnivel tiene el recorrido?", "recorrido"],
    ["¿Hay cuestas?", "recorrido"],
    ["¿Qué me toca cada día antes de la carrera?", "dias_previos"],
    ["¿Cuándo empiezo el afinamiento?", "dias_previos"],
  ] as const)("«%s» → %s", (pregunta, tema) => {
    expect(temaDeLaPregunta(pregunta)).toBe(tema);
  });

  it("sin tildes ni mayúsculas, igual", () => {
    expect(temaDeLaPregunta("DONDE RECOJO EL DORSAL")).toBe("logistica");
  });

  it("lo que no es de ningún tema: null", () => {
    expect(temaDeLaPregunta("¿Quién ganó el año pasado?")).toBeNull();
    expect(temaDeLaPregunta("hola")).toBeNull();
  });

  it("cada tema tiene sus palabras", () => {
    expect(TEMAS.length).toBeGreaterThanOrEqual(8);
  });
});

describe("respuestaSinIa — el texto del informe, dicho como automático", () => {
  it("copia el texto de la sección entre comillas, tras decir que es la respuesta automática", () => {
    const r = preguntar("¿Cuántos hidratos por hora dice mi informe?");
    expect(r.texto.startsWith(RESPUESTA_AUTOMATICA)).toBe(true);
    expect(r.texto).toContain(`Hidratos, bebida y sodio: «Hidratos: ${m.hidratos}, en tomas pequeñas desde el principio.»`);
    expect(r.rechazo).toBe("sin_ia");
    expect(r.uso).toBeNull();
  });

  it("con las tablas de los mismos datos: avituallamientos y el día D", () => {
    const av = preguntar("¿Dónde están los avituallamientos con gel?");
    expect(av.tablas[0]?.titulo).toBe("Avituallamientos");
    const salida = preguntar("¿A qué hora es la salida?");
    expect(salida.tablas.map((t) => t.titulo)).toContain("El día de la carrera");
    expect(salida.tablas.find((t) => t.titulo === "El día de la carrera")!.filas).toContainEqual([D.carrera.hora_salida, "Salida"]);
  });

  it("logística: la tabla de la recogida del dorsal y la cita de la web oficial", () => {
    const r = preguntar("¿Cuándo y dónde recojo el dorsal?");
    expect(r.tablas[0]?.titulo).toContain("Recogida del dorsal");
    expect(r.citas.some((c) => c.tipo === "ficha" && c.url?.startsWith("https://"))).toBe(true);
    // La tabla se guarda como herramienta: al volver a abrir la hoja, se ve igual.
    expect(r.herramientas.some((h) => h.tabla?.titulo === r.tablas[0]!.titulo)).toBe(true);
  });

  it("«Material y normativa» sin texto: su lista y lo que puede descalificar (no «no lo sé»)", () => {
    const r = preguntar("¿Qué material tengo que llevar?");
    expect(r.texto).toBe(RESPUESTA_AUTOMATICA);
    expect(r.tablas.map((t) => t.titulo)).toEqual(["Material", "Lo que puede descalificarte"]);
    expect(r.tablas[1]!.filas.at(-1)![0]).toBe("Todo lo demás: el reglamento completo");
  });

  it("NINGUNA cifra inventada: las del texto, del informe; las de las tablas, de sus datos", () => {
    const delInforme = numerosDe(SECCIONES.map((s) => `${s.titulo} ${s.texto}`).join(" "));
    const deLosDatos = numerosDe(textoAplanado(D));
    for (const p of [
      "¿Cuántos hidratos por hora dice mi informe?",
      "¿A qué ritmo salgo?",
      "¿A qué hora es la salida?",
      "¿Cuándo empiezo el afinamiento?",
      "¿Dónde están los avituallamientos con gel?",
      "¿Qué material tengo que llevar?",
      "¿Cuándo y dónde recojo el dorsal?",
    ]) {
      const r = preguntar(p);
      expect(cifraSinFuente(r.texto, delInforme), p).toBeNull();
      const tablas = r.tablas.map((t) => [t.titulo, ...t.columnas, ...t.filas.flat()].join(" ")).join(" ");
      expect(cifraSinFuente(tablas, new Set([...deLosDatos, ...delInforme])), p).toBeNull();
    }
  });

  it("lo que el entrenador ocultó no se cuenta: ni su texto ni sus datos", () => {
    const oculta = SECCIONES.map((s) => (s.clave === "nutricion" ? { ...s, visible: false } : s));
    const r = preguntar("¿Cuántos hidratos por hora dice mi informe?", oculta, { ...D, ocultas: ["nutricion"] });
    expect(r.texto).toBe(SIN_IA_NO_LO_SE);
    expect(r.texto).not.toContain(fmtRango(plan.hidratos.g_h!, "g/h"));
  });
});

describe("respuestaSinIa — lo que no sabe", () => {
  it("sin tema: «Pregúntaselo a tu entrenador», sin cifras ni tablas", () => {
    const r = preguntar("¿Quién ganó el año pasado?");
    expect(r).toMatchObject({ texto: SIN_IA_NO_LO_SE, tablas: [], citas: [], herramientas: [], rechazo: "sin_ia" });
    expect(r.texto).toContain("Pregúntaselo a tu entrenador");
    expect(numerosDe(r.texto).size).toBe(0);
  });

  it("con tema pero sin nada en el informe: lo mismo", () => {
    const sinTexto = SECCIONES.map((s) => ({ ...s, texto: "" }));
    expect(preguntar("¿Hará calor o lloverá?", sinTexto, { ...D, cifras: null }).texto).toBe(SIN_IA_NO_LO_SE);
  });

  it("la hoja pone el botón a su entrenador en esa respuesta (y en el «eso no lo tengo» de la IA), no en las demás", () => {
    expect(mandaAlEntrenador(SIN_IA_NO_LO_SE)).toBe(true);
    expect(mandaAlEntrenador(NO_LO_TENGO)).toBe(true);
    expect(mandaAlEntrenador(preguntar("¿A qué ritmo salgo?").texto)).toBe(false);
  });
});
