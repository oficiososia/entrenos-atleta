import { describe, expect, it } from "vitest";

import { buscarFrasesProhibidas } from "../frases-prohibidas";
import { consultadaDe, guiaParaElCarrusel, mapaDelCarrusel, puestosDeAguaDe, ritmoDeLaGuia, salidaDe, svgDelMapa, textoPlano, tiempoDe, tramosDeLaGuia } from "./guia-para-el-carrusel";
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

  it("el recorte coge SIEMPRE el recorrido entero (línea y marcas), aunque a esa forma no quepa en el lienzo", () => {
    // Un recorrido alto (de 50 a 950) con SALIDA abajo, en un hueco apaisado: el lienzo (1000 × 1000) no da.
    const alto = `<svg viewBox="0 0 1000 1000" aria-label="Mapa del recorrido a pie"><rect x="0" y="0" width="1000" height="1000" fill="#eee"></rect><path data-pieza="tramo" d="M500 50L500 950" stroke="#121a26"></path><circle cx="520" cy="960" r="12" fill="#121a26"></circle><g><rect x="440" y="900" width="134" height="48" rx="24"></rect><text x="507" y="933" text-anchor="middle" font-size="26" font-weight="800">SALIDA</text></g></svg>`;
    for (const aspecto of [0.7, 1, 1.26, 2]) {
      const m = mapaDelCarrusel(alto, aspecto)!;
      const { x, y, ancho, alto: a } = m.caja;
      expect(ancho / a).toBeCloseTo(aspecto, 2);
      expect(y, `arriba, ${aspecto}`).toBeLessThanOrEqual(50 - 30);
      // La marca más baja (el punto, 972) dentro y con aire (el margen solo se recorta en el borde del lienzo).
      expect(y + a, `abajo, ${aspecto}`).toBeGreaterThanOrEqual(972 + 20);
      expect(x).toBeLessThanOrEqual(440 - 30);
      expect(x + ancho).toBeGreaterThanOrEqual(574 + 30 - 0.1);
    }
  });

  it("el mapa del 6-dic: la vista no empieza en 0, la línea va en trozos `linea` y los números de km (con halo, en 800) también caben", () => {
    const nuevo = `<svg viewBox="200 100 500 600" aria-label="Mapa del recorrido a pie"><rect x="200" y="100" width="500" height="600" fill="#eee"></rect><g><path d="M300 200L300 400" stroke="#fff"></path><path data-pieza="linea" d="M300 200L300 400" stroke="#e2b868"></path></g><g><path d="M300 400L600 600" stroke="#fff"></path><path data-pieza="linea" d="M300 400L600 600" stroke="#121a26"></path></g><g><line x1="290" y1="160" x2="310" y2="160" stroke="#121a26"></line><text x="300" y="130" text-anchor="middle" font-size="25" font-weight="800" fill="#121a26" stroke="#fff" stroke-width="5">9</text></g><text x="500" y="300" text-anchor="middle" font-size="20" font-weight="600" fill="#5b6270" stroke="#fff" stroke-width="4">TRIANA</text></svg>`;
    const m = mapaDelCarrusel(nuevo, 1)!;
    const { x, y, ancho, alto } = m.caja;
    // La línea entera (de 300,200 a 600,600) y el «9» de arriba (su texto, hasta y = 130 − 25), con margen.
    expect(x).toBeLessThanOrEqual(300 - 30);
    expect(x + ancho).toBeGreaterThanOrEqual(600 + 30 - 0.1);
    expect(y).toBeLessThanOrEqual(105);
    expect(y + alto).toBeGreaterThanOrEqual(600 + 30 - 0.1);
    // El barrio no manda en el recorte, pero sale en los textos.
    expect(m.textos.map((t) => t.texto)).toEqual(expect.arrayContaining(["9", "TRIANA"]));
  });

  it("una guía sin esas piezas: todo vacío o null, nunca inventado", () => {
    const g = guiaParaElCarrusel("<html><body><p>Otra cosa</p></body></html>", 1.25);
    expect(g).toEqual({ mapa: null, tramos: [], puestosDeAgua: null, salida: null, consultada: null, tiempo: null });
  });
});

describe("los textos del carrusel", () => {
  const d = { clave: "media-sevilla", carrera: "Medio Maratón de Sevilla", ciudad: "Sevilla", fecha: "2026-12-13", entrenador: "Borja Langarica Gines" };

  it("la diapositiva de la ruta: 1.png…4.png; lo demás, null", () => {
    expect([1, 2, 3, 4].map((n) => diapositivaDe(`${n}.png`))).toEqual([1, 2, 3, 4]);
    for (const s of ["0.png", "5.png", "1.jpg", "1", "01.png", "1.png.png"]) expect(diapositivaDe(s), s).toBeNull();
  });

  it("la portada (7-dic): «la guía definitiva», para quién y «Gratis»; sin Valencia ni cifras", () => {
    const t = textosDelCarrusel(d, null).portada;
    expect(t).toEqual({ titulo: "La guía definitiva de la Media de Sevilla", paraQuien: "Si corres el domingo 13, necesitas esto", sello: "Gratis" });
    expect(textosDelCarrusel({ ...d, clave: "otra", fecha: null }, null).portada).toEqual({
      titulo: "La guía definitiva de Medio Maratón de Sevilla",
      paraQuien: "Si corres esta carrera, necesitas esto",
      sello: "Gratis",
    });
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
    expect(t.enlace.titulo).toBe("Comenta SEVILLA y te paso la guía");
    expect(t.enlace.palabra).toBe("SEVILLA");
    // Sin campaña, sin palabra: al enlace de la bio.
    expect(textosDelCarrusel({ ...d, clave: "otra" }, null).enlace).toMatchObject({ titulo: "El enlace, en mi bio", palabra: null });
    expect(t.enlace.filas[0]!.texto).toBe("el tiempo del día, los 4 puestos de agua, tu mañana hora a hora y en PDF");
  });

  it("en calma (un tramo flojo ±0 %): «Poco viento: ritmo parejo…», y nada de «1 tramos»", () => {
    const t = textosDelCarrusel(d, guiaParaElCarrusel(HTML_PAREJO, 1.25));
    expect(t.gancho).toBe("Tu ritmo para Sevilla según el tiempo del domingo");
    expect(t.ritmo).toBe("parejo");
    expect(t.sinViento).toBe("Poco viento: ritmo parejo de principio a fin");
    expect(t.tiempo?.consulta).toBe("Previsión del 6 de diciembre: la actualizo antes de la carrera");
  });

  it("todo flojo pero con cuestas: «N tramos según el desnivel»", () => {
    const html = HTML.replace(/<tbody>[\s\S]*<\/tbody>/, `<tbody>${fila("0–10", "+1 %", "flojo", "+2 %")}${fila("10–21,1", "-1 %", "flojo", "−2 %")}</tbody>`);
    const t = textosDelCarrusel(d, guiaParaElCarrusel(html, 1.25));
    expect(t.sinViento).toBe("Poco viento: el ritmo solo cambia con el desnivel");
  });

  it("la apertura: el gancho de la campaña, tres cifras con fuente; sin campaña, el genérico", () => {
    const t = textosDelCarrusel(d, null).apertura;
    expect(t.gancho).toBe("Después de Valencia, toca Sevilla");
    expect(t.datos).toHaveLength(3);
    for (const x of t.datos) expect(x.fuente).toMatch(/\d{4}$/);
// Del día a día y sin maratón (el dueño, 6-dic): de media maratón, o «deportistas» si el estudio no es de corredores.
    expect(t.datos.every((x) => /media maratón|deportistas/.test(x.texto) && !/maratón/.test(x.texto.replace("media maratón", "")))).toBe(true);
    expect(textosDelCarrusel({ ...d, clave: "otra" }, null).apertura.gancho).toBe("Sevilla: que no se te escape nada");
  });

  it("sin guía: sin cifras inventadas, sin franja del tiempo ni línea del viento", () => {
    const t = textosDelCarrusel(d, null);
    expect(t.gancho).toBe("Tu ritmo para Sevilla según el tiempo del domingo");
    expect(t.tiempo).toBeNull();
    expect(t.creditoDelTiempo).toBeNull();
    expect(t.sinViento).toBeNull();
    expect(t.enlace.filas[0]!.texto).toBe("el tiempo, los puestos de agua, tu mañana hora a hora y en PDF");
  });

  it("nada de revisión, ni de títulos sanitarios, ni frases prohibidas del informe", () => {
    for (const g of [guiaParaElCarrusel(HTML, 1.25), guiaParaElCarrusel(HTML_PAREJO, 1.25), null]) {
      const t = textosDelCarrusel(d, g);
      const todo = [t.portada.titulo, t.portada.paraQuien, t.portada.sello, t.gancho, t.sinViento ?? "", ...(t.tiempo?.cifras ?? []).map((c) => `${c.cifra} ${c.rotulo}`), t.tiempo?.consulta ?? "", t.creditoDelTiempo ?? "", t.apertura.gancho, t.apertura.entradilla, ...t.apertura.datos.map((x) => `${x.cifra} ${x.texto} ${x.fuente}`), t.apertura.remate, t.enlace.titulo, ...t.enlace.filas.map((f) => `${f.rotulo} ${f.texto}`), t.enlace.pie].join("\n");
      // «Comenta» solo en el título de la 4 (7-dic, el dueño: «Comenta SEVILLA y te paso la guía»).
      expect(todo.replace(t.enlace.titulo, "")).not.toMatch(/comenta/i);
      expect(todo).not.toMatch(/(^|[^p])revis|supervis|validad|aprobad|nutricionista|dietista|médic|doctor/i);
      expect(todo).not.toMatch(/cajón|cajones|oleada/i);
      expect(buscarFrasesProhibidas(todo, { hayCarga: false, hayPrevision: true })).toEqual([]);
    }
  });
});
