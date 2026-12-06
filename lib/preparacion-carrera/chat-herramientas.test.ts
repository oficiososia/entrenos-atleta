import { describe, expect, it } from "vitest";

import { distanciaHaversineM } from "@/lib/geo";

import { META_DE_MUESTRA, SALIDA_DE_MUESTRA, datosDeMuestra } from "./chat-de-muestra";
import { filaDeSevilla } from "./exportar/muestra-para-tests";
import { CAMPOS_DE_LA_PRUEBA, cercaDe, cifraDelInforme, datoDeLaPrueba, ejecutar, ESQUEMAS_DE_ENTRADA, fuenteDe, LARGO_MAXIMO_DESDE, loQueLeeElModelo, logisticaDeLaCarrera } from "./chat-herramientas";
import type { DatosDelChat } from "./chat-modelo";
import type { PlanDelInforme } from "./plan";
import { fmtTiempoFinal } from "./rango";
import { ATRIBUCION_OSM, fmtDistancia } from "./entorno-del-informe";
import { textoAplanado } from "./motor/numeros";

const D = datosDeMuestra();

describe("dato_de_la_prueba", () => {
  it("la fecha, formateada y con la URL de la ficha", () => {
    const r = datoDeLaPrueba(D, "fecha");
    expect(r.paraElModelo).toMatchObject({ hay: true, fecha: "domingo 21 de febrero de 2027", estado: "confirmada por la organización" });
    expect(r.citas[0]).toMatchObject({ tipo: "ficha", url: expect.stringMatching(/^https:\/\//) });
  });

  it("los avituallamientos, con su tabla (la hace el código)", () => {
    const r = datoDeLaPrueba(D, "avituallamientos");
    expect(r.tabla?.columnas).toEqual(["Tramo", "Km", "Qué dan"]);
    expect(r.tabla?.filas.some((f) => f[2]!.includes("geles"))).toBe(true);
  });

  it("lo que no está, «hay: false», sin cita ni tabla", () => {
    const r = datoDeLaPrueba(D, "recorrido_natacion");
    expect(r).toEqual({ paraElModelo: { hay: false, motivo: expect.any(String) }, citas: [], tabla: null });
  });

  it("fuenteDe: la del dato, la de un hijo o la web oficial", () => {
    const c = { fuentes: { "recorrido.bici.perfil": "https://a.es/bici", fecha: "https://a.es/fecha" }, web_oficial: "https://a.es", guia_atleta_url: null };
    expect(fuenteDe(c, ["fecha"])).toBe("https://a.es/fecha");
    expect(fuenteDe(c, ["recorrido.bici"])).toBe("https://a.es/bici");
    expect(fuenteDe(c, ["cortes"])).toBe("https://a.es");
  });
});

describe("cerca_de", () => {
  it("supermercados que abren el día de la carrera cerca de la salida: el cerrado fuera, el dudoso «sin horario»", () => {
    const r = cercaDe(D, { tipo: "supermercado", desde: "salida", max_km: 1.5, abierto: { dia: "dia_carrera" } });
    const m = r.paraElModelo as { lugares: Array<{ nombre: string; ese_dia: string }>; cerrados_ese_dia: number; sin_horario: number; dia: string };
    expect(m.dia).toBe("domingo 21 de febrero de 2027");
    expect(m.lugares.map((l) => [l.nombre, l.ese_dia])).toEqual([
      ["Supermercado de muestra Sur", "09:00–15:00"],
      ["Supermercado de muestra Triana", "sin horario"],
    ]);
    expect(m.cerrados_ese_dia).toBe(1);
    expect(m.sin_horario).toBe(1);
    expect(r.citas).toEqual([{ tipo: "osm", texto: ATRIBUCION_OSM, url: "https://www.openstreetmap.org/copyright" }]);
    expect(r.tabla?.columnas).toEqual(["Nombre", "Distancia", "domingo 21 de febrero"]);
  });

  it("el día antes a una hora: el que cierra a esa hora no sale", () => {
    const r = cercaDe(D, { tipo: "supermercado", desde: "salida", max_km: 1.5, abierto: { dia: "dia_antes", hora: "21:45" } });
    const nombres = (r.paraElModelo.lugares as Array<{ nombre: string }>).map((l) => l.nombre);
    expect(nombres).toEqual(["Supermercado de muestra Triana"]);
    expect(r.paraElModelo).toMatchObject({ dia: "sábado 20 de febrero de 2027", cerrados_ese_dia: 2 });
    // La hora la pidió el modelo: vuelve como eco, no como dato.
    expect(r.paraElModelo).not.toHaveProperty("hora");
    expect(r.eco).toEqual({ radio: "1,5 km", hora: "21:45" });
  });

  it("hoteles a menos de 1 km de la meta, medidos desde la meta, con estrellas", () => {
    const r = cercaDe(D, { tipo: "hotel", desde: "meta", max_km: 1 });
    const esperado = (lat: number, lon: number) => fmtDistancia(distanciaHaversineM(META_DE_MUESTRA, { lat, lon }));
    expect(r.tabla).toEqual({
      titulo: "Hoteles a menos de 1 km de la meta (Paseo de las Delicias)",
      columnas: ["Nombre", "Distancia", "Estrellas"],
      filas: [
        ["Hotel de muestra Meta", esperado(37.3751, -5.9894), "★★★★"],
        ["Hostal de muestra Parque", esperado(37.3769, -5.9905), "★★"],
      ],
    });
  });

  it("sin la salida situada: las filas medidas desde la salida valen tal cual", () => {
    const d: DatosDelChat = { ...D, carrera: { ...D.carrera, logistica: { ...D.carrera.logistica, salida: { lugar: "Avenida", lat: null, lon: null } } } };
    const r = cercaDe(d, { tipo: "farmacia" });
    expect(r.paraElModelo).toMatchObject({ medido_desde: "la salida (Avenida)", emergencias: "En una emergencia, llama al 112." });
    expect((r.paraElModelo.lugares as Array<{ distancia: string }>)[0]!.distancia).toBe("170 m");
  });

  it("sin salida ni filas desde ella: desde la sede, y lo dice", () => {
    const d: DatosDelChat = { ...D, carrera: { ...D.carrera, logistica: null }, entorno: D.entorno.map((l) => ({ ...l, referencia: "sede" as const })) };
    expect(cercaDe(d, { tipo: "hotel", max_km: 5 }).paraElModelo.medido_desde).toBe("el centro de Sevilla (no tenemos situada la salida)");
  });

  it("radio y límite con tope; lo que no conoce, «hay: false»", () => {
    const r = cercaDe(D, { tipo: "hotel", desde: "salida", max_km: 500, limite: 50 });
    expect(r.eco?.radio).toBe("10 km");
    expect(r.paraElModelo).not.toHaveProperty("radio");
    // Sin radio pedido, el de por defecto es del código: sí es dato.
    expect(cercaDe(D, { tipo: "hotel" }).paraElModelo.radio).toBe("3 km");
    expect(cercaDe(D, { tipo: "hotel", desde: "la catedral" }).paraElModelo.hay).toBe(false);
    expect(ESQUEMAS_DE_ENTRADA.cerca_de.safeParse({ tipo: "bar" }).success).toBe(false);
    expect(cercaDe(D, { tipo: "hotel", abierto: { dia: "el finde" } }).paraElModelo.hay).toBe(false);
    expect(cercaDe(D, { tipo: "estacion" })).toMatchObject({ citas: [], tabla: null, paraElModelo: { hay: false } });
  });

  it("al modelo no le llegan coordenadas, identificadores ni enlaces", () => {
    const r = cercaDe(D, { tipo: "hotel", desde: "salida", max_km: 5 });
    const visto = JSON.stringify(r.paraElModelo);
    expect(visto).not.toMatch(/37\.3|5\.98|https?:|osm|node/);
    expect(textoAplanado(r.paraElModelo)).not.toContain(String(SALIDA_DE_MUESTRA.lat));
  });
});

describe("cifra_del_informe", () => {
  it("hidratos y bandas, con su regla y su grado; nunca litros ni mg por hora", () => {
    const h = cifraDelInforme(D, "hidratos");
    expect(h.paraElModelo.en_carrera).toMatch(/g\/h$/);
    expect(h.citas[0]).toMatchObject({ tipo: "regla", texto: expect.stringMatching(/^Regla R1 del informe · evidencia /) });
    const b = cifraDelInforme(D, "bandas");
    expect(b.paraElModelo.hidratacion).toMatch(/^banda (baja|moderada|alta)$/);
    expect(JSON.stringify(b.paraElModelo)).not.toMatch(/\bml\b|mg\/h|L\/h/);
    expect(b.citas.map((c) => c.texto.split(" ")[1])).toEqual(["H1", "H2"]);
  });

  it("el calendario como tabla, sin la cafeína", () => {
    const r = cifraDelInforme(D, "calendario");
    expect(r.tabla?.columnas).toEqual(["Día", "Fecha", "Qué toca"]);
    expect(r.tabla!.filas.at(-1)![0]).toBe("D-0");
    expect(JSON.stringify(r)).not.toMatch(/cafe[ií]na/i);
  });

  it("el ritmo: la meta es el rango del plan (ya con su margen, sin un «±» aparte), no lo que falla una predicción (QA 2-dic y 4-dic)", () => {
    const r = cifraDelInforme(D, "ritmo").paraElModelo;
    const t = D.cifras!.plan!.ritmo.tiempo_s!;
    expect(r.tiempo_previsto).toBe(fmtTiempoFinal(t));
    expect(r).not.toHaveProperty("margen");
    expect(r.tiempo_previsto).not.toBe(r.error_de_cualquier_prediccion);
  });

  it("sin informe hecho, nada", () => {
    expect(cifraDelInforme({ ...D, cifras: null }, "ritmo").paraElModelo.hay).toBe(false);
  });
});

describe("logistica", () => {
  it("el dorsal con su tabla y su URL; la consigna con la de fuentes", () => {
    const r = logisticaDeLaCarrera(D, "dorsal");
    expect(r.tabla?.filas).toEqual([
      ["viernes 19 de febrero de 2027", "10:00–20:00"],
      ["sábado 20 de febrero de 2027", "10:00–20:00"],
    ]);
    expect(r.citas[0]).toEqual({ tipo: "ficha", texto: "zurichmaratonsevilla.es", url: "https://www.zurichmaratonsevilla.es/recogida-dorsal" });
    expect(logisticaDeLaCarrera(D, "consigna")).toMatchObject({ paraElModelo: { cierra_a_las: "07:45" }, citas: [{ url: "https://www.zurichmaratonsevilla.es/guia-del-corredor" }] });
    expect(logisticaDeLaCarrera(D, "transporte").paraElModelo.hay).toBe(false);
    expect(logisticaDeLaCarrera({ ...D, carrera: { ...D.carrera, logistica: null } }, "dorsal").paraElModelo.hay).toBe(false);
  });

  it("un día con solo «hasta» o solo «desde» dice esa hora (Santa Pola, 24 de enero: «hasta 09:00»)", () => {
    const l = D.carrera.logistica!;
    const d: DatosDelChat = {
      ...D,
      carrera: {
        ...D.carrera,
        logistica: { ...l, dorsal: { ...l.dorsal!, dias: [{ fecha: "2027-01-23", desde: "10:00", hasta: null }, { fecha: "2027-01-24", desde: null, hasta: "09:00" }] } },
      },
    };
    const r = logisticaDeLaCarrera(d, "dorsal");
    expect(r.tabla?.filas.map((f) => f[1])).toEqual(["desde 10:00", "hasta 09:00"]);
    expect(r.paraElModelo.dias).toEqual(["sábado 23 de enero de 2027: desde 10:00", "domingo 24 de enero de 2027: hasta 09:00"]);
  });
});

describe("el eco: lo que pidió el modelo va aparte de los datos", () => {
  it("el modelo lee los datos y, aparte, lo que pidió (sin que cuente como dato)", () => {
    const r = cercaDe(D, { tipo: "supermercado", desde: "salida", max_km: 1.5, abierto: { dia: "2027-02-21", hora: "10:30" } });
    expect(r.eco).toEqual({ radio: "1,5 km", dia: "domingo 21 de febrero de 2027", hora: "10:30" });
    expect(r.paraElModelo).not.toHaveProperty("radio");
    expect(r.paraElModelo).not.toHaveProperty("dia");
    expect(loQueLeeElModelo(r)).toEqual({ ...r.paraElModelo, lo_que_pediste: r.eco });
    // Sin eco, el modelo lee lo mismo que el validador.
    const sinEco = cercaDe(D, { tipo: "hotel" });
    expect(loQueLeeElModelo(sinEco)).toEqual(sinEco.paraElModelo);
  });

  it("un sitio que no encuentra no repite lo que escribió el modelo", () => {
    const r = cercaDe(D, { tipo: "hotel", desde: "Hotel 500 ml" });
    expect(r.paraElModelo).toEqual({ hay: false, motivo: "no encuentro ese sitio" });
    expect(JSON.stringify(loQueLeeElModelo(r))).not.toContain("500");
  });
});

describe("dato_de_la_prueba: el texto literal del organizador no va al modelo", () => {
  const literal = "El tiempo máximo para completar la prueba será de 6 horas desde el disparo de salida.";
  const conTextos: DatosDelChat = {
    ...D,
    carrera: {
      ...D.carrera,
      cortes: { resumen: "6 h desde la salida", textos_oficiales: [literal], url: "https://ejemplo.es/reglamento", nota: null },
      avituallamientos: D.carrera.avituallamientos ? { ...D.carrera.avituallamientos, textos_oficiales: [literal] } : null,
    },
  };

  it("los cortes: el resumen (sus cifras) y la URL, sí; los textos oficiales, no", () => {
    const r = datoDeLaPrueba(conTextos, "cortes");
    expect(r.paraElModelo).toMatchObject({ hay: true, resumen: "6 h desde la salida" });
    expect(r.citas).toEqual([{ tipo: "ficha", texto: "ejemplo.es", url: "https://ejemplo.es/reglamento" }]);
    expect(JSON.stringify(r.paraElModelo)).not.toContain("disparo");
  });

  it("solo textos oficiales, sin resumen: dice que la organización los publica y enlaza, sin copiarlos", () => {
    const d: DatosDelChat = { ...conTextos, carrera: { ...conTextos.carrera, cortes: { ...conTextos.carrera.cortes!, resumen: null } } };
    const r = datoDeLaPrueba(d, "cortes");
    expect(r.paraElModelo.hay).toBe(true);
    expect(JSON.stringify(r.paraElModelo)).not.toContain("disparo");
    expect(r.citas[0]!.url).toBe("https://ejemplo.es/reglamento");
  });

  it("ningún campo le pasa al modelo un texto oficial", () => {
    for (const campo of CAMPOS_DE_LA_PRUEBA) expect(JSON.stringify(datoDeLaPrueba(conTextos, campo).paraElModelo)).not.toContain("disparo");
  });
});

describe("los esquemas de entrada (lista blanca)", () => {
  it("los textos que escribe el modelo tienen un largo máximo (lo guardado en `herramientas` no pasa del CHECK)", () => {
    const cerca = ESQUEMAS_DE_ENTRADA.cerca_de;
    expect(cerca.safeParse({ tipo: "hotel", desde: "Hotel de muestra Meta" }).success).toBe(true);
    for (const dia of ["dia_carrera", "dia_antes", "2027-02-21"]) expect(cerca.safeParse({ tipo: "hotel", abierto: { dia, hora: "08:30" } }).success).toBe(true);
    expect(cerca.safeParse({ tipo: "hotel", desde: "x".repeat(LARGO_MAXIMO_DESDE + 1) }).success).toBe(false);
    expect(cerca.safeParse({ tipo: "hotel", desde: "x".repeat(40_000) }).success).toBe(false);
    expect(cerca.safeParse({ tipo: "hotel", abierto: { dia: "x".repeat(13) } }).success).toBe(false);
    expect(cerca.safeParse({ tipo: "hotel", abierto: { dia: "dia_carrera", hora: "x".repeat(6) } }).success).toBe(false);
  });

  it("solo los campos y claves conocidos", () => {
    expect(ESQUEMAS_DE_ENTRADA.dato_de_la_prueba.safeParse({ campo: "fecha" }).success).toBe(true);
    expect(ESQUEMAS_DE_ENTRADA.dato_de_la_prueba.safeParse({ campo: "normativa_texto" }).success).toBe(false);
    expect(ESQUEMAS_DE_ENTRADA.cifra_del_informe.safeParse({ clave: "cafeina" }).success).toBe(false);
    expect(ESQUEMAS_DE_ENTRADA.logistica.safeParse({ clave: "consigna" }).success).toBe(true);
    expect(ejecutar(D, "logistica", { clave: "cajones" }).paraElModelo).toMatchObject({ cierran_a_las: "08:15" });
  });
});

// Batería de ataques del 28-nov: una cita del chat solo enlaza a https (el
// `fuentes` del catálogo no tenía CHECK y la respuesta en vivo no filtraba).
describe("ataques: las citas solo enlazan a https", () => {
  it.each(["javascript:alert(1)", "http://phishing.example/oficial", "data:text/html,hola", "//evil.example", "https://"])(
    "«%s» no sale como enlace",
    (malo) => {
      const d = { ...D, carrera: { ...D.carrera, fuentes: { fecha: malo, cortes: malo }, web_oficial: malo, guia_atleta_url: null } } as typeof D;
      for (const r of [datoDeLaPrueba(d, "fecha"), datoDeLaPrueba(d, "cortes")]) {
        for (const c of r.citas) expect(c.url).toBeNull();
      }
    },
  );

  it("una https buena sigue saliendo", () => {
    const d = { ...D, carrera: { ...D.carrera, fuentes: { fecha: "https://organizacion.example/fecha" } } } as typeof D;
    expect(datoDeLaPrueba(d, "fecha").citas[0]).toMatchObject({ url: "https://organizacion.example/fecha", texto: "organizacion.example" });
  });
});

/*
 * LAS TOMAS (NUTRICION-TOMAS §7): `cifra_del_informe("tomas")`. La IA no ve
 * NINGÚN nombre ni la entrada libre (`tomasParaLaIA`); la tabla del atleta sí.
 */
describe("cifra_del_informe · tomas", () => {
  const DT = datosDeMuestra(undefined, { conTomas: true });
  const t = (DT.cifras!.plan as PlanDelInforme).tomas;

  it("cuándo, en qué km y qué: con su regla TM y la R11 (lleva cafeína)", () => {
    const r = cifraDelInforme(DT, "tomas");
    expect(r.paraElModelo).toMatchObject({ hay: true, del_informe: true, estado: "hay tomas" });
    const [tramo] = r.paraElModelo.tramos as Array<{ tomas: Array<Record<string, string>>; banda: string; con_lo_que_llevas: string }>;
    expect(tramo!.tomas).toHaveLength(t.tramos[0]!.tomas.length);
    // 6-dic: tras la toma de antes de la salida (cuenta en la banda), la primera, al puesto de agua del km 7,5.
    expect(t.previa).toMatchObject({ min_antes: 10, g: 25, cafeina_mg: 0 });
    expect(tramo!.tomas[0]).toMatchObject({ km: "7,5", tiempo: "0:40 de carrera", que: "gel", de: "lo llevas tú", hidratos: "25 g" });
    expect(tramo!.tomas.find((x) => x.cafeina)).toMatchObject({ que: "gel con cafeína", cafeina: "50 mg" });
    // P13 (dueño, 29-nov): en la segunda mitad su gel con cafeína va antes que el del puesto (aunque sea el suyo):
    // desde el 45 % del tiempo (6-dic, km 19) van los de cafeína en el 20, 25 y 30, 3 × 50 mg, y el puesto en el 35.
    expect(tramo!.tomas.filter((x) => x.de === "del puesto (es el tuyo)").map((x) => x.km)).toEqual(["35"]);
    expect(tramo!.tomas.filter((x) => x.cafeina).map((x) => x.km)).toEqual(["20", "25", "30"]);
    expect(r.paraElModelo.cafeina).toEqual({ en_tus_tomas: "150 mg", desde_el_km: "19" });
    expect(r.citas.map((c) => c.texto)).toEqual([expect.stringContaining("Regla TM"), expect.stringContaining("Regla R11")]);
  });

  it("la IA no ve nombres, marcas, la entrada libre ni el texto oficial; la tabla, sí", () => {
    const conLibre = datosDeMuestra(undefined, { conTomas: true });
    const plan = conLibre.cifras!.plan as PlanDelInforme;
    plan.tomas = { ...plan.tomas, productos: plan.tomas.productos.map((p, i) => (i === 0 ? { ...p, origen: "libre", producto_id: null, marca: null, nombre: "Juan 666555444" } : p)) };
    const r = cifraDelInforme(conLibre, "tomas");
    const loQueVe = JSON.stringify(loQueLeeElModelo(r)) + JSON.stringify(loQueLeeElModelo(datoDeLaPrueba(conLibre, "avituallamientos")));
    for (const prohibido of ["Gel de muestra", "Marca de muestra", "Juan", "666555444", "gel de naranja de muestra", "ejemplo.org", "00000000-0000"]) {
      expect(loQueVe, prohibido).not.toContain(prohibido);
    }
    expect(r.tabla!.filas.map((f) => f[2]).join(" ")).toContain("Marca de muestra · Gel de muestra Cafeína");
    expect(r.tabla!.filas[0]![2]).toBe("Tu gel · Juan 666555444. Antes de la salida, con agua que lleves.");
  });

  it("lo que da la carrera, con la frase neutra: «cuenta como toma» si es el que usa; si no, «sigue con el tuyo»", () => {
    const [c] = cifraDelInforme(DT, "tomas").paraElModelo.lo_que_da_la_carrera as Array<Record<string, unknown>>;
    expect(c).toMatchObject({ km: ["20", "25", "30", "35", "40"], que: "gel", hidratos: "25 g", para_ti: "Es el que usas: cuenta como toma" });
    const ajeno = { ...DT, cifras: { ...DT.cifras!, plan: { ...(DT.cifras!.plan as PlanDelInforme), tomas: { ...t, carrera: t.carrera.map((x) => ({ ...x, estado: "da_menos" as const, cuenta: false })) } } } };
    const [otro] = cifraDelInforme(ajeno, "tomas").paraElModelo.lo_que_da_la_carrera as Array<Record<string, unknown>>;
    expect(otro).toMatchObject({ para_ti: "No cuenta en tu plan: no lo has probado en tus entrenos → sigue con el tuyo" });
  });

  it("cada cifra que ve la IA sale de las tomas (ni el tope de cafeína ni la dosis de antes de la salida)", () => {
    const plan = DT.cifras!.plan as PlanDelInforme;
    // La de antes de la salida (50 mg) coincide con la de cada gel de la muestra: se le da una cifra que no sale de ninguna toma.
    const conAntes = { ...DT, cifras: { ...DT.cifras!, plan: { ...plan, cafeina: { ...plan.cafeina, antes_mg_max: 77 } } } };
    const visto = JSON.stringify(cifraDelInforme(conAntes, "tomas").paraElModelo);
    expect(visto).not.toContain(`${plan.cafeina.mg_max_toma} mg`);
    expect(visto).not.toContain("77 mg");
  });

  it("si el entrenador ocultó «Hidratos, bebida y sodio», no lo cuenta (aunque los días previos se vean)", () => {
    expect(ejecutar({ ...DT, ocultas: ["nutricion"] }, "cifra_del_informe", { clave: "tomas" }).paraElModelo.hay).toBe(false);
    expect(ejecutar({ ...DT, ocultas: ["dias_previos"] }, "cifra_del_informe", { clave: "tomas" }).paraElModelo.hay).toBe(true);
  });

  it("un informe sin tomas (de antes del 29-nov) o sin nada que repartir: «hay: false»", () => {
    expect(cifraDelInforme(D, "tomas").paraElModelo.hay).toBe(false);
    const sinPlan = { ...DT, cifras: { ...DT.cifras!, plan: { ...(DT.cifras!.plan as PlanDelInforme), tomas: undefined as never } } };
    expect(cifraDelInforme(sinPlan, "tomas").paraElModelo.hay).toBe(false);
  });

  it("la clave `tomas` está en la lista blanca", () => {
    expect(ESQUEMAS_DE_ENTRADA.cifra_del_informe.safeParse({ clave: "tomas" }).success).toBe(true);
  });
});

/*
 * LA TOMA DE ANTES DE LA SALIDA (D3, 6-dic) en el chat: la Media de Sevilla de 3 h pasada
 * por el motor (`filaDeSevilla`, la misma de las exportaciones) y una de menos de 90 min.
 */
describe("cifra_del_informe · tomas · la de antes de la salida", () => {
  const DT = datosDeMuestra(undefined, { conTomas: true });
  const con = (tiempo_min: number): DatosDelChat => ({ ...DT, cifras: { ...DT.cifras!, plan: filaDeSevilla(tiempo_min).cifras!.plan as PlanDelInforme } });

  it("Media de Sevilla (3 h): el modelo la ve con su minuto, sus gramos y «con agua que lleves»; sin nombres", () => {
    const r = cifraDelInforme(con(180), "tomas");
    expect(r.paraElModelo.antes_de_la_salida).toEqual({ cuando: "10 min antes de la salida", que: "gel", hidratos: "50 g", agua: "con agua que lleves" });
    expect(JSON.stringify(loQueLeeElModelo(r))).not.toContain("Gel 1");
    // Cuenta en lo que lleva: 4 geles (la previa y los km 5, 10 y 15) más la reserva.
    expect(r.paraElModelo.llevar).toEqual(expect.arrayContaining([expect.stringMatching(/× gel$/)]));
  });

  it("Media de Sevilla (3 h): la tabla la pone la primera, km 0, −0:10, con agua que lleves", () => {
    const { tabla } = cifraDelInforme(con(180), "tomas");
    expect(tabla!.filas[0]).toEqual(["0", "−0:10", "Tu gel · Marca · Gel 1. Antes de la salida, con agua que lleves.", "50 g", "—"]);
    expect(tabla!.filas.slice(1).map((f) => f[0])).toEqual(["5", "10", "15"]);
    expect(tabla!.filas.slice(1).some((f) => f[2]!.includes("Antes de la salida"))).toBe(false);
  });

  it("una carrera de menos de 90 min: sin toma de antes de la salida", () => {
    const r = cifraDelInforme(con(85), "tomas");
    expect(r.paraElModelo.antes_de_la_salida).toBeUndefined();
    expect(r.tabla!.filas.some((f) => f[1]!.startsWith("−") || f[2]!.includes("Antes de la salida"))).toBe(false);
  });
});
