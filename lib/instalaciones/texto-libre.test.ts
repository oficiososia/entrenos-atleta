import { describe, expect, it } from "vitest";

import { parsearEquipamiento } from "./texto-libre";
import { etiquetaVaso, ordenarParaElAtleta, vasosDeNado, type Instalacion } from "./tipos";

/**
 * Todas las cadenas de este fichero están COPIADAS del censo de
 * polideportivos del Ayuntamiento de Madrid (dataset 200186, leído el
 * 2026-08-13), erratas incluidas. No hay ni un caso inventado: el parser se
 * escribió después de medir el formato real, y estos tests son la medida.
 */

const ALCANTARA =
  "Clases y escuelas deportivas Pre-infantiles: matronatación. " +
  "Equipamientos Superficie total de las instalaciones: 3.725 metros cuadrados. " +
  "Unidades deportivas cubiertas: piscina (vaso de 25 metros y vaso de enseñanza), " +
  "sala ciclo, 5 salas multiusos, sauna y spa. " +
  "Unidades deportivas al aire libre: piscina recreo. Acceso controlado.";

describe("parsearEquipamiento — vasos", () => {
  it("saca el vaso de nado y descarta el de enseñanza", () => {
    const { vasos } = parsearEquipamiento(ALCANTARA);
    const nado = vasos.filter((v) => v.uso === "nado");

    expect(nado).toHaveLength(1);
    expect(nado[0].largoM).toBe(25);
    expect(nado[0].cubierto).toBe(true);
    expect(vasos.some((v) => v.uso === "ensenanza")).toBe(true);
  });

  it("no cuenta la piscina de recreo del exterior como nadable", () => {
    const { vasos } = parsearEquipamiento(ALCANTARA);
    const recreo = vasos.find((v) => v.uso === "recreo");

    expect(recreo).toBeDefined();
    expect(recreo?.cubierto).toBe(false);
  });

  it("coge los dos vasos cuando el centro tiene 50 y 25", () => {
    const { vasos } = parsearEquipamiento(
      "Unidades deportivas cubiertas: pabellón, piscina (vaso de 50 metros y " +
        "vaso de 25 metros), sala de artes marciales.",
    );
    const largos = vasos.filter((v) => v.uso === "nado").map((v) => v.largoM);

    expect(largos).toEqual([50, 25]);
  });

  it("cuenta la cantidad cuando el censo dice «2 vasos de 50 m»", () => {
    const { vasos } = parsearEquipamiento(
      "Unidades deportivas al aire libre: piscina (2 vasos de 50 m y vaso infantil).",
    );
    const nado = vasos.filter((v) => v.uso === "nado");

    expect(nado).toHaveLength(1);
    expect(nado[0].cantidad).toBe(2);
    expect(nado[0].largoM).toBe(50);
    expect(nado[0].cubierto).toBe(false);
  });

  it("acepta el vaso de 46 m, que existe y sirve para nadar", () => {
    const { vasos } = parsearEquipamiento("piscina (vaso de 46 metros)");
    expect(vasos[0]).toMatchObject({ largoM: 46, uso: "nado" });
  });

  it("marca «infantil» y «chapoteo» como no nadables aunque midan", () => {
    const { vasos } = parsearEquipamiento(
      "piscina (vaso de recreo y vaso infantil chapoteo)",
    );
    expect(vasos.every((v) => v.uso !== "nado")).toBe(true);
  });
});

describe("parsearEquipamiento — erratas reales del censo", () => {
  it("«25 my vaso» (falta el espacio) sigue dando 25 m", () => {
    const { vasos } = parsearEquipamiento("piscina (vaso de 25 my vaso de enseñanza)");
    const nado = vasos.filter((v) => v.uso === "nado");

    expect(nado).toHaveLength(1);
    expect(nado[0].largoM).toBe(25);
  });

  it("«enseñanaza» se clasifica como enseñanza, no como vaso de nado", () => {
    const { vasos } = parsearEquipamiento("piscina (vaso de 25 m y vaso de enseñanaza)");

    expect(vasos.filter((v) => v.uso === "nado")).toHaveLength(1);
    expect(vasos.some((v) => v.uso === "ensenanza")).toBe(true);
  });
});

describe("parsearEquipamiento — la medida cuelga de «piscina», no de «vaso»", () => {
  it("Moscardó: «2 piscinas de 25 metros y 1 vaso de enseñanza»", () => {
    const { vasos } = parsearEquipamiento(
      "Unidades deportivas cubiertas: 2 piscinas de 25 metros y 1 vaso de " +
        "enseñanza, sala de fisio-hidroterapia, 2 pabellones.",
    );
    const nado = vasos.filter((v) => v.uso === "nado");

    expect(nado).toHaveLength(1);
    expect(nado[0]).toMatchObject({ largoM: 25, cantidad: 2 });
    expect(vasos.some((v) => v.uso === "ensenanza")).toBe(true);
  });

  it("Mistral: dimensiones «25x25 metros» dan un vaso de 25", () => {
    const { vasos } = parsearEquipamiento(
      "Unidades deportivas al aire libre: piscina polivalente (25x25 metros).",
    );
    expect(vasos.filter((v) => v.uso === "nado")).toMatchObject([{ largoM: 25 }]);
  });

  it("«49 metros cuadrados» es superficie y NO puede leerse como largo", () => {
    const { vasos } = parsearEquipamiento(
      "Unidades deportivas al aire libre: piscina polivalente (25x25 metros) y " +
        "piscina infantil (49 metros cuadrados).",
    );

    expect(vasos.some((v) => v.largoM === 49)).toBe(false);
    expect(vasos.filter((v) => v.uso === "nado")).toHaveLength(1);
  });

  it("no cuenta dos veces cuando la piscina ya desglosa sus vasos", () => {
    const { vasos } = parsearEquipamiento(
      "Unidades deportivas cubiertas: piscina cubierta (vaso de 25 m y vaso de enseñanza).",
    );
    expect(vasos.filter((v) => v.largoM === 25)).toHaveLength(1);
  });
});

describe("parsearEquipamiento — piscina sin desglose", () => {
  it("distingue «hay piscina, medida desconocida» de «no hay piscina»", () => {
    const conPiscina = parsearEquipamiento(
      "Unidades deportivas cubiertas: piscina climatizada, pabellón.",
    );
    const sinPiscina = parsearEquipamiento(
      "Unidades deportivas cubiertas: pabellón, sala multiusos.",
    );

    expect(conPiscina.vasos).toHaveLength(1);
    expect(conPiscina.vasos[0].largoM).toBeNull();
    expect(sinPiscina.vasos).toHaveLength(0);
  });
});

describe("parsearEquipamiento — acceso", () => {
  it("«Acceso controlado» es de pago", () => {
    expect(parsearEquipamiento(ALCANTARA).acceso).toBe("pago");
  });

  it("«Acceso libre» de las instalaciones básicas es libre", () => {
    expect(
      parsearEquipamiento("Circuito de vida Pista de patinaje Acceso libre.").acceso,
    ).toBe("libre");
  });

  it("sin mención, desconocido — nunca se adivina gratis", () => {
    expect(parsearEquipamiento("Pabellón y sala multiusos.").acceso).toBe("desconocido");
    expect(parsearEquipamiento(null).acceso).toBe("desconocido");
  });
});

describe("etiquetaVaso", () => {
  function instalacionCon(equipamiento: string): Instalacion {
    return {
      id: "test",
      tipo: "piscina",
      nombre: "Test",
      lat: 0,
      lon: 0,
      distanciaM: 0,
      acceso: "desconocido",
      web: null,
      telefono: null,
      horario: null,
      vasos: parsearEquipamiento(equipamiento).vasos,
      superficie: null,
      calles: null,
      fuentes: [],
    };
  }

  it("enseña el vaso más largo, que es el que manda para prescribir", () => {
    expect(
      etiquetaVaso(instalacionCon("piscina (vaso de 50 metros y vaso de 25 metros)")),
    ).toBe("50 m");
  });

  it("dice cuántos son cuando hay más de uno", () => {
    expect(etiquetaVaso(instalacionCon("piscina (2 vasos de 50 m)"))).toBe(
      "50 m · 2 vasos",
    );
  });

  it("devuelve null —no cadena vacía— cuando solo hay enseñanza", () => {
    const inst = instalacionCon("piscina (vaso de enseñanza y vaso infantil)");
    expect(vasosDeNado(inst)).toHaveLength(0);
    expect(etiquetaVaso(inst)).toBeNull();
  });

  describe("ordenarParaElAtleta", () => {
    function piscina(nombre: string | null, distanciaM: number, equipamiento: string) {
      return { ...instalacionCon(equipamiento), nombre, distanciaM, id: `${nombre}-${distanciaM}` };
    }

    it("la piscina con vaso medido gana a la anónima más cercana", () => {
      // El caso REAL de la primera prueba en vivo (Sol, 5 km): dos piscinas
      // sin nombre a 567 y 666 m tapaban una de 25 m a 2,8 km.
      const anonimaCerca = piscina(null, 567, "piscina");
      const conVasoLejos = piscina("CDM Alcántara", 2818, "piscina (vaso de 25 metros)");
      const sinMedidaMedia = piscina("Centro MaNá", 2189, "piscina");

      const orden = ordenarParaElAtleta([anonimaCerca, sinMedidaMedia, conVasoLejos]);
      expect(orden.map((i) => i.nombre)).toEqual(["CDM Alcántara", "Centro MaNá", null]);
    });

    it("a igualdad de utilidad, manda la distancia", () => {
      const lejos = piscina("A", 3000, "piscina (vaso de 25 m)");
      const cerca = piscina("B", 900, "piscina (vaso de 50 m)");
      expect(ordenarParaElAtleta([lejos, cerca]).map((i) => i.nombre)).toEqual(["B", "A"]);
    });

    it("no muta el array que recibe", () => {
      const entrada = [piscina("A", 3000, "piscina"), piscina("B", 900, "piscina")];
      ordenarParaElAtleta(entrada);
      expect(entrada.map((i) => i.nombre)).toEqual(["A", "B"]);
    });
  });
});
