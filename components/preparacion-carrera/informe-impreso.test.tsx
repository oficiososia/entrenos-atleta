import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { datosDeMuestra } from "@/lib/preparacion-carrera/chat-de-muestra";
import { TEXTO_DEL_DIA_D, textoDeAvisoDeCafeina } from "@/lib/preparacion-carrera/dia-d";
import { COLORES_DE_POSITRON, encuadre } from "@/lib/preparacion-carrera/mapa/base";
import { planoParaPintar } from "@/lib/preparacion-carrera/mapa/plano";
import type { InformeDeCarrera, SeccionDelInforme } from "@/lib/preparacion-carrera/modelo";
import { tituloDe } from "@/lib/preparacion-carrera/motor/secciones";
import { avisosDeLaCafeina, avisosDeNoLlega, cabeceraDeLasTomas, filasDeLasTomas, TEXTOS_DE_LAS_TOMAS } from "@/lib/preparacion-carrera/pintar-tomas";
import type { PlanDelInforme } from "@/lib/preparacion-carrera/plan";

import FILA from "./informe-impreso.fila-con-ocultas.json";
import { InformeImpreso } from "./informe-impreso";

/*
 * LA MISMA FILA QUE PINTAN EL A4 DEL ENTRENADOR Y LA GUÍA (entrenos-online,
 * `components/competiciones/pintores-con-ocultas.test.tsx`, que la hizo con el
 * motor): el entrenador ocultó «El día D» y «Ritmo y estrategia» y escribió una
 * nota. El pintor de Nexo no enseña lo oculto y enseña la nota, arriba.
 */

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
  "3:38:55", // el tiempo final (solo en «Ritmo y estrategia»)
  'data-k="Ritmo"', // la cifra del resumen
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
    expect(html.indexOf(NOTA)).toBeGreaterThan(html.indexOf('aria-label="Antes de usar este informe"'));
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
    expect(html).toMatch(/<td class="[^"]*num[^"]*">0:20<\/td>/);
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
    expect(c.antes_mg_max).toBe(150);
    expect(html).toContain(`Cafeína (opcional):</strong> hasta ${c.antes_mg_max} mg unos ${c.minutos_antes} min antes de la salida`);
    expect(html).not.toContain(`Cafeína (opcional):</strong> hasta ${c.mg_max_toma} mg`);
    // Si las tomas se comen todo el tope, no hay toma de antes de la salida.
    expect(conPlan({ ...PLAN, cafeina: { ...c, antes_mg_max: 0 } })).not.toContain("antes de la salida, solo si ya la probaste");
  });

  it("los avisos de la cafeína: el café del desayuno cuenta; con calor y con salida de tarde, los suyos; sin cafeína, ninguno", () => {
    const desayuno = avisosDeLaCafeina({ aplica: true, tope_mg: PLAN.cafeina.mg_max_toma, calor: false, hora_salida: "08:30" });
    expect(desayuno).toHaveLength(1);
    expect(html).toContain(desayuno[0]);
    const tarde = { ...(informe.entradas.carrera as object), hora_salida: "18:00" };
    const caluroso = { ...informe.cifras!, hidratacion: { ...informe.cifras!.hidratacion, banda: "alta" as const } };
    const h = renderToStaticMarkup(<InformeImpreso informe={{ ...informe, secciones: TODO_VISIBLE, entradas: { ...informe.entradas, carrera: tarde as never }, cifras: { ...caluroso, plan: PLAN } }} />);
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
