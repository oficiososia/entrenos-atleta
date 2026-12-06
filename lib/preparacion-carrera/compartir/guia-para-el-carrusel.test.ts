import { describe, expect, it } from "vitest";

import { buscarFrasesProhibidas } from "../frases-prohibidas";
import { consultadaDe, guiaParaElCarrusel, mapaDelCarrusel, puestosDeAguaDe, salidaDe, svgDelMapa, textoPlano, tramosDeLaGuia } from "./guia-para-el-carrusel";
import { diapositivaDe, textosDelCarrusel } from "./textos-del-carrusel";

const celda = (t: string) => `<td style="padding:3px 6px"><span style="display:inline-block"></span>${t}</td>`;
const fila = (km: string, pend: string, viento: string, ritmo: string) => `<tr>${celda(km)}${celda(pend)}${celda(viento)}${celda(ritmo)}</tr>`;

/** Un trozo de la guía publicada con su misma forma (`guia.html` de la Media de Sevilla, 4-dic). */
const MAPA = `<svg viewBox="0 0 1000 1000" role="img" aria-label="Mapa del recorrido a pie" style="display:block;font-family:inherit"><rect x="0" y="0" width="1000" height="1000" fill="rgb(242,243,240)"></rect><path data-pieza="tramo" d="M400 300L500 300" stroke="#9a9ea6" stroke-width="12"></path><path data-pieza="tramo" d="M500 300L500 500" stroke="#b4532a" stroke-width="12"></path><text x="740" y="535" text-anchor="middle" font-size="20" font-weight="600" fill="#5b6270" stroke="#fff" stroke-width="4">NERVI&#211;N</text><g><circle cx="450" cy="280" r="19" fill="#fff"></circle><text x="450" y="287" text-anchor="middle" font-size="19" font-weight="800" fill="#121a26">5</text></g><g data-pieza="corte"><line x1="500" y1="290" x2="500" y2="310" stroke="#121a26"></line></g><g data-pieza="tramo-etiqueta"><line x1="500" y1="400" x2="560" y2="420" stroke="#b4532a"></line><circle cx="500" cy="400" r="6" fill="#b4532a"></circle><rect x="560" y="400" width="71" height="56" rx="28" fill="#fff" stroke="#b4532a" stroke-width="3.5"></rect><text x="595.5" y="440" text-anchor="middle" font-size="34" font-weight="800" fill="#121a26"><tspan fill="#b4532a">↓7</tspan></text></g></svg>`;
const HTML = `<html><head><style>.x{color:red}</style></head><body>
<div><span>Salida</span><strong>09:00</strong></div>
<div><strong>4</strong><span>puestos de agua</span></div>
<p class="tiempo-cuando">Para las horas de carrera, a 10 días (consultada el 3 de diciembre)</p>
<div class="mapa-tramo">${MAPA}</div>
<table><thead><tr><th>km</th><th>pendiente</th><th>viento</th><th>ritmo frente a tu media</th></tr></thead><tbody>
${fila("0–2,4", "+0,1 %", "lado 9", "±0 %")}${fila("2,4–5,3", "0 %", "cara 7", "+2 %")}${fila("13,6–14,8", "-0,9 %", "flojo", "−6 %")}${fila("20–21,1", "-0,1 %", "a favor 7", "−1 %")}
</tbody></table><p>La forma de un esfuerzo parejo.</p></body></html>`;

describe("lo que el carrusel lee de la guía publicada", () => {
  it("las cifras: tramos, puestos de agua, salida y el día de la previsión", () => {
    const plano = textoPlano(HTML);
    expect(tramosDeLaGuia(plano)).toEqual([
      { km: "0–2,4", viento: "lado", kmh: 9, ritmo: "±0 %" },
      { km: "2,4–5,3", viento: "cara", kmh: 7, ritmo: "+2 %" },
      { km: "13,6–14,8", viento: "flojo", kmh: null, ritmo: "−6 %" },
      { km: "20–21,1", viento: "favor", kmh: 7, ritmo: "−1 %" },
    ]);
    expect(puestosDeAguaDe(plano)).toBe(4);
    expect(salidaDe(plano)).toBe("09:00");
    expect(consultadaDe(plano)).toBe("3 de diciembre");
  });

  it("el mapa: sin textos, recortado a la forma pedida, con sus textos aparte (y la píldora del viento)", () => {
    const svg = svgDelMapa(HTML);
    expect(svg).not.toBeNull();
    const m = mapaDelCarrusel(svg!, 1.25)!;
    expect(m.svg).not.toMatch(/<text/);
    expect(m.svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="/);
    expect(m.svg).not.toMatch(/font-family/);
    // La caja de la etiqueta de tramo sale del SVG; la raya y su punto se quedan.
    expect(m.svg).not.toMatch(/width="71"/);
    expect(m.svg).toMatch(/x1="500" y1="400"/);
    expect(m.caja.ancho / m.caja.alto).toBeCloseTo(1.25, 2);
    expect(m.caja.x).toBeGreaterThanOrEqual(0);
    expect(m.caja.y).toBeGreaterThanOrEqual(0);
    const textos = Object.fromEntries(m.textos.map((t) => [t.texto, t]));
    expect(textos["NERVIÓN"]).toMatchObject({ halo: true, letra: 20, pildora: null });
    expect(textos["5"]).toMatchObject({ x: 450, y: 287, halo: false, peso: 800 });
    expect(textos["↓7"]).toMatchObject({ x: 595.5, y: 428, pildora: { color: "#b4532a" } });
  });

  it("una guía sin esas piezas: todo vacío o null, nunca inventado", () => {
    const g = guiaParaElCarrusel("<html><body><p>Otra cosa</p></body></html>", 1.25);
    expect(g).toEqual({ mapa: null, tramos: [], puestosDeAgua: null, salida: null, consultada: null });
  });
});

describe("los textos del carrusel", () => {
  const d = { carrera: "Medio Maratón de Sevilla", ciudad: "Sevilla", fecha: "2026-12-13", entrenador: "Borja Langarica Gines" };

  it("la diapositiva de la ruta: 1.png…4.png; lo demás, null", () => {
    expect([1, 2, 3, 4].map((n) => diapositivaDe(`${n}.png`))).toEqual([1, 2, 3, 4]);
    for (const s of ["0.png", "5.png", "1.jpg", "1", "01.png", "1.png.png"]) expect(diapositivaDe(s), s).toBeNull();
  });

  it("el gancho, la nota del viento y el cierre, con los datos de la guía", () => {
    const t = textosDelCarrusel(d, guiaParaElCarrusel(HTML, 1.25));
    expect(t.gancho).toBe("Tu ritmo km a km para Sevilla según el viento del domingo");
    expect(t.notaDelViento).toBe("Viento de la previsión consultada el 3 de diciembre: puede cambiar hasta el día de la carrera.");
    expect(t.guia.filas.map((f) => f.cifra)).toEqual(["4", "4", "09:00", "PDF"]);
    expect(`${t.cierre.comenta} ${t.cierre.palabra} ${t.cierre.resto}`).toBe("Comenta SEVILLA y te paso la guía");
  });

  it("sin guía: sin cifras inventadas ni nota del viento", () => {
    const t = textosDelCarrusel(d, null);
    expect(t.notaDelViento).toBeNull();
    expect(t.guia.filas.slice(0, 3).map((f) => f.cifra)).toEqual(["", "", ""]);
  });

  it("nada de revisión, ni de títulos sanitarios, ni frases prohibidas del informe", () => {
    for (const g of [guiaParaElCarrusel(HTML, 1.25), null]) {
      const t = textosDelCarrusel(d, g);
      const todo = [t.gancho, t.notaDelViento ?? "", t.guia.titulo, ...t.guia.filas.map((f) => `${f.cifra} ${f.texto}`), t.guia.pie, t.plan.titulo, t.plan.subtitulo, ...t.plan.filas, t.cierre.comenta, t.cierre.palabra, t.cierre.resto, t.cierre.detalle].join("\n");
      expect(todo).not.toMatch(/(^|[^p])revis|supervis|validad|aprobad|nutricionista|dietista|médic|doctor/i);
      expect(todo).not.toMatch(/cajón|cajones|oleada/i);
      expect(buscarFrasesProhibidas(todo, { hayCarga: false, hayPrevision: true })).toEqual([]);
    }
  });
});
