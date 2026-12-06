import { describe, expect, it } from "vitest";

import { datosDeMuestra } from "./chat-de-muestra";
import { mandaAlEntrenador, NO_LO_TENGO, RESPUESTA_AUTOMATICA, SIN_IA_NO_LO_SE, type DatosDelChat } from "./chat-modelo";
import { normalizarPregunta, puntosDeLosTemas, respuestaSinIa, temaDeLaPregunta, TEMAS } from "./chat-sin-ia";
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

/**
 * LA BATERÍA (QA 29-nov): preguntas como las escribe un atleta, con y sin
 * tildes. «¿Puedo llevar a mi perro a la carrera?» salía con la tabla del
 * material (casaba «llevar») y «¿Qué como durante la carrera?» decía «no lo
 * encuentro» con los hidratos en el informe. Cada tema, sus positivas; luego
 * las que NO son del informe y las ambiguas.
 */
describe("temaDeLaPregunta — la batería de preguntas reales", () => {
  it.each([
    // Avituallamientos
    ["¿Dónde están los avituallamientos con gel?", "avituallamientos"],
    ["¿Dan isotónica en los puestos?", "avituallamientos"],
    ["¿Hay agua en el recorrido?", "avituallamientos"],
    ["¿Dónde hay agua?", "avituallamientos"],
    ["cada cuantos km hay avituallamiento", "avituallamientos"],
    ["¿Reparten geles?", "avituallamientos"],
    // Salida y hora
    ["¿A qué hora es la salida?", "salida"],
    ["¿A qué hora pongo el despertador?", "salida"],
    ["a que hora empieza", "salida"],
    ["¿Cuándo empieza la carrera?", "salida"],
    ["¿Dónde está mi cajón?", "salida"],
    // Comer y beber
    ["¿Qué como durante la carrera?", "comer_y_beber"],
    ["que como antes de la carrera", "comer_y_beber"],
    ["¿Cuántos hidratos por hora dice mi informe?", "comer_y_beber"],
    ["¿Qué desayuno y cuánto bebo?", "comer_y_beber"],
    ["¿Cuánta agua tengo que beber?", "comer_y_beber"],
    // «¿Cuántos geles me tomo?» es de sus tomas (NUTRICION-TOMAS §7): ver «las tomas», abajo.
    ["¿Necesito sales o sodio?", "comer_y_beber"],
    ["¿Qué ceno la noche antes?", "comer_y_beber"],
    // Ritmo
    ["¿A qué ritmo salgo?", "ritmo"],
    ["¿Cuál es mi tiempo final?", "ritmo"],
    ["¿Cuánto voy a tardar?", "ritmo"],
    // Material y normativa
    ["¿Qué material tengo que llevar?", "material"],
    ["¿Qué me puede descalificar según el reglamento?", "material"],
    ["¿Puedo llevar mis propios geles?", "material"],
    ["¿Es obligatorio el neopreno?", "material"],
    ["¿Qué zapatillas me pongo?", "material"],
    // El tiempo
    ["¿Qué tiempo va a hacer?", "tiempo"],
    ["¿Hará calor o lloverá?", "tiempo"],
    ["¿A qué hora amanece?", "tiempo"],
    // Logística
    ["¿Cuándo y dónde recojo el dorsal?", "logistica"],
    ["¿Hay consigna?", "logistica"],
    ["¿A qué hora cierra la consigna?", "logistica"],
    ["¿Cómo llego a la salida?", "logistica"],
    ["¿Dónde está la meta?", "logistica"],
    // Recorrido
    ["¿Cuánto desnivel tiene el recorrido?", "recorrido"],
    ["¿Hay cuestas?", "recorrido"],
    ["¿Hay tiempo límite o cortes?", "recorrido"],
    // Días previos
    ["¿Qué me toca cada día antes de la carrera?", "dias_previos"],
    ["¿Cuándo empiezo el afinamiento?", "dias_previos"],
    ["¿Cuánto entreno la última semana?", "dias_previos"],
    // Sitios cerca (las sugeridas sin IA tienen que caer aquí, no en «salida»)
    ["¿Qué supermercado abre el domingo cerca de la salida?", "cerca"],
    ["¿Qué hotel hay a menos de 1 km de la meta?", "cerca"],
    ["¿Dónde está la farmacia más cercana a la salida?", "cerca"],
  ] as const)("«%s» → %s", (pregunta, tema) => {
    expect(temaDeLaPregunta(pregunta)).toBe(tema);
  });

  it.each([
    // No son del informe: «no lo sé» y el botón a su entrenador.
    "¿Puedo llevar a mi perro a la carrera?",
    "¿puedo llevar a mi perro a la carrera?",
    "¿Puedo correr con música?",
    "¿Puedo llevar auriculares en la salida?",
    "¿Mi pareja puede acompañarme en bici?",
    "¿Puede mi familia verme en la meta?",
    "¿Quién ganó el año pasado?",
    "¿Me tomo un ibuprofeno si me duele la rodilla?",
    "¿Dónde veo las fotos de la carrera?",
    // Los verbos de relleno solos no son tema.
    "¿Puedo llevar algo?",
    "¿Qué tengo que hacer?",
    "¿Puedo tenerlo?",
    "hola",
    "gracias",
  ])("«%s» → null", (pregunta) => {
    expect(temaDeLaPregunta(pregunta)).toBeNull();
  });

  it.each([
    // Ambiguas: con UNA señal débil no basta.
    ["¿gel?", null],
    ["¿Y la hora?", null],
    ["¿Algo de la semana?", null],
    // «cómo» con tilde es el interrogativo, no «como» de comer.
    ["¿Cómo durante la carrera?", null],
    ["como durante la carrera", "comer_y_beber"],
    // Dos temas: gana el que más pesa.
    ["¿Llevo geles o los dan en los avituallamientos?", "avituallamientos"],
    ["¿Cuánta agua bebo en cada avituallamiento?", "avituallamientos"],
  ] as const)("ambigua «%s» → %s", (pregunta, tema) => {
    expect(temaDeLaPregunta(pregunta)).toBe(tema);
  });

  it("sin tildes ni mayúsculas, igual", () => {
    expect(temaDeLaPregunta("DONDE RECOJO EL DORSAL")).toBe("logistica");
    expect(temaDeLaPregunta("QUE COMO DURANTE LA CARRERA")).toBe("comer_y_beber");
  });

  it("los verbos de relleno no suman nada solos", () => {
    for (const p of ["llevar", "poder llevar", "tengo", "puedo tener", "hacer"]) {
      expect(Object.values(puntosDeLosTemas(normalizarPregunta(p))).every((n) => n === 0), p).toBe(true);
    }
  });

  it("cada tema tiene sus señales", () => {
    expect(TEMAS.length).toBeGreaterThanOrEqual(10);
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

describe("respuestaSinIa — los fallos del QA del 29-nov", () => {
  it("«¿puedo llevar a mi perro a la carrera?»: «no lo sé» y el botón, ni el material ni lo que descalifica", () => {
    const r = preguntar("¿puedo llevar a mi perro a la carrera?");
    expect(r).toMatchObject({ texto: SIN_IA_NO_LO_SE, tablas: [], citas: [], herramientas: [] });
    expect(mandaAlEntrenador(r.texto)).toBe(true);
  });

  it("«¿qué como durante la carrera?»: los hidratos del informe, no «no lo encuentro»", () => {
    const r = preguntar("¿qué como durante la carrera?");
    expect(r.texto.startsWith(RESPUESTA_AUTOMATICA)).toBe(true);
    expect(r.texto).toContain(`Hidratos, bebida y sodio: «Hidratos: ${m.hidratos}`);
  });

  it("la sugerida del supermercado, sin IA: la tabla de sitios abiertos ese día, no la del día D", () => {
    const r = preguntar("¿Qué supermercado abre el domingo cerca de la salida?");
    expect(r.texto).toBe(RESPUESTA_AUTOMATICA);
    expect(r.herramientas[0]).toMatchObject({ nombre: "cerca_de", entrada: { tipo: "supermercado", desde: "salida", abierto: { dia: "dia_carrera" } } });
    expect(r.tablas[0]!.filas[0]![0]).toBe("Supermercado de muestra Sur");
    expect(r.tablas.map((t) => t.titulo)).not.toContain("El día de la carrera");
  });

  it("los sitios cerca, si el entrenador ocultó «Alrededores», no se cuentan", () => {
    const r = preguntar("¿Qué supermercado abre el domingo cerca de la salida?", SECCIONES, { ...D, ocultas: ["entorno"] });
    expect(r.texto).toBe(SIN_IA_NO_LO_SE);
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

/*
 * LAS TOMAS (NUTRICION-TOMAS §7): «¿cuándo me tomo el gel?», «¿el gel de la
 * carrera me sirve?». Con la muestra `conTomas` (dos geles de muestra elegidos,
 * cafeína en sí + sí, y el gel de la carrera enlazado y confirmado).
 */
describe("las tomas, sin IA", () => {
  const DT = datosDeMuestra(undefined, { conTomas: true });
  const conTomas = (texto: string, d: DatosDelChat = DT, secciones = SECCIONES) => respuestaSinIa(d, secciones, texto);

  it.each([
    "¿Cuándo me tomo el gel?",
    "cuando me tomo el gel",
    "¿En qué km me tomo el gel?",
    "¿Cada cuánto tomo un gel?",
    "¿El gel de la carrera me sirve?",
    "¿Me sirven los geles que dan?",
    "¿Cuántos geles me tomo?",
    "¿Cuántos geles llevo?",
    "¿Cuándo me tomo la cafeína?",
    "¿Puedo tomar cafeína?",
    "¿Qué tomo en carrera?",
    "¿Cómo van mis tomas?",
  ])("«%s» → tomas", (pregunta) => {
    expect(temaDeLaPregunta(pregunta)).toBe("tomas");
  });

  it.each([
    ["¿Reparten geles?", "avituallamientos"],
    ["¿Llevo geles o los dan en los avituallamientos?", "avituallamientos"],
    ["¿Puedo llevar mis propios geles?", "material"],
    ["¿Cuántos hidratos por hora dice mi informe?", "comer_y_beber"],
    ["¿Qué como durante la carrera?", "comer_y_beber"],
    ["¿gel?", null],
    ["¿me sirve?", null],
  ] as const)("no se come otros temas: «%s» → %s", (pregunta, tema) => {
    expect(temaDeLaPregunta(pregunta)).toBe(tema);
  });

  it("«¿cuándo me tomo el gel?»: el texto de «Hidratos, bebida y sodio» y la tabla de sus tomas, con los nombres de sus datos", () => {
    const r = conTomas("¿Cuándo me tomo el gel?");
    expect(r.texto.startsWith(RESPUESTA_AUTOMATICA)).toBe(true);
    expect(r.texto).toContain("Hidratos, bebida y sodio: «");
    const tabla = r.tablas[0]!;
    expect(tabla.titulo).toMatch(/^Tus tomas · llevas /);
    expect(tabla.columnas).toEqual(["Km", "Tiempo", "Qué", "Hidr.", "Cafeína"]);
    // Con la toma de antes de la salida (6-dic), la primera fila.
    expect(tabla.filas.length).toBe((DT.cifras!.plan as PlanDelInforme).tomas.tramos[0]!.tomas.length + 1);
    expect(tabla.filas[0]![2]).toContain("Gel de muestra Naranja");
    expect(tabla.filas.some((f) => f[2]!.includes("del puesto"))).toBe(true);
    expect(r.herramientas[0]).toMatchObject({ nombre: "cifra_del_informe", entrada: { clave: "tomas" } });
  });

  it("«¿el gel de la carrera me sirve?»: primero los puestos con «Para ti» (frase neutra), luego sus tomas", () => {
    const r = conTomas("¿El gel de la carrera me sirve?");
    expect(r.tablas.map((t) => t.titulo.split(" · ")[0])).toEqual(["Avituallamientos", "Tus tomas"]);
    const av = r.tablas[0]!;
    expect(av.columnas.at(-1)).toBe("Para ti");
    expect(av.filas.find((f) => f[2]!.includes("geles"))!.at(-1)).toBe("«gel de naranja de muestra» · Marca de muestra · Gel de muestra Naranja: Es el que usas: cuenta como toma");
  });

  it("NINGUNA cifra inventada en las tablas de las tomas", () => {
    const deLosDatos = numerosDe(textoAplanado(DT));
    for (const p of ["¿Cuándo me tomo el gel?", "¿El gel de la carrera me sirve?", "¿Cuándo me tomo la cafeína?"]) {
      const r = conTomas(p);
      const tablas = r.tablas.map((t) => [t.titulo, ...t.columnas, ...t.filas.flat()].join(" ")).join(" ");
      // Los minutos (0:20, 1:25…) son el pintado de los minutos de las tomas: se comparan también en minutos.
      const minutos = (DT.cifras!.plan as PlanDelInforme).tomas.tramos.flatMap((x) => x.tomas.flatMap((m) => [m.min.min, m.min.max])).flatMap((m) => [String(Math.floor(m / 60)), String(m % 60)]);
      expect(cifraSinFuente(tablas, new Set([...deLosDatos, ...minutos])), p).toBeNull();
    }
  });

  it("sin tomas en el informe (uno de antes del 29-nov): el texto de la sección, como «comer y beber»", () => {
    const r = conTomas("¿Cuándo me tomo el gel?", D);
    expect(r.texto).toContain(`Hidratos, bebida y sodio: «Hidratos: ${m.hidratos}`);
    expect(r.tablas.some((t) => t.titulo.startsWith("Tus tomas"))).toBe(false);
  });

  it("si el entrenador ocultó «Hidratos, bebida y sodio», ni sus tomas ni «Para ti»", () => {
    const oculta = SECCIONES.map((s) => (s.clave === "nutricion" ? { ...s, visible: false } : s));
    expect(conTomas("¿Cuándo me tomo el gel?", { ...DT, ocultas: ["nutricion"] }, oculta).texto).toBe(SIN_IA_NO_LO_SE);
    const r = conTomas("¿El gel de la carrera me sirve?", { ...DT, ocultas: ["nutricion"] }, oculta);
    expect(r.tablas.map((t) => t.titulo)).toEqual(["Avituallamientos"]);
    expect(r.tablas[0]!.columnas).not.toContain("Para ti");
  });
});

/* Validación legal 29-nov (VALIDACION-SALUD-CONSUMO §9): ningún «te sirve», «no te sirve» ni «probablemente» llega al atleta. */
describe("lo que da la carrera, sin veredictos de marca", () => {
  const VEREDICTO = /te sirven?|probablemente/i;
  const DT = datosDeMuestra(undefined, { conTomas: true });
  const tomas = (DT.cifras!.plan as PlanDelInforme).tomas;
  const variantes: DatosDelChat[] = (["es_el_tuyo", "da_lo_mismo_o_mas", "da_menos", "sin_cifras", "sin_comparar", "con_cafeina_segunda_mitad", "con_cafeina_no"] as const).flatMap((estado) =>
    (["confirmado", "probable"] as const).map((certeza) => ({
      ...DT,
      cifras: { ...DT.cifras!, plan: { ...(DT.cifras!.plan as PlanDelInforme), tomas: { ...tomas, carrera: tomas.carrera.map((c) => ({ ...c, estado, certeza, cuenta: estado === "es_el_tuyo" && certeza === "confirmado" })) } } },
    })),
  );

  it.each(["¿El gel de la carrera me sirve?", "¿Me sirven los geles que dan?", "¿Cuándo me tomo el gel?"])("«%s»: ni el texto ni las tablas", (pregunta) => {
    for (const d of variantes) {
      const r = respuestaSinIa(d, SECCIONES, pregunta);
      const todo = [r.texto, ...r.tablas.flatMap((t) => [t.titulo, ...t.columnas, ...t.filas.flat()])].join(" ");
      expect(todo).not.toMatch(VEREDICTO);
    }
  });
});
