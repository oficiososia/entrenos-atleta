import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import type { ReactElement } from "react";
import { renderToStaticMarkup as pintarConEspaciosDuros } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { datosDeMuestra } from "@/lib/preparacion-carrera/chat-de-muestra";
import { TEXTO_DEL_DIA_D, textoDeAvisoDeCafeina } from "@/lib/preparacion-carrera/dia-d";
import { COLORES_DE_POSITRON, encuadre } from "@/lib/preparacion-carrera/mapa/base";
import { planoParaPintar } from "@/lib/preparacion-carrera/mapa/plano";
import type { InformeDeCarrera, SeccionDelInforme } from "@/lib/preparacion-carrera/modelo";
import { tituloDe } from "@/lib/preparacion-carrera/motor/secciones";
import { textoDelCalentamiento } from "@/lib/preparacion-carrera/calentamiento";
import { etiquetaDelPaso, fmtTiempoDelPaso, textoDelPlanB } from "@/lib/preparacion-carrera/estrategia-de-ritmo";
import { seccionDeLaCarga, seccionDespuesDeMeta, TEXTOS_DE_LA_CARGA } from "@/lib/preparacion-carrera/informe";
import { avisosDeLaCafeina, avisosDeNoLlega, cabeceraDeLasTomas, filasDeLasTomas, loQueLleva, TEXTOS_DE_LAS_TOMAS, textoDeLoQueLleva, textoJuntoAlAgua } from "@/lib/preparacion-carrera/pintar-tomas";
import type { PlanDelInforme } from "@/lib/preparacion-carrera/plan";

import FILA from "./informe-impreso.fila-con-ocultas.json";
import { InformeImpreso } from "./informe-impreso";

/*
 * LA MISMA FILA QUE PINTAN EL A4 DEL ENTRENADOR Y LA GUÍA (entrenos-online,
 * `components/competiciones/pintores-con-ocultas.test.tsx`, que la hizo con el
 * motor): el entrenador ocultó «El día D» y «Ritmo y estrategia» y escribió una
 * nota. El pintor de Nexo no enseña lo oculto y enseña la nota, arriba.
 */

/**
 * El pintor pega cada cifra a su unidad con un espacio duro (`unidadesPegadas`, QA 4-dic): aquí se
 * compara con los textos de siempre, con el espacio normal. Lo pegado lo mira su propio caso, abajo.
 */
const renderToStaticMarkup = (n: ReactElement) => pintarConEspaciosDuros(n).replace(/\u00a0/g, " ");

const NOTA = "Sal tranquilo y disfruta: nos vemos en meta.";
const informe = FILA as unknown as InformeDeCarrera;
const secciones = informe.secciones as SeccionDelInforme[];
const texto = (k: string) => secciones.find((s) => s.clave === k)!.texto;

const LO_OCULTO = [
  tituloDe("dia_d", "personal"),
  texto("dia_d"),
  TEXTO_DEL_DIA_D.despertador,
  tituloDe("gestion", "personal"),
  texto("gestion"),
  "3:39–3:49", // el tiempo final (solo en «Tu plan de ritmo»; sin «:00» desde el QA 4-dic)
  'data-k="Tu tiempo"', // la cifra del resumen (con el ritmo debajo; sin «Tu plan de ritmo», la duración)
];

const pintar = (s: SeccionDelInforme[] | null = secciones) => renderToStaticMarkup(<InformeImpreso informe={{ ...informe, secciones: s }} />);

describe("InformeImpreso con dos secciones ocultas y una nota", () => {
  const html = pintar();

  it("es la misma fila que la del entrenador (si el repo hermano está al lado)", () => {
    const original = resolve(__dirname, "../../../entrenos-online/components/competiciones/fila-con-ocultas.json");
    if (!existsSync(original)) return;
    expect(readFileSync(resolve(__dirname, "informe-impreso.fila-con-ocultas.json"), "utf8")).toBe(readFileSync(original, "utf8"));
  });

  it("sin ocultar nada, lo pinta (la prueba no es vacía)", () => {
    const todo = pintar(secciones.map((s) => ({ ...s, visible: true })));
    for (const x of LO_OCULTO) expect(todo, x).toContain(x);
  });

  it("no enseña lo oculto", () => {
    for (const x of LO_OCULTO) expect(html, x).not.toContain(x);
  });

  it("enseña la nota arriba: tras el descargo y antes de la primera cifra", () => {
    expect(html).toContain(NOTA);
    expect(html.indexOf(NOTA)).toBeGreaterThan(html.indexOf('data-bloque="antes-de-usar"'));
    expect(html.indexOf(NOTA)).toBeLessThan(html.indexOf('id="sec-resumen"'));
  });

  it("una fila de antes (sin `visible` ni nota) se pinta entera", () => {
    const antes = pintar(secciones.filter((s) => s.clave !== "nota").map((s) => ({ ...s, visible: undefined })));
    expect(antes).toContain(texto("gestion"));
    expect(antes).not.toContain(tituloDe("nota", "personal"));
  });
});

/*
 * «TUS TOMAS» (NUTRICION-TOMAS §6), sobre la MISMA fila con las tomas de la
 * muestra del chat (`datosDeMuestra({ conTomas })`: dos geles de muestra, la
 * cafeína en sí + sí y el gel de la carrera enlazado y confirmado).
 */
describe("InformeImpreso · Tus tomas", () => {
  const DT = datosDeMuestra(undefined, { conTomas: true });
  const PLAN = DT.cifras!.plan as PlanDelInforme;
  const TODO_VISIBLE = secciones.map((x) => ({ ...x, visible: true }));
  const conPlan = (plan: PlanDelInforme, s: SeccionDelInforme[] = TODO_VISIBLE, cambios: Partial<InformeDeCarrera> = {}) =>
    renderToStaticMarkup(<InformeImpreso informe={{ ...informe, ...cambios, secciones: s, cifras: { ...informe.cifras!, plan } }} />);
  const html = conPlan(PLAN);

  it("la tabla de las tomas (las filas de `pintar-tomas.ts`): km, tiempo, qué, hidratos y cafeína; lo del puesto, marcado", () => {
    expect(html).toContain(TEXTOS_DE_LAS_TOMAS.titulo);
    for (const c of cabeceraDeLasTomas(PLAN.tomas)) expect(html).toContain(c);
    for (const f of filasDeLasTomas(PLAN.tomas)) expect(html).toContain(f.que);
    // 6-dic: la toma de antes de la salida (−0:10) y la primera en carrera, al puesto de agua del km 7,5 (0:40).
    expect(html).toMatch(/<td class="[^"]*num[^"]*">−0:10<\/td>/);
    expect(html).toMatch(/<td class="[^"]*num[^"]*">0:40<\/td>/);
    expect(html).toContain(textoJuntoAlAgua("7,5"));
    for (const f of filasDeLasTomas(PLAN.tomas)) if (f.agua) expect(html).toContain(f.agua);
    expect(html).toContain("50 mg");
    expect(html).toContain(TEXTOS_DE_LAS_TOMAS.cafeina);
    // Nuestro dibujo del producto, en línea delante de «Qué» (14 px: cabe en el A4).
    expect(html).toMatch(/<td><svg[^>]*width="14"[^>]*data-dibujo="gel"/);
  });

  it("lo que se lleva (con la reserva), lo que da la carrera («¿Cuenta en tu plan?») y dónde comprarlo", () => {
    expect(html).toContain("4 × Marca de muestra · Gel de muestra Naranja (1 de reserva)");
    expect(html).toContain(TEXTOS_DE_LAS_TOMAS.cuenta);
    expect(html).toContain("«gel de naranja de muestra»");
    expect(html).toContain("Es el que usas: cuenta como toma");
    expect(html).toContain(TEXTOS_DE_LAS_TOMAS.sigue_con_el_tuyo);
    expect(html).toContain(TEXTOS_DE_LAS_TOMAS.para_comprar);
    expect(html).toContain(TEXTOS_DE_LAS_TOMAS.marcas);
    expect(html).toContain("Las cifras de cada producto son las de su envase o su fabricante a ");
  });

  /*
   * Validación legal 29-nov (VALIDACION-SALUD-CONSUMO §9, LCD arts. 9-10): al
   * atleta nunca le llega un «te sirve / no te sirve» ni «probablemente es
   * <marca>»: la marca de la carrera, solo confirmada.
   */
  it.each(["es_el_tuyo", "da_lo_mismo_o_mas", "da_menos", "sin_cifras", "sin_comparar", "con_cafeina_segunda_mitad", "con_cafeina_no"] as const)(
    "lo que da la carrera en estado «%s», confirmado o probable: ni «te sirve» ni «probablemente»",
    (estado) => {
      for (const certeza of ["confirmado", "probable"] as const) {
        const tomas = { ...PLAN.tomas, carrera: PLAN.tomas.carrera.map((c) => ({ ...c, estado, certeza, cuenta: estado === "es_el_tuyo" && certeza === "confirmado" })) };
        const h = conPlan({ ...PLAN, tomas });
        expect(h).not.toMatch(/te sirven?|probablemente/i);
        // La marca de lo que da la carrera, solo confirmada.
        const fila = h.slice(h.indexOf("«gel de naranja de muestra»"), h.indexOf("</tr>", h.indexOf("«gel de naranja de muestra»")));
        if (certeza === "probable") expect(fila).not.toContain("Marca de muestra");
      }
    },
  );

  it("la cafeína de antes de la salida es lo que deja el tope tras las tomas (antes_mg_max), no el tope", () => {
    const c = PLAN.cafeina;
    // P13: sus tres geles de 50 mg van primero en la segunda mitad (150 mg): quedan 50 para antes de la salida.
    expect(PLAN.tomas.cafeina.total_mg).toBe(150);
    expect(c.antes_mg_max).toBe(50);
    expect(html).toContain(`Cafeína (opcional):</strong> hasta ${c.antes_mg_max} mg unos ${c.minutos_antes} min antes de la salida`);
    expect(html).not.toContain(`Cafeína (opcional):</strong> hasta ${c.mg_max_toma} mg`);
    // Si las tomas se comen todo el tope, no hay toma de antes de la salida.
    expect(conPlan({ ...PLAN, cafeina: { ...c, antes_mg_max: 0 } })).not.toContain("antes de la salida, solo si ya la probaste");
  });

  it("los avisos de la cafeína: el café del desayuno cuenta; con calor y con salida de tarde, los suyos; sin cafeína, ninguno", () => {
    const desayuno = avisosDeLaCafeina({ aplica: true, tope_mg: PLAN.cafeina.mg_max_toma, calor: false, hora_salida: "08:30" });
    expect(desayuno).toHaveLength(1);
    expect(html).toContain(desayuno[0]);
    // La hora es la de SU salida (`plan.salida`, la de su oleada), no la de la ficha.
    const caluroso = { ...informe.cifras!, hidratacion: { ...informe.cifras!.hidratacion, banda: "alta" as const } };
    const deTarde = { ...PLAN, salida: { ...PLAN.salida!, hora: "18:00" } };
    const h = renderToStaticMarkup(<InformeImpreso informe={{ ...informe, secciones: TODO_VISIBLE, cifras: { ...caluroso, plan: deTarde } }} />);
    for (const a of avisosDeLaCafeina({ aplica: true, tope_mg: PLAN.cafeina.mg_max_toma, calor: true, hora_salida: "18:00" })) expect(h).toContain(a);
    expect(conPlan({ ...PLAN, cafeina: { ...PLAN.cafeina, aplica: false } })).not.toContain(desayuno[0]);
  });

  it("los avisos de la cafeína salen UNA vez, junto a la de antes de la salida (no también en el día D): las frases y las claves son de dia-d.ts", () => {
    const desayuno = textoDeAvisoDeCafeina("cuenta_el_desayuno", PLAN.cafeina.mg_max_toma);
    expect(avisosDeLaCafeina({ aplica: true, tope_mg: PLAN.cafeina.mg_max_toma, calor: false, hora_salida: "08:30" })).toEqual([desayuno]);
    expect(html.split(desayuno).length - 1).toBe(1);
    expect(html.indexOf("Cafeína (opcional):")).toBeLessThan(html.indexOf(desayuno));
  });

  it("no llega a su banda: el aviso con las dos cifras y nada añadido", () => {
    const tramos = PLAN.tomas.tramos.map((x) => ({ ...x, conseguido_g_h: 20 }));
    const tomas = { ...PLAN.tomas, tramos, avisos: ["no_llega" as const] };
    const aviso = conPlan({ ...PLAN, tomas });
    for (const a of avisosDeNoLlega(tomas)) expect(aviso).toContain(a);
    expect(avisosDeNoLlega(tomas)).toHaveLength(1);
  });

  it("si el entrenador ocultó «Alrededores», tampoco «Para comprar»; una fila de antes, sin «Tus tomas»", () => {
    const sinEntorno = secciones.map((x) => ({ ...x, visible: x.clave !== "entorno" }));
    expect(conPlan(PLAN, sinEntorno)).not.toContain(TEXTOS_DE_LAS_TOMAS.para_comprar);
    expect(pintar()).not.toContain(TEXTOS_DE_LAS_TOMAS.titulo);
    // La fila de antes del 29-nov no trae `antes_mg_max`: el tope, como siempre.
    expect(pintar()).toContain(`Cafeína (opcional):</strong> hasta ${(informe.cifras!.plan as PlanDelInforme).cafeina.mg_max_toma} mg unos`);
  });
});

describe("InformeImpreso · el mapa del recorrido (entrenos-online, MAPA-RECORRIDO.md)", () => {
  const plano = planoParaPintar({
    clave: "salida_meta",
    base: { ...encuadre([[37.39, -5.99]], { ladoMinimoM: 1600 })!, zoom: 14, capas: { agua: "", verde: "", rios: "", tren: "", vias: { principal: "", secundaria: "", local: "" } }, nombres: [], colores: COLORES_DE_POSITRON },
    trazado: null,
    distancia_km: null,
    vueltas: 1,
    triatlon: false,
    salida: { lat: 37.39, lon: -5.99, lugar: "Estadio" },
    meta: null,
    puestos: [],
    lugares: [],
    trazado_de_osm: false,
  });

  it("con mapas, «El recorrido» con el mapa y el crédito impreso; sin ellos, no hay sección", () => {
    const h = renderToStaticMarkup(<InformeImpreso informe={{ ...informe, secciones }} mapas={[plano]} />);
    expect(h).toContain('id="sec-recorrido"');
    expect(h).toContain('aria-label="Mapa de la salida y la meta"');
    expect(h).toContain("openstreetmap.org/copyright");
    expect(pintar()).not.toContain('id="sec-recorrido"');
  });

  it("oculto por el entrenador, no sale", () => {
    const ocultas: SeccionDelInforme[] = [...secciones, { clave: "recorrido", titulo: "El recorrido", texto: "Llano.", fuentes: [], origen: "reglas", visible: false }];
    expect(renderToStaticMarkup(<InformeImpreso informe={{ ...informe, secciones: ocultas }} mapas={[plano]} />)).not.toContain("Mapa de la salida");
  });
});

describe("InformeImpreso · juicio de calidad 29-nov", () => {
  const html = pintar();

  it("«Antes de usar este plan» es una tira plegada (rediseño 2-dic), antes de cualquier cifra y con su texto entero dentro", () => {
    // Plegada: sin `open` (al imprimir la abre `antes-de-usar.tsx`).
    expect(html).toMatch(/<details class="[^"]*" data-bloque="antes-de-usar"><summary[^>]*><span data-titulo="[^"]*"><strong>Antes de usar este plan<\/strong>/);
    expect(html).not.toMatch(/<details open=""[^>]*data-bloque="antes-de-usar"/);
    expect(html).toContain("No es consejo médico, dietético ni sanitario");
    expect(html).toContain("Consulta antes con un profesional sanitario");
    expect(html.indexOf('data-bloque="antes-de-usar"')).toBeLessThan(html.indexOf("data-k="));
  });

  it("sin abrir la tira, siempre a la vista: «no es consejo médico»; la IA y lo automático NO van arriba, sino en UNA línea del cierre (4-dic, VALIDACION-DATOS §14)", () => {
    const resumen = (h: string) => h.slice(h.indexOf("<summary"), h.indexOf("</summary>"));
    const conIa = renderToStaticMarkup(<InformeImpreso informe={{ ...informe, secciones: secciones.map((x) => (x.clave === "resumen" ? { ...x, origen: "ia" as const } : x)) }} entrenador="Borja" />);
    expect(resumen(conIa)).toContain("Antes de usar este plan");
    expect(resumen(conIa)).toContain("Pauta orientativa: no es consejo médico.");
    expect(resumen(conIa)).not.toContain("IA");
    expect(conIa).toContain("Puede contener errores: si algo no te cuadra, no lo sigas y pregunta.");
    // La IA, al final (RIA 50.1), junto a su firma; nunca antes de las cifras.
    const linea = "Parte del texto lo redacta una IA sobre cifras calculadas con reglas.";
    expect(conIa).toContain(linea);
    expect(conIa.indexOf(linea)).toBeGreaterThan(conIa.indexOf("data-firma"));
    expect(conIa.slice(0, conIa.indexOf("data-k="))).not.toMatch(/inteligencia artificial|una IA/);
    // Sin IA y revisado: nada que decir.
    expect(html).not.toContain("data-autoria");
    // Sin revisar: sin su firma; la línea dice lo automático y la IA, y nada de la revisión (4-dic).
    const sinRevisar = renderToStaticMarkup(<InformeImpreso informe={{ ...informe, sin_revisar: true, secciones: secciones.map((x) => (x.clave === "resumen" ? { ...x, origen: "ia" as const } : x)) }} entrenador="Borja" />);
    expect(sinRevisar).not.toContain("data-firma");
    expect(sinRevisar).toContain('data-autoria="sin-revisar"');
    expect(sinRevisar).toContain("Plan generado automáticamente a partir de tus respuestas; parte del texto lo redacta una IA sobre cifras calculadas con reglas.");
    expect(sinRevisar).not.toMatch(/revisad|revisarlo/);
  });

  it("el resumen arranca con TRES cifras y ninguna más (mejora 8): el tiempo con su ritmo, los hidratos y la salida; la bebida, en «Comer y beber»", () => {
    const todo = renderToStaticMarkup(<InformeImpreso informe={{ ...informe, secciones: secciones.map((x) => ({ ...x, visible: true })) }} />);
    const r = todo.slice(todo.indexOf('data-bloque="resumen"'), todo.indexOf("</section>", todo.indexOf('data-bloque="resumen"')));
    const grandes = [...r.matchAll(/<dd data-k="([^"]+)"><span class="[^"]*grandeValor/g)].map((m) => m[1]);
    expect(grandes).toEqual(["Tu tiempo", "Hidratos en carrera", "Salida"]);
    expect(r).toContain("3:39–3:49");
    expect(r).toContain("5:11–5:26 /km");
    // El rango ya dice el margen: sin «±» al lado (QA 4-dic).
    expect(r).not.toContain("±");
    expect(r).not.toContain('data-k="Bebida"');
    const nutricion = todo.slice(todo.indexOf('id="sec-nutricion"'), todo.indexOf("</section>", todo.indexOf('id="sec-nutricion"')));
    expect(nutricion).toContain('data-k="Bebida"');
    // La frase del resumen, debajo de las cifras.
    expect(todo.indexOf(texto("resumen"))).toBeGreaterThan(todo.indexOf('data-bloque="resumen"'));
  });

  it("«La carrera» no repite en la ficha lo que su prosa ya dice: ni los cortes ni la descripción del recorrido", () => {
    const fila = informe.entradas.carrera as Record<string, unknown> & { cortes?: { resumen?: string }; recorrido: Record<string, unknown> };
    const cortes = "5 h 30 min desde el paso por la línea de salida; quien pase el km 25 después de las 12:57 se retira";
    const circuito = "Salida en la Plaça de la Marató y meta en la Ciutat de les Arts i les Ciències";
    const carrera = { ...fila, cortes: { ...fila.cortes, resumen: cortes }, recorrido: { carrera: { circuito } } };
    const con = (prosa: string) =>
      renderToStaticMarkup(
        <InformeImpreso informe={{ ...informe, entradas: { ...informe.entradas, carrera } as InformeDeCarrera["entradas"], secciones: secciones.map((x) => (x.clave === "prueba" ? { ...x, texto: prosa } : x)) }} />,
      );
    const seccion = (h: string) => h.slice(h.indexOf('id="sec-prueba"'), h.indexOf("</section>", h.indexOf('id="sec-prueba"')));
    const repetida = seccion(con(`Es un circuito urbano y llano. El corte es de ${cortes}.`));
    expect(repetida).not.toContain('data-k="Cortes"');
    expect(repetida).not.toContain(circuito);
    // Sin prosa, la ficha lo lleva todo.
    const sola = seccion(con(""));
    expect(sola).toContain('data-k="Cortes"');
    expect(sola).toContain(circuito);
  });

  it("la logística sale con el MISMO pintor que el A4 (un concepto, un sitio): la tabla de la ficha con la consigna y el transporte", () => {
    const i = html.indexOf('data-bloque="logistica"');
    expect(i).toBeGreaterThan(-1);
    const l = html.slice(i, html.indexOf("</section>", i));
    expect(l).toContain("Consigna");
    expect(l).toContain("Transporte");
    expect(l).toContain("Dorsal");
  });
});

/*
 * LO QUE AÑADIÓ EL MOTOR pc-reglas-1.2 (juicio de calidad 29-nov), pintado: la carga y
 * la comida previa sin peso, los pasos y el plan B en «Ritmo y estrategia», el
 * calentamiento también en el día D, SU oleada junto a la salida y lo que lleva de sus
 * tomas junto a «Tus hidratos de carrera».
 */
describe("InformeImpreso · lo del motor pc-reglas-1.2", () => {
  const DT = datosDeMuestra(undefined, { conTomas: true });
  const PLAN = DT.cifras!.plan as PlanDelInforme;
  const TODO_VISIBLE = secciones.map((x) => ({ ...x, visible: true }));
  const pintarCon = (plan: PlanDelInforme, cifras: Partial<NonNullable<InformeDeCarrera["cifras"]>> = {}, s: SeccionDelInforme[] = TODO_VISIBLE) =>
    renderToStaticMarkup(<InformeImpreso informe={{ ...informe, secciones: s, cifras: { ...informe.cifras!, ...cifras, plan } }} />);
  const html = pintarCon(PLAN);
  const seccion = (h: string, id: string) => h.slice(h.indexOf(`id="sec-${id}"`), h.indexOf("<section", h.indexOf(`id="sec-${id}"`)));

  it("la carga comida a comida (pc-reglas-1.4): su tabla con ejemplos y sus líneas fijas; la tabla de antes no, la general por kilos sí", () => {
    const sc = seccionDeLaCarga(PLAN, (informe.entradas.carrera as { fecha?: string | null } | undefined)?.fecha ?? null)!;
    expect(sc.filas.length).toBeGreaterThan(3);
    const n = seccion(html, "nutricion");
    expect(n).toContain('data-bloque="carga"');
    expect(n).toContain(sc.titulo);
    for (const f of sc.filas) {
      expect(n).toContain(f.g);
      // La idea va partida en dos piezas («… zumo:» y «≈ 100 g de hidratos», sin partirse): se mira su texto.
      expect(n.replace(/<[^>]+>/g, "")).toContain(f.ejemplos[0]!);
    }
    for (const l of [...sc.decision, ...sc.desayuno]) expect(n).toContain(l);
    expect(n).toContain(TEXTOS_DE_LA_CARGA.suma);
    // La derivación (C12), una vez: con la tabla por kilos, debajo de la regla por kilo.
    expect(n.split(TEXTOS_DE_LA_CARGA.derivacion)).toHaveLength(2);
    expect(n).toContain("FoodData Central");
    // La tabla por peso de las versiones de antes (su caption llevaba el g/kg), no.
    expect(n).not.toContain("g/kg y día");
    // La tabla GENERAL por kilos (VALIDACION-PESO §8.4), una vez: consta que es adulto.
    expect(n.split('data-bloque="por-kilos"')).toHaveLength(2);
  });

  it("la línea fija de qué es la carga (TEXTOS §4.7), una vez, junto a la tabla", () => {
    expect(seccion(html, "nutricion").split(TEXTOS_DE_LA_CARGA.que_es)).toHaveLength(2);
  });

  it("después de meta (R13): su sección tras «Hidratos, bebida y sodio», con la línea y las dos ideas; oculta o a un menor, nada", () => {
    const d = seccionDespuesDeMeta(PLAN)!;
    const m = seccion(html, "despues_de_meta");
    expect(m).toContain(">Después de meta</h2>");
    for (const l of d.lineas) expect(m).toContain(l);
    expect(html.indexOf('id="sec-despues_de_meta"')).toBeGreaterThan(html.indexOf('id="sec-nutricion"'));
    const oculta = TODO_VISIBLE.map((x) => (x.clave === "despues_de_meta" ? { ...x, visible: false } : x));
    expect(pintarCon(PLAN, {}, [...oculta, { clave: "despues_de_meta", titulo: "Después de meta", texto: "", origen: "reglas", visible: false } as SeccionDelInforme])).not.toContain('id="sec-despues_de_meta"');
    const menor = { ...PLAN, despues_de_meta: { ...PLAN.despues_de_meta!, aplica: false, ideas: [] } };
    expect(pintarCon(menor)).not.toContain('id="sec-despues_de_meta"');
    const deAntes = { ...PLAN, despues_de_meta: undefined };
    expect(pintarCon(deAntes)).not.toContain('id="sec-despues_de_meta"');
  });

  it("los pasos, en «Ritmo y estrategia»: cada uno con su tiempo de carrera", () => {
    const pasos = PLAN.pasos ?? [];
    expect(pasos.length).toBeGreaterThan(3);
    const g = seccion(html, "gestion");
    expect(g).toContain('data-bloque="pasos"');
    for (const p of pasos) {
      expect(g).toContain(`<td>${etiquetaDelPaso(p)}</td>`);
      expect(g).toContain(fmtTiempoDelPaso(p));
    }
  });

  it("el plan B y el calentamiento: debajo, salvo lo que la prosa ya dice tal cual (no sale dos veces)", () => {
    const frases = PLAN.plan_b!.claves.map((k) => textoDelPlanB(k, PLAN.plan_b!));
    const cal = textoDelCalentamiento(PLAN.calentamiento!);
    const g = seccion(html, "gestion");
    for (const f of frases) expect(g).toContain(f);
    expect(g).toContain(cal);
    const conProsa = TODO_VISIBLE.map((x) => (x.clave === "gestion" ? { ...x, texto: [...frases, cal].join(" ") } : x));
    const h = seccion(pintarCon(PLAN, {}, conProsa), "gestion");
    for (const f of [...frases, cal]) expect(h.split(f).length - 1).toBe(1);
    expect(h).not.toContain('data-bloque="plan-b"');
  });

  it("el día D: el calentamiento debajo y, con SU oleada, la salida oficial al lado", () => {
    const d = seccion(html, "dia_d");
    expect(d).toContain(textoDelCalentamiento(PLAN.calentamiento!));
    expect(d).not.toContain("salida oficial");
    const dia_d = { ...informe.cifras!.dia_d!, hora_oficial: "08:15", oleada: { n: 8, hora: "09:25", marca_desde: "3:56:00", marca_hasta: "4:09:59" } };
    expect(seccion(pintarCon(PLAN, { dia_d }), "dia_d")).toContain("oleada 8 · salida oficial 08:15");
  });

  it("el material: lo que lleva de sus tomas junto a «Tus hidratos de carrera»; con «Hidratos, bebida y sodio» oculta, no", () => {
    const lleva = loQueLleva(PLAN.tomas).map(textoDeLoQueLleva).join(" · ");
    expect(seccion(html, "material")).toContain(lleva);
    const sinNutricion = TODO_VISIBLE.map((x) => ({ ...x, visible: x.clave !== "nutricion" }));
    expect(seccion(pintarCon(PLAN, {}, sinNutricion), "material")).not.toContain(lleva);
  });
});

describe("InformeImpreso: la marca Nexo y la firma del entrenador (C5)", () => {
  it("arriba, el logo de Nexo (nunca «Nexo» escrito como logo)", () => {
    const html = pintar();
    expect(html).toContain('aria-label="Nexo"');
    expect(html).not.toContain("<span>Nexo</span>");
  });

  it("con su nombre (de los datos): firma él en primera persona y lo prepara él", () => {
    const html = renderToStaticMarkup(<InformeImpreso informe={informe} entrenador="Borja Langarica" />);
    expect(html).toContain("Lo he revisado y aprobado yo. Si algo no te cuadra, escríbeme antes de la carrera.");
    expect(html).toContain("Preparado para ti por Borja Langarica con Nexo.");
  });

  it("sin nombre: «tu entrenador», sin primera persona y sin un nombre puesto a mano", () => {
    const html = pintar();
    expect(html).toContain("Preparado para ti por tu entrenador con Nexo.");
    expect(html).not.toContain("data-firma");
    expect(html).not.toContain("Langarica");
  });
});

/*
 * EL PAPEL DE NEXO (QA 3-dic, el PDF impreso del v9 de Carla): lo que en pantalla ya se
 * arregló (la chincheta, el dibujo del producto y el detalle del material en su línea; las
 * cifras sin el ancho fijo) también al imprimir, y las tablas por sus filas: nunca menos de
 * tres a un lado del corte, la cabecera repetida, la gráfica del ritmo sin partir y la nota
 * del modelo con su tabla. Todo dentro de `@media print`: la pantalla no cambia.
 */
describe("InformeImpreso · el papel impreso", () => {
  const fuente = readFileSync(resolve(__dirname, "informe-impreso.module.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  /** El contenido de todos los bloques `@media print { … }` (con sus llaves equilibradas). */
  const impreso = (() => {
    let fuera = "";
    for (const m of fuente.matchAll(/@media print\s*\{/g)) {
      let n = 1;
      let i = m.index! + m[0].length;
      const desde = i;
      for (; i < fuente.length && n > 0; i++) n += fuente[i] === "{" ? 1 : fuente[i] === "}" ? -1 : 0;
      fuera += fuente.slice(desde, i - 1) + "\n";
    }
    return fuera;
  })();
  /** Las declaraciones de una regla impresa con ese selector exacto. */
  const reglas = (selector: string) =>
    [...impreso.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1]!.split(",").map((x) => x.trim()).includes(selector)).map((m) => m[2]!).join(";");

  it("la chincheta de «Mapa», el dibujo del producto y el detalle del material, en su línea", () => {
    expect(reglas('.informe a[data-enlace="mapa"] > svg')).toMatch(/display:\s*inline/);
    expect(reglas(".dibujo")).toMatch(/display:\s*inline-block/);
    expect(reglas(".lista li > .detalle")).toMatch(/grid-column:\s*2/);
  });

  it("las cifras sin el ancho fijo de las tabulares («4 : 00 : 00»)", () => {
    expect(reglas(".informe figure table")).toMatch(/font-variant-numeric:\s*normal\s*!important/);
    expect(reglas('.informe [style*="tabular-nums"]')).toMatch(/font-variant-numeric:\s*normal\s*!important/);
  });

  it("las tablas, por sus filas: la cabecera repetida y nunca menos de tres filas a un lado del corte", () => {
    expect(reglas(".informe table")).toMatch(/break-inside:\s*auto\s*!important/);
    expect(reglas(".informe thead")).toMatch(/display:\s*table-header-group/);
    expect(reglas(".informe tr")).toMatch(/break-inside:\s*avoid/);
    for (const s of [".informe tbody > tr:nth-child(-n + 3)", ".informe tbody > tr:nth-last-child(-n + 2)"]) expect(reglas(s), s).toMatch(/break-before:\s*avoid/);
  });

  it("la gráfica del ritmo: el dibujo nunca se parte y va con su leyenda; la meta con tres tramos; la nota del modelo, con la tabla", () => {
    expect(reglas('.informe [data-bloque="plan-de-ritmo"]')).toMatch(/break-inside:\s*auto\s*!important/);
    expect(reglas('.informe [data-grafica="ritmo"]')).toMatch(/display:\s*block\s*!important/);
    expect(reglas('.informe [data-grafica="ritmo"] [data-parte="dibujo"]')).toMatch(/break-inside:\s*avoid[\s\S]*break-after:\s*avoid/);
    expect(reglas('.informe [data-grafica="ritmo"] [data-parte="tabla"]')).toMatch(/overflow:\s*visible\s*!important/);
    expect(reglas('.informe [data-grafica="ritmo"] [data-parte="tabla"] tbody > tr:nth-last-child(-n + 4)')).toMatch(/break-before:\s*avoid/);
    expect(reglas('.informe [data-grafica="ritmo"] figcaption')).toMatch(/break-before:\s*avoid/);
  });

  it("ningún título solo al pie y ninguna cifra partida; la logística, por sus bloques", () => {
    expect(reglas(".h3")).toMatch(/break-after:\s*avoid/);
    expect(reglas(".tomas > .recuadro")).toMatch(/break-after:\s*avoid/);
    expect(reglas(".cifras")).toMatch(/break-inside:\s*avoid/);
    expect(reglas(".informe p")).toMatch(/orphans:\s*3[\s\S]*widows:\s*3/);
    expect(reglas('.informe [data-bloque="logistica"] > div')).toMatch(/break-inside:\s*auto\s*!important/);
    expect(reglas('.informe [data-bloque="logistica"] > div > table + a')).toMatch(/break-before:\s*avoid/);
    expect(reglas('.informe [data-bloque="logistica"]')).toMatch(/display:\s*block\s*!important/);
    expect(reglas(".informe caption")).toMatch(/break-after:\s*avoid/);
  });
});

/* ── La cifra y su unidad, sin partirse (QA 4-dic) ───────────────────────── */

describe("InformeImpreso · cada cifra pegada a su unidad", () => {
  it("la prosa de las secciones y lo de dentro (tablas, listas) llevan el espacio duro entre la cifra y su unidad", () => {
    const html = pintarConEspaciosDuros(<InformeImpreso informe={{ ...informe, secciones: secciones.map((x) => ({ ...x, visible: true })) }} />);
    // La prosa (del motor): «5:11–5:26 /km», «±15 min».
    expect(html).toContain("5:11–5:26 /km");
    expect(html).toContain("±15 min");
    // Lo de dentro de una sección, que pinta el código: «30–60 g/h».
    expect(html).toContain("30–60 g/h");
    // Y ni una cifra suelta de su unidad en el texto (las celdas de cifras, `.num`, ya no se parten).
    expect(html.replace(/<(style|svg)[\s\S]*?<\/\1>/g, "").replace(/<td class="[^"]*_num_[^"]*">[^<]*<\/td>/g, "")).not.toMatch(/>[^<]*\d (?:\/km|km|min|g\/h|mg|°C)(?![\p{L}\d])[^<]*</u);
  });
});
