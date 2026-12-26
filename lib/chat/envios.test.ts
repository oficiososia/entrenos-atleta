import { describe, expect, it } from "vitest";

import { enviosALaVista, reducirEnvios, type AccionDeEnvio, type Envio } from "./envios";

type C = { texto: string };
const aplicar = (acciones: AccionDeEnvio<C>[], desde: Envio<C>[] = []) => acciones.reduce<Envio<C>[]>((e, a) => reducirEnvios(e, a), desde);
const encolar = (clave: string, texto = "Hola"): AccionDeEnvio<C> => ({ tipo: "encolar", clave, contenido: { texto }, creadoEn: "2026-12-23T09:00:00Z" });

describe("la bandeja de salida", () => {
  it("lo que se manda aparece al momento como «enviando»", () => {
    const [e] = aplicar([encolar("k1")]);
    expect(e).toMatchObject({ clave: "k1", estado: "enviando", contenido: { texto: "Hola" }, idServidor: null, error: null, intentos: 1 });
  });

  it("al aceptarlo el servidor pasa a enviado y guarda su id", () => {
    const [e] = aplicar([encolar("k1"), { tipo: "enviado", clave: "k1", id: "srv-1" }]);
    expect(e).toMatchObject({ estado: "enviado", idServidor: "srv-1" });
  });

  it("si falla se queda con su texto y dice por qué", () => {
    const [e] = aplicar([encolar("k1", "No pierdas esto"), { tipo: "fallo", clave: "k1", error: "Sin conexión" }]);
    expect(e).toMatchObject({ estado: "fallo", error: "Sin conexión", contenido: { texto: "No pierdas esto" } });
  });

  it("reintentar vuelve a «enviando» con el mismo texto y la misma clave", () => {
    const [e] = aplicar([encolar("k1", "No pierdas esto"), { tipo: "fallo", clave: "k1", error: "x" }, { tipo: "reintentar", clave: "k1" }]);
    expect(e).toMatchObject({ clave: "k1", estado: "enviando", error: null, intentos: 2, contenido: { texto: "No pierdas esto" } });
  });

  it("reintentar no toca uno que está enviando o ya enviado", () => {
    const enviando = aplicar([encolar("k1"), { tipo: "reintentar", clave: "k1" }]);
    expect(enviando[0].intentos).toBe(1);
    const enviado = aplicar([encolar("k1"), { tipo: "enviado", clave: "k1", id: "s" }, { tipo: "reintentar", clave: "k1" }]);
    expect(enviado[0].estado).toBe("enviado");
  });

  it("un fallo que llega tarde no estropea uno ya enviado", () => {
    const [e] = aplicar([encolar("k1"), { tipo: "enviado", clave: "k1", id: "s" }, { tipo: "fallo", clave: "k1", error: "tarde" }]);
    expect(e).toMatchObject({ estado: "enviado", error: null });
  });

  it("encolar dos veces la misma clave no duplica; el orden es el de escritura", () => {
    const envios = aplicar([encolar("k1"), encolar("k2", "Dos"), encolar("k1")]);
    expect(envios.map((e) => e.clave)).toEqual(["k1", "k2"]);
  });

  it("descartar lo quita", () => {
    expect(aplicar([encolar("k1"), { tipo: "descartar", clave: "k1" }])).toEqual([]);
  });

  it("deja de pintarse desde la bandeja cuando el mensaje de verdad ya está en el hilo", () => {
    const envios = aplicar([encolar("k1"), encolar("k2"), encolar("k3"), { tipo: "enviado", clave: "k1", id: "s1" }, { tipo: "enviado", clave: "k2", id: "s2" }, { tipo: "fallo", clave: "k3", error: "x" }]);
    expect(enviosALaVista(envios, new Set(["s1"])).map((e) => e.clave)).toEqual(["k2", "k3"]);
    expect(enviosALaVista(envios, new Set()).map((e) => e.clave)).toEqual(["k1", "k2", "k3"]);
  });
});
