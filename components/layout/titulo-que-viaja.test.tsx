import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { recordarTitulo, TituloEnEspera, tituloRecordado } from "./titulo-que-viaja";
import { nombreCompartido } from "./transiciones";

const pinta = (nombre: string) =>
  renderToStaticMarkup(
    <TituloEnEspera nombre={nombre} hueco={<i>hueco</i>}>
      {(texto) => <b>{texto}</b>}
    </TituloEnEspera>,
  );

describe("el título que viaja", () => {
  it("sin nada tocado (recargar, un enlace de fuera), el hueco: lo mismo que el servidor", () => {
    expect(pinta(nombreCompartido.ruta("a"))).toBe("<i>hueco</i>");
  });

  it("el esqueleto pinta el nombre de la fila que se tocó, y solo en su pantalla", () => {
    recordarTitulo(nombreCompartido.ruta("a"), "Vuelta a La Grajera");
    expect(pinta(nombreCompartido.ruta("a"))).toBe("<b>Vuelta a La Grajera</b>");
    expect(pinta(nombreCompartido.ruta("b"))).toBe("<i>hueco</i>");
    expect(tituloRecordado(nombreCompartido.segmento("a"))).toBeNull();
  });

  it("el mismo id en dos listas no comparte nombre", () => {
    const n = [nombreCompartido.ruta("a"), nombreCompartido.segmento("a"), nombreCompartido.carrera("a"), nombreCompartido.informe("a"), nombreCompartido.sesion("a")];
    expect(new Set(n).size).toBe(n.length);
  });
});
