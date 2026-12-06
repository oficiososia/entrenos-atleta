import { describe, expect, it } from "vitest";

import { buscarFrasesProhibidas } from "../frases-prohibidas";
import { consultadaDe, esquinaLibre, guiaParaElCarrusel, mapaDelCarrusel, puestosDeAguaDe, ritmoDeLaGuia, salidaDe, sinTextosBajoElCartel, svgDelMapa, textoPlano, tiempoDe, tramosDeLaGuia } from "./guia-para-el-carrusel";
import { diapositivaDe, textosDelCarrusel } from "./textos-del-carrusel";

const celda = (t: string) => `<td style="padding:3px 6px"><span style="display:inline-block"></span>${t}</td>`;
const fila = (km: string, pend: string, viento: string, ritmo: string) => `<tr>${celda(km)}${celda(pend)}${celda(viento)}${celda(ritmo)}</tr>`;

/** Un trozo de la guía publicada con su misma forma (`guia.html` de la Media de Sevilla, 4-dic). */
const MAPA = `<svg viewBox="0 0 1000 1000" role="img" aria-label="Mapa del recorrido a pie" style="display:block;font-family:inherit"><rect x="0" y="0" width="1000" height="1000" fill="rgb(242,243,240)"></rect><path data-pieza="tramo" d="M400 300L500 300" stroke="#9a9ea6" stroke-width="12"></path><path data-pieza="tramo" d="M500 300L500 500" stroke="#b4532a" stroke-width="12"></path><text x="740" y="535" text-anchor="middle" font-size="20" font-weight="600" fill="#5b6270" stroke="#fff" stroke-width="4">NERVI&#211;N</text><g><circle cx="450" cy="280" r="19" fill="#fff"></circle><text x="450" y="287" text-anchor="middle" font-size="19" font-weight="800" fill="#121a26">5</text></g><g data-pieza="corte"><line x1="500" y1="290" x2="500" y2="310" stroke="#121a26"></line></g><g data-pieza="tramo-etiqueta"><line x1="500" y1="400" x2="560" y2="420" stroke="#b4532a"></line><circle cx="500" cy="400" r="6" fill="#b4532a"></circle><rect x="560" y="400" width="71" height="56" rx="28" fill="#fff" stroke="#b4532a" stroke-width="3.5"></rect><text x="595.5" y="440" text-anchor="middle" font-size="34" font-weight="800" fill="#121a26"><tspan fill="#b4532a">↓7</tspan></text></g></svg>`;
const HTML = `<html><head><style>.x{color:red}</style></head><body>
<div><span>Salida</span><strong>09:00</strong></div>
<div><strong>4</strong><span>puestos de agua</span></div>
<span class="tiempo-etiqueta">Previsión</span><p class="tiempo-cuando">Para las horas de carrera, a 10 días (consultada el 3 de diciembre)</p>
<div><strong>7,2–13,2 °C</strong><span>aire</span></div><div><strong>9 km/h</strong><span>viento</span></div><div><strong>81 %</strong><span>humedad</span></div><div><strong>Bajo</strong><span>calor para correr</span></div>
<p>«Calor para correr» junta aire, humedad, sol y viento en una sola escala.</p>
<figure><figcaption>Hora a hora</figcaption><p>Entre paréntesis, las rachas; la flecha, hacia dónde sopla. Sin lluvia prevista en esas horas.</p></figure>
<p>Datos: Open-Meteo.com (https://open-meteo.com/) · CC BY 4.0</p>
<div class="mapa-tramo">${MAPA}</div>
<table><thead><tr><th>km</th><th>pendiente</th><th>viento</th><th>ritmo frente a tu media</th></tr></thead><tbody>
${fila("0–2,4", "+0,1 %", "lado 9", "±0 %")}${fila("2,4–5,3", "0 %", "cara 7", "+2 %")}${fila("13,6–14,8", "-0,9 %", "flojo", "−6 %")}${fila("20–21,1", "-0,1 %", "a favor 7", "−1 %")}
</tbody></table><p>La forma de un esfuerzo parejo.</p></body></html>`;

/** La guía republicada el 6-dic: poco viento, un solo tramo «flojo ±0 %». */
const HTML_PAREJO = HTML.replace("3 de diciembre", "6 de diciembre")
  .replace(/<tbody>[\s\S]*<\/tbody>/, `<tbody>${fila("0–21,1", "0 %", "flojo", "±0 %")}</tbody>`)
  .replace(/<tspan fill="#b4532a">↓7<\/tspan>/, "±0 %");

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
    expect(tiempoDe(plano)).toEqual({ aire: "7,2–13,2 °C", viento: "9 km/h", lluvia: false, openMeteo: true });
  });

  it("el tiempo: lluvia si la tabla la lleva; sin «Previsión» (clima típico), null", () => {
    const conLluvia = textoPlano(HTML.replace("Sin lluvia prevista en esas horas.", "La lluvia es la de la hora anterior."));
    expect(tiempoDe(conLluvia)?.lluvia).toBe(true);
    const tipico = textoPlano(HTML.replace(">Previsión<", ">Clima típico del mes<").replace(" (consultada el 3 de diciembre)", ""));
    expect(tiempoDe(tipico)).toBeNull();
    // Una cifra que no tiene la forma de la guía no se pinta: null, nunca otra.
    expect(tiempoDe(textoPlano(HTML.replace("9 km/h", "flojo")))?.viento).toBeNull();
  });

  it("cómo sale el ritmo: viento, desnivel o parejo", () => {
    const t = (viento: "flojo" | "cara", ritmo: string) => ({ km: "0–1", viento, kmh: null, ritmo });
    expect(ritmoDeLaGuia([])).toBeNull();
    expect(ritmoDeLaGuia([t("flojo", "±0 %")])).toBe("parejo");
    expect(ritmoDeLaGuia([t("flojo", "±0 %"), t("flojo", "±0 %")])).toBe("parejo");
    expect(ritmoDeLaGuia([t("flojo", "+1 %"), t("flojo", "−1 %")])).toBe("desnivel");
    expect(ritmoDeLaGuia([t("flojo", "±0 %"), t("cara", "+2 %")])).toBe("viento");
  });

  it("ritmo parejo: el mapa sale sin etiquetas de tramo (ni píldora ni raya)", () => {
    const g = guiaParaElCarrusel(HTML_PAREJO, 1.25);
    expect(g.tramos).toHaveLength(1);
    expect(g.mapa!.textos.some((x) => x.pildora)).toBe(false);
    expect(g.mapa!.svg).not.toMatch(/x1="500" y1="400"/);
    // Con viento, siguen.
    expect(guiaParaElCarrusel(HTML, 1.25).mapa!.textos.some((x) => x.pildora)).toBe(true);
  });

  it("el cartel va a una esquina que no pisa el recorrido, y fuera el barrio que tape", () => {
    const m = mapaDelCarrusel(svgDelMapa(HTML)!, 1.25)!;
    const tamano = { ancho: 0.3, alto: 0.25 };
    const esquina = esquinaLibre(m, tamano);
    // La línea va de (400,300) a (500,500): la esquina elegida no la toca.
    const { x, y, ancho, alto } = m.caja;
    const x0 = esquina.endsWith("izquierda") ? x : x + ancho * (1 - tamano.ancho);
    const y0 = esquina.startsWith("arriba") ? y : y + alto * (1 - tamano.alto);
    for (const [px, py] of [[400, 300], [450, 300], [500, 300], [500, 400], [500, 500]] as const) {
      expect(px >= x0 && px <= x0 + ancho * tamano.ancho && py >= y0 && py <= y0 + alto * tamano.alto, `${esquina} pisa ${px},${py}`).toBe(false);
    }
    // Un barrio entero en la esquina: se quita; lo que no es barrio, se queda.
    const barrio = { x: x + 10, y: y + 30, letra: 20, peso: 600, color: "#5b6270", halo: true, espaciado: 0, texto: "TRIANA", pildora: null };
    const conBarrio = { ...m, textos: [...m.textos, barrio] };
    expect(sinTextosBajoElCartel(conBarrio, "arriba-izquierda", tamano).textos).not.toContain(barrio);
    expect(sinTextosBajoElCartel(conBarrio, "abajo-derecha", tamano).textos).toContain(barrio);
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
    expect(g).toEqual({ mapa: null, tramos: [], puestosDeAgua: null, salida: null, consultada: null, tiempo: null });
  });
});

describe("los textos del carrusel", () => {
  const d = { carrera: "Medio Maratón de Sevilla", ciudad: "Sevilla", fecha: "2026-12-13", entrenador: "Borja Langarica Gines" };

  it("la diapositiva de la ruta: 1.png…4.png; lo demás, null", () => {
    expect([1, 2, 3, 4].map((n) => diapositivaDe(`${n}.png`))).toEqual([1, 2, 3, 4]);
    for (const s of ["0.png", "5.png", "1.jpg", "1", "01.png", "1.png.png"]) expect(diapositivaDe(s), s).toBeNull();
  });

  it("con viento que marca: el gancho del tiempo, la franja, la leyenda (no la línea) y «N tramos»", () => {
    const t = textosDelCarrusel(d, guiaParaElCarrusel(HTML, 1.25));
    expect(t.gancho).toBe("Tu ritmo para Sevilla según el tiempo del domingo");
    expect(t.ritmo).toBe("viento");
    expect(t.sinViento).toBeNull();
    expect(t.tiempo).toEqual({
      cifras: [
        { cifra: "7,2–13,2 °C", rotulo: "aire" },
        { cifra: "9 km/h", rotulo: "viento" },
        { cifra: "Sin lluvia", rotulo: "prevista" },
      ],
      consulta: "Previsión del 3 de diciembre: la actualizo antes de la carrera",
    });
    expect(t.creditoDelTiempo).toBe("Tiempo: Open-Meteo.com (CC BY 4.0).");
    expect(t.guia.filas.map((f) => f.cifra)).toEqual(["4", "4", "09:00", "PDF"]);
    expect(t.guia.filas[0]!.texto).toBe("tramos según el viento y el desnivel");
    expect(`${t.cierre.comenta} ${t.cierre.palabra} ${t.cierre.resto}`).toBe("Comenta SEVILLA y te paso la guía");
  });

  it("en calma (un tramo flojo ±0 %): «Poco viento: ritmo parejo…», y nada de «1 tramos»", () => {
    const t = textosDelCarrusel(d, guiaParaElCarrusel(HTML_PAREJO, 1.25));
    expect(t.gancho).toBe("Tu ritmo para Sevilla según el tiempo del domingo");
    expect(t.ritmo).toBe("parejo");
    expect(t.sinViento).toBe("Poco viento: ritmo parejo de principio a fin");
    expect(t.tiempo?.consulta).toBe("Previsión del 6 de diciembre: la actualizo antes de la carrera");
    expect(t.guia.filas[0]).toEqual({ cifra: "±0 %", texto: "ritmo parejo, y si el tiempo cambia te lo actualizo" });
    expect(t.guia.filas.map((f) => `${f.cifra} ${f.texto}`).join("\n")).not.toMatch(/\b1 tramos|viento/);
  });

  it("todo flojo pero con cuestas: «N tramos según el desnivel»", () => {
    const html = HTML.replace(/<tbody>[\s\S]*<\/tbody>/, `<tbody>${fila("0–10", "+1 %", "flojo", "+2 %")}${fila("10–21,1", "-1 %", "flojo", "−2 %")}</tbody>`);
    const t = textosDelCarrusel(d, guiaParaElCarrusel(html, 1.25));
    expect(t.sinViento).toBe("Poco viento: el ritmo solo cambia con el desnivel");
    expect(t.guia.filas[0]).toEqual({ cifra: "2", texto: "tramos según el desnivel" });
  });

  it("sin guía: sin cifras inventadas, sin franja del tiempo ni línea del viento", () => {
    const t = textosDelCarrusel(d, null);
    expect(t.gancho).toBe("Tu ritmo para Sevilla según el tiempo del domingo");
    expect(t.tiempo).toBeNull();
    expect(t.creditoDelTiempo).toBeNull();
    expect(t.sinViento).toBeNull();
    expect(t.guia.filas.slice(0, 3).map((f) => f.cifra)).toEqual(["", "", ""]);
  });

  it("nada de revisión, ni de títulos sanitarios, ni frases prohibidas del informe", () => {
    for (const g of [guiaParaElCarrusel(HTML, 1.25), guiaParaElCarrusel(HTML_PAREJO, 1.25), null]) {
      const t = textosDelCarrusel(d, g);
      const todo = [t.gancho, t.sinViento ?? "", ...(t.tiempo?.cifras ?? []).map((c) => `${c.cifra} ${c.rotulo}`), t.tiempo?.consulta ?? "", t.creditoDelTiempo ?? "", t.guia.titulo, ...t.guia.filas.map((f) => `${f.cifra} ${f.texto}`), t.guia.pie, t.plan.titulo, t.plan.subtitulo, ...t.plan.filas, t.cierre.comenta, t.cierre.palabra, t.cierre.resto, t.cierre.detalle].join("\n");
      expect(todo).not.toMatch(/(^|[^p])revis|supervis|validad|aprobad|nutricionista|dietista|médic|doctor/i);
      expect(todo).not.toMatch(/cajón|cajones|oleada/i);
      expect(buscarFrasesProhibidas(todo, { hayCarga: false, hayPrevision: true })).toEqual([]);
    }
  });
});
