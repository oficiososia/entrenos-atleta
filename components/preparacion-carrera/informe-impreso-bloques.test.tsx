import { isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { BloqueEntorno, BloqueLogistica, DatosDeLaLuz } from "@/components/preparacion-carrera/informe-impreso-bloques";
import { datosDeMuestra } from "@/lib/preparacion-carrera/chat-de-muestra";
import type { EntornoDelInforme } from "@/lib/preparacion-carrera/entorno-del-informe";
import type { LuzDeLaCarrera } from "@/lib/preparacion-carrera/luz";
import { fotoDeLaCarrera, type FotoDeLaCarrera } from "@/lib/preparacion-carrera/modelo";

/** Las claves repetidas entre hermanos de un árbol de elementos (lo que React avisa en el navegador). */
function clavesRepetidas(nodo: ReactNode): string[] {
  const fuera: string[] = [];
  const recorrer = (n: unknown) => {
    if (Array.isArray(n)) {
      const claves = n.filter(isValidElement).map((e) => e.key).filter((k): k is string => k !== null);
      fuera.push(...claves.filter((k, i) => claves.indexOf(k) !== i));
      n.forEach(recorrer);
    } else if (isValidElement(n)) {
      for (const v of Object.values(n.props as Record<string, unknown>)) recorrer(v);
    } else if (n && typeof n === "object" && !Array.isArray(n)) {
      // Las filas de la tabla son objetos con nodos dentro (`donde`, `cuando`).
      for (const v of Object.values(n as Record<string, unknown>)) if (isValidElement(v) || Array.isArray(v)) recorrer(v);
    }
  };
  recorrer(nodo);
  return fuera;
}

const D = datosDeMuestra();
const base = fotoDeLaCarrera(D.carrera);

/** Zaragoza y Castellón publican dos tramos el mismo día; Santa Pola, «hasta 09:00» el 24 de enero. */
const conDias = (dias: Array<{ fecha: string; desde: string | null; hasta: string | null }>): FotoDeLaCarrera => ({
  ...base,
  logistica: { ...base.logistica, dorsal: { lugar: "Pabellón", direccion: null, dias, url: "https://ejemplo.es/dorsal" } },
});

describe("BloqueLogistica", () => {
  it("dos tramos el mismo día no repiten la clave", () => {
    const carrera = conDias([
      { fecha: "2027-04-17", desde: "10:00", hasta: "14:00" },
      { fecha: "2027-04-17", desde: "17:00", hasta: "20:00" },
    ]);
    expect(clavesRepetidas(BloqueLogistica({ carrera, entorno: null, secciones: null }))).toEqual([]);
    const html = renderToStaticMarkup(<BloqueLogistica carrera={carrera} entorno={null} secciones={null} />);
    expect(html).toContain("10:00–14:00");
    expect(html).toContain("17:00–20:00");
  });

  it("un día con solo «hasta» o solo «desde» dice esa hora, no «sin horario publicado»", () => {
    const html = renderToStaticMarkup(
      <BloqueLogistica
        carrera={conDias([
          { fecha: "2027-01-23", desde: "10:00", hasta: null },
          { fecha: "2027-01-24", desde: null, hasta: "09:00" },
        ])}
        entorno={null}
        secciones={null}
      />,
    );
    expect(html).toContain("desde 10:00");
    expect(html).toContain("hasta 09:00");
    expect(html).not.toContain("sin horario publicado");
  });
});

describe("la columna de distancia", () => {
  const lugar = D.entorno.find((l) => l.tipo === "hotel")!;
  const entorno = (referencia: EntornoDelInforme["referencia"]): EntornoDelInforme => ({
    fecha: "2027-02-21",
    referencia,
    lugares: [
      { ...lugar, referencia: "salida" },
      { ...lugar, nombre: "Otro hotel", osm: "node/2", referencia: "sede" },
    ],
  });

  it("con una referencia «mixta» (un informe viejo) la cabecera no dice «A la salida» y cada fila dice desde dónde", () => {
    const html = renderToStaticMarkup(<BloqueEntorno entorno={entorno("mixta")} fecha="2027-02-21" triatlon={false} conDondeEntrenar={false} secciones={null} />);
    expect(html).not.toContain("A la salida");
    expect(html).toContain(">Distancia<");
    expect(html).toContain("desde la sede");
    expect(html).toContain("desde la salida");
  });

  it("desde la salida o desde la sede, como siempre", () => {
    expect(renderToStaticMarkup(<BloqueEntorno entorno={entorno("salida")} fecha={null} triatlon={false} conDondeEntrenar={false} secciones={null} />)).toContain("A la salida");
    expect(renderToStaticMarkup(<BloqueEntorno entorno={entorno("sede")} fecha={null} triatlon={false} conDondeEntrenar={false} secciones={null} />)).toContain("A la sede");
  });
});

describe("DatosDeLaLuz", () => {
  const luz: LuzDeLaCarrera = {
    zona: "Europe/Madrid",
    amanecer: "07:52",
    puesta: "19:20",
    diferencia_peninsula_min: null,
    salida_antes_del_amanecer: true,
    llegada_desde: "22:00",
    llegada_hasta: null,
    llegada_despues_de_la_puesta: true,
    punto: "sede",
  };

  it("un IRONMAN que acaba pasada la medianoche: «desde 22:00 · de noche»", () => {
    expect(renderToStaticMarkup(<DatosDeLaLuz luz={luz} />)).toContain("desde 22:00 · de noche");
  });
});
