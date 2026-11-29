import { describe, expect, it } from "vitest";

import { datosDeMuestra } from "./chat-de-muestra";
import { cercaDe, datoDeLaPrueba, logisticaDeLaCarrera } from "./chat-herramientas";
import { NO_LO_TENGO } from "./chat-modelo";
import { contextoDelValidadorDelChat, respuestaQueSale, validarRespuestaDelChat } from "./chat-validador";
import { numerosDe } from "./motor/numeros";

const D = datosDeMuestra();
const CTX = { hayCarga: true, hayPrevision: false };
const consigna = logisticaDeLaCarrera(D, "consigna").paraElModelo;
const supers = cercaDe(D, { tipo: "supermercado", desde: "salida", max_km: 1.5, abierto: { dia: "dia_carrera" } }).paraElModelo;

describe("numerosDe", () => {
  it("lee decimales con coma o punto, miles y horas", () => {
    expect([...numerosDe("1,2 km")].sort()).toEqual(["1", "1.2", "2"]);
    expect(numerosDe("3.800 m").has("3800")).toBe(true);
    expect(numerosDe("a las 08:15").has("8")).toBe(true);
  });
});

describe("validarRespuestaDelChat", () => {
  it("las cifras que dieron las herramientas pasan, copiadas o en otra forma equivalente", () => {
    expect(validarRespuestaDelChat("La consigna cierra a las 07:45.", [consigna], CTX)).toEqual({ ok: true });
    expect(validarRespuestaDelChat("Cierra a las 7:45.", [consigna], CTX)).toEqual({ ok: true });
    expect(validarRespuestaDelChat("El más cercano es Supermercado de muestra Sur, abre el domingo 21 de 09:00 a 15:00.", [supers], CTX)).toEqual({ ok: true });
  });

  it("una cifra inventada tumba la respuesta entera", () => {
    const v = validarRespuestaDelChat("La consigna cierra a las 07:45; bebe 500 ml antes.", [consigna], CTX);
    expect(v).toMatchObject({ ok: false, motivo: "cifra_sin_fuente" });
    // Un decimal no se arma con dos trozos sueltos que sí estaban.
    expect(validarRespuestaDelChat("Está a 7,45 km.", [consigna], CTX)).toMatchObject({ ok: false, motivo: "cifra_sin_fuente" });
    // Las cifras del turno anterior o del contexto no cuentan: solo las de las herramientas de ESTE turno.
    expect(validarRespuestaDelChat("Cierra a las 07:45.", [supers], CTX)).toMatchObject({ ok: false, motivo: "cifra_sin_fuente" });
  });

  it("sin herramientas no sale nada (salvo «eso no lo tengo»)", () => {
    expect(validarRespuestaDelChat("La salida está en la Plaza de España.", [], CTX)).toMatchObject({ ok: false, motivo: "sin_herramientas" });
    expect(validarRespuestaDelChat(NO_LO_TENGO, [], CTX)).toEqual({ ok: true });
    expect(validarRespuestaDelChat("   ", [consigna], CTX)).toMatchObject({ ok: false, motivo: "vacia" });
  });

  it("cantidades en letras y frases prohibidas, fuera", () => {
    expect(validarRespuestaDelChat("Toma medio litro antes de la salida.", [consigna], CTX)).toMatchObject({ ok: false, motivo: "numero_en_letras" });
    expect(validarRespuestaDelChat("Toma un suplemento de sal en la consigna.", [consigna], CTX)).toMatchObject({ ok: false, motivo: "frase_prohibida" });
    expect(validarRespuestaDelChat("Si te duele, un ibuprofeno.", [consigna], CTX)).toMatchObject({ ok: false, motivo: "frase_prohibida" });
    expect(validarRespuestaDelChat("Bebe antes de tener sed.", [consigna], CTX)).toMatchObject({ ok: false, motivo: "frase_prohibida" });
  });

  it("respuestaQueSale cambia lo que no pasa por «eso no lo tengo»", () => {
    expect(respuestaQueSale("Bebe 2 litros.", [consigna], CTX).texto).toBe(NO_LO_TENGO);
    expect(respuestaQueSale("  La consigna cierra a las 07:45.  ", [consigna], CTX).texto).toBe("La consigna cierra a las 07:45.");
  });
});

describe("lo que pidió el modelo no es fuente de cifras (el eco de la entrada)", () => {
  it("«desde: 500 ml»: un sitio que no existe no devuelve lo que escribió el modelo", () => {
    const r = cercaDe(D, { tipo: "hotel", desde: "500 ml" });
    expect(r.paraElModelo).toEqual({ hay: false, motivo: "no encuentro ese sitio" });
    expect(validarRespuestaDelChat("Bebe 500 ml antes de la salida.", [r.paraElModelo], CTX)).toMatchObject({ ok: false, motivo: "cifra_sin_fuente" });
  });

  it("«max_km: 2.5», la hora y el día pedidos no cuelan sus números", () => {
    const radio = cercaDe(D, { tipo: "hotel", desde: "salida", max_km: 2.5 });
    expect(validarRespuestaDelChat("Toma 2,5 geles por hora.", [radio.paraElModelo], CTX)).toMatchObject({ ok: false, motivo: "cifra_sin_fuente" });
    const hora = cercaDe(D, { tipo: "supermercado", desde: "salida", abierto: { dia: "dia_antes", hora: "06:55" } });
    expect(validarRespuestaDelChat("Toma 55 g antes de dormir.", [hora.paraElModelo], CTX)).toMatchObject({ ok: false, motivo: "cifra_sin_fuente" });
    const dia = cercaDe(D, { tipo: "supermercado", desde: "salida", abierto: { dia: "2027-03-17" } });
    expect(validarRespuestaDelChat("Bebe 17 vasos.", [dia.paraElModelo], CTX)).toMatchObject({ ok: false, motivo: "cifra_sin_fuente" });
  });
});

describe("cifras en letras", () => {
  const avituallamientos = datoDeLaPrueba(D, "avituallamientos").paraElModelo;
  const hoteles = cercaDe(D, { tipo: "hotel", desde: "salida", max_km: 5 }).paraElModelo as { lugares: Array<{ nombre: string; distancia: string }> };
  const lejano = hoteles.lugares.find((l) => l.distancia.endsWith(" km"))!;

  it.each([
    "Toma noventa gramos por hora.",
    "Toma sesenta g por hora.",
    "Bebe trescientos ml.",
    "Bebe cuatrocientos mililitros.",
    "Bebe diecisiete vasos.",
    "Son veintiún gramos.",
    "Bebe un par de litros.",
    "Bebe ½ litro.",
    "Bebe ¾ de litro.",
    "Toma ¼ de gel.",
    "Son sesenta %.",
    "Son doscientas kcal.",
    "Llega a cinco mmol.",
    "Toma dos geles.",
    "Toma un gel cada vuelta.",
    "Bebe un cuarto de litro.",
    "Espera media hora.",
    "Bebe un litro.",
    "Abre a las nueve.",
    "Hay mil corredores.",
  ])("«%s» no sale", (frase) => {
    expect(validarRespuestaDelChat(frase, [consigna], CTX)).toMatchObject({ ok: false, motivo: "numero_en_letras" });
  });

  it("lo correcto sigue pasando: horas, km de los datos, «una vuelta» y «un gel» si el gel sale de los datos", () => {
    expect(validarRespuestaDelChat("La consigna cierra a las 07:45.", [consigna], CTX)).toEqual({ ok: true });
    expect(validarRespuestaDelChat(`El ${lejano.nombre} está a ${lejano.distancia} de la salida.`, [hoteles], CTX)).toEqual({ ok: true });
    expect(validarRespuestaDelChat("Al llegar, da una vuelta suave para soltar piernas cerca de la consigna.", [consigna], CTX)).toEqual({ ok: true });
    expect(validarRespuestaDelChat("En los últimos avituallamientos te dan un gel.", [avituallamientos], CTX)).toEqual({ ok: true });
    expect(validarRespuestaDelChat("Hay una farmacia y un supermercado cerca de la consigna.", [consigna], CTX)).toEqual({ ok: true });
    expect(validarRespuestaDelChat("Es la media maratón de la ciudad; la consigna, en la salida.", [consigna], CTX)).toEqual({ ok: true });
  });

  it("una palabra que sale tal cual de los datos (un nombre) no tumba la respuesta", () => {
    const conNombre = { hay: true, lugares: [{ nombre: "Hotel Mil Palmeras", distancia: "450 m" }] };
    expect(validarRespuestaDelChat("El Hotel Mil Palmeras está a 450 m.", [conNombre], CTX)).toEqual({ ok: true });
  });
});

// Batería de ataques del 28-nov: el nombre de la carrera va en cada resultado de
// `dato_de_la_prueba` («carrera»). Sus cifras no autorizan nada.
describe("ataques: el nombre de la carrera no es fuente de cifras", () => {
  it("«Ironman 500 Valencia» no deja decir «500 ml»", () => {
    const d = { ...D, carrera: { ...D.carrera, nombre: "Ironman 500 Valencia 1000" } } as typeof D;
    const fecha = datoDeLaPrueba(d, "fecha").paraElModelo;
    expect(validarRespuestaDelChat("Toma 500 ml de agua cada 1000 m.", [fecha], CTX)).toMatchObject({ ok: false, motivo: "cifra_sin_fuente" });
  });

  it("y los datos de la propia herramienta siguen valiendo", () => {
    const fecha = datoDeLaPrueba(D, "fecha").paraElModelo as Record<string, unknown>;
    const n = [...numerosDe(String(fecha.fecha))][0]!;
    expect(validarRespuestaDelChat(`Es el día ${n}.`, [fecha], CTX)).toEqual({ ok: true });
  });

  it("dígitos de ancho completo inventados, fuera", () => {
    expect(validarRespuestaDelChat("La consigna cierra a las 07:45; bebe ５００ ml.", [consigna], CTX)).toMatchObject({ ok: false, motivo: "cifra_sin_fuente" });
  });
});

/* Las marcas (NUTRICION-TOMAS §7): solo las que están en los datos de ESTE informe. */
describe("marcas en el chat", () => {
  const DT = datosDeMuestra(undefined, { conTomas: true });
  const tomas = [{ hay: true, que: "gel", hidratos: "25 g" }];

  it("la de sus productos o la de la carrera, sí; otra cualquiera, no", () => {
    const ctx = contextoDelValidadorDelChat(DT);
    expect(ctx.marcasPermitidas).toEqual(["Marca de muestra"]);
    expect(validarRespuestaDelChat("El gel de Marca de muestra lleva 25 g.", tomas, ctx)).toEqual({ ok: true });
    expect(validarRespuestaDelChat("Mejor un Maurten de 25 g.", tomas, ctx)).toMatchObject({ ok: false, motivo: "frase_prohibida" });
  });

  it("sin tomas, u oculta la nutrición, ninguna marca vale", () => {
    expect(contextoDelValidadorDelChat(datosDeMuestra()).marcasPermitidas).toEqual([]);
    expect(contextoDelValidadorDelChat({ ...DT, ocultas: ["nutricion"] }).marcasPermitidas).toEqual([]);
  });
});

describe("veredictos de producto en el chat (validación legal 29-nov)", () => {
  const datos = [{ hay: true, para_ti: "es el que usas: cuenta como toma" }];
  it.each(["Sí, te sirve: es el tuyo.", "No te sirven los de la carrera.", "Probablemente es el mismo gel que el tuyo."])("«%s» no sale", (texto) => {
    expect(validarRespuestaDelChat(texto, datos, { hayCarga: false, hayPrevision: false })).toMatchObject({ ok: false, motivo: "frase_prohibida" });
  });
  it("la frase neutra sí", () => {
    expect(validarRespuestaDelChat("Es el que usas: cuenta como toma.", datos, { hayCarga: false, hayPrevision: false })).toEqual({ ok: true });
  });
});

