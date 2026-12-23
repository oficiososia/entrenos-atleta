import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { FichaAjena } from "./ajena";

/**
 * LA ACTIVIDAD DE OTRA PERSONA — la vista que solo enseña lo que Grupo ya
 * comparte (`lib/grupo-social/privacidad.ts`): deporte, día, distancia y
 * tiempo. Hoy ninguna ruta la pinta (`/actividades/[id]` da un 404 con la
 * actividad de otra persona); esta prueba guarda su contrato para cuando haya
 * una lectura pensada para compañeros de grupo.
 */
describe("FichaAjena", () => {
  const pintar = () =>
    renderToStaticMarkup(
      <FichaAjena
        titulo="Ciclismo"
        disciplina="ciclismo"
        dia="14 de marzo"
        cifras={[
          { etiqueta: "Distancia", valor: "38,6", unidad: "km" },
          { etiqueta: "Tiempo", valor: "1:16", unidad: "h" },
        ]}
        volver={{ href: "/grupo", etiqueta: "Grupo" }}
      />,
    );

  it("enseña el deporte, el día, la distancia y el tiempo, y dice que es de otra persona", () => {
    const out = pintar();
    expect(out).toContain("data-ficha-ajena");
    expect(out).toContain("Ciclismo");
    expect(out).toContain("14 de marzo");
    expect(out).toContain("Distancia");
    expect(out).toContain("38,6");
    expect(out).toContain("Tiempo");
    expect(out).toContain("1:16");
    expect(out).toContain("Es de otra persona.");
    expect(out).toContain('href="/grupo"');
  });

  it("no tiene sitio para lo que Grupo no comparte: ni pulso, ni potencia, ni ritmo, ni mapa, ni gráficas, ni notas, ni menú", () => {
    const out = pintar();
    expect(out).not.toMatch(/ppm|Pulso|Potencia|Ritmo|TSS/);
    for (const pieza of ["mapa", "graficas", "menu", "recorrido", "segmentos", "hoja"]) {
      expect(out).not.toContain(`data-pieza="${pieza}"`);
    }
    expect(out).not.toContain("data-seccion");
    expect(out).not.toContain("<button");
  });
});
