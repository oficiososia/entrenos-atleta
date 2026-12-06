// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cargaDeHidratos, comidaPrevia, type BandasDeLaCalculadora } from "@/lib/preparacion-carrera/carga-de-hidratos";
import { datosDelInformePersonal } from "@/lib/preparacion-carrera/datos-del-informe-personal";
import { bandasDeLaCalculadora, filasSinTuPeso, TEXTOS_DE_LA_CALCULADORA, TEXTOS_DE_LA_CARGA } from "@/lib/preparacion-carrera/informe";
import { entradaDelPintorDeLaFila } from "@/lib/preparacion-carrera/informe-personal-de-la-fila";
import type { InformeDeCarrera } from "@/lib/preparacion-carrera/modelo";
import type { PlanDelInforme } from "@/lib/preparacion-carrera/plan";
import { PARAMETROS_POR_DEFECTO, type EntradaDeLasReglas } from "@/lib/preparacion-carrera/reglas";

import FILA from "@/lib/preparacion-carrera/fila-de-muestra.json";
import { CalculadoraDeCarga, pesoEscrito } from "./calculadora-de-carga";
import { InformeCarrera, type HuecoDeLaCalculadora } from "./informe-carrera";

/** La fila pintada con el pintor único, como la monta la página (sin mapas). */
function pintarLaFila(informe: InformeDeCarrera, huecos: { calculadora?: HuecoDeLaCalculadora } = {}): string {
  const e = entradaDelPintorDeLaFila(informe, { hoy: "2026-12-06", entrenador: null });
  if (!e) return "";
  return renderToStaticMarkup(<InformeCarrera datos={datosDelInformePersonal(e.version, e.contexto)} marcaDePrueba={null} {...huecos} />);
}


/*
 * EL PESO NO SALE DEL COMPONENTE (entrenos-online/docs/legal/preparar-carrera/
 * VALIDACION-PESO.md §8.5; EIPD R-25): se escribe 70 y se mira que NADA se haya
 * mandado ni guardado (fetch, XHR, sendBeacon, WebSocket, localStorage,
 * sessionStorage, cookies, IndexedDB, el envío de un formulario, la URL ni una
 * ventana nueva). Y que no se pinta a quien no consta mayor de edad y que en el
 * informe no tiene ningún `<form>` por encima.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** La fila de muestra del motor, con la carga comida a comida de pc-reglas-1.4 (un maratón de 3 h 40, salida 08:30, adulto). */
function informeConGramos(): InformeDeCarrera {
  const i = structuredClone(FILA) as unknown as InformeDeCarrera;
  const plan = i.cifras!.plan as PlanDelInforme;
  const e: EntradaDeLasReglas = {
    distancia: "marathon",
    deporte: "run",
    fecha: "2027-02-21",
    hora_salida: "08:30",
    metros: { natacion: null, bici: null, carrera: null },
    puntos: [],
    respuestas: {},
    clima: null,
    adulto: true,
    hoy: "2026-12-01",
  };
  plan.comida_previa = comidaPrevia(220, e, PARAMETROS_POR_DEFECTO);
  plan.carga = cargaDeHidratos(220, e, PARAMETROS_POR_DEFECTO, plan.comida_previa);
  return i;
}

const BANDAS: BandasDeLaCalculadora = bandasDeLaCalculadora(informeConGramos().cifras!.plan as PlanDelInforme)!;
/** Lo que el pintor le da sin peso: las filas de la versión aprobada y los gramos de un día de carga. */
const SIN_PESO = filasSinTuPeso(informeConGramos().cifras!.plan as PlanDelInforme, "2027-02-21");
/** El hueco, como lo monta la página: el peso arriba, la decisión del pintor y UNA tabla. */
const HUECO: HuecoDeLaCalculadora = (sinPeso) => (
  <CalculadoraDeCarga bandas={BANDAS} adulto sinPeso={{ filas: sinPeso.filas, dia: sinPeso.dia }}>
    {sinPeso.decision}
  </CalculadoraDeCarga>
);
const sinEspacioDuro = (t: string | null | undefined) => (t ?? "").replace(/\u00a0/g, " ");

/** Escribe como una persona: el valor y el evento `input` (el que escucha el `onChange` de React). */
function escribir(input: HTMLInputElement, valor: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setter.call(input, valor);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("pesoEscrito", () => {
  it("con coma o punto; lo demás, nada", () => {
    expect(pesoEscrito("70")).toBe(70);
    expect(pesoEscrito(" 70,5 ")).toBe(70.5);
    expect(pesoEscrito("70.5")).toBe(70.5);
    for (const t of ["", "setenta", "70kg", "1000", "-70", "7e1"]) expect(pesoEscrito(t)).toBeNull();
  });
});

describe("la calculadora: el peso no sale del componente", () => {
  let raiz: Root;
  let caja: HTMLDivElement;
  const espias: Record<string, ReturnType<typeof vi.fn>> = {};
  let envios = 0;
  const alEnviar = () => {
    envios += 1;
  };

  beforeEach(() => {
    window.history.replaceState(null, "", "/informe-carrera/x");
    // La red.
    espias.fetch = vi.fn();
    vi.stubGlobal("fetch", espias.fetch);
    espias.xhrOpen = vi.spyOn(XMLHttpRequest.prototype, "open") as never;
    espias.xhrSend = vi.spyOn(XMLHttpRequest.prototype, "send") as never;
    espias.sendBeacon = vi.fn(() => true);
    Object.defineProperty(navigator, "sendBeacon", { configurable: true, value: espias.sendBeacon });
    espias.WebSocket = vi.fn();
    vi.stubGlobal("WebSocket", espias.WebSocket);
    espias.open = vi.spyOn(window, "open").mockImplementation(() => null) as never;
    // El almacenamiento.
    localStorage.clear();
    sessionStorage.clear();
    espias.setItem = vi.spyOn(Storage.prototype, "setItem") as never;
    espias.cookie = vi.spyOn(Document.prototype, "cookie", "set") as never;
    espias.idbOpen = vi.fn();
    vi.stubGlobal("indexedDB", { open: espias.idbOpen, deleteDatabase: vi.fn() });
    // Los formularios y la URL.
    espias.submit = vi.spyOn(HTMLFormElement.prototype, "submit").mockImplementation(() => {}) as never;
    espias.requestSubmit = vi.spyOn(HTMLFormElement.prototype, "requestSubmit").mockImplementation(() => {}) as never;
    document.addEventListener("submit", alEnviar, true);
    espias.pushState = vi.spyOn(window.history, "pushState") as never;
    espias.replaceState = vi.spyOn(window.history, "replaceState") as never;

    caja = document.createElement("div");
    document.body.append(caja);
    raiz = createRoot(caja);
  });

  afterEach(() => {
    act(() => raiz.unmount());
    caja.remove();
    document.removeEventListener("submit", alEnviar, true);
    envios = 0;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("escribe 70: sale su cifra y NADA se manda ni se guarda", () => {
    act(() => raiz.render(<CalculadoraDeCarga bandas={BANDAS} adulto sinPeso={SIN_PESO} />));
    const input = caja.querySelector("input")!;
    expect(input).not.toBeNull();

    escribir(input, "7");
    escribir(input, "70");
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      input.dispatchEvent(new FocusEvent("blur"));
    });

    // Su tabla entera, en su sitio y UNA sola: un día de carga (8–9 g/kg), cada comida y el desayuno del día D.
    const texto = sinEspacioDuro(caja.textContent);
    expect(texto).toContain("560–630 g al día");
    expect(texto).toContain("Con tus 70 kg");
    expect(texto).not.toContain(TEXTOS_DE_LA_CALCULADORA.sin_peso);
    expect(caja.querySelectorAll("table")).toHaveLength(1);
    // Y lo que son esos gramos en la cocina: sus opciones A, B… y cada ración con su peso (mejora 5).
    expect(caja.querySelector(`ul[aria-label="${TEXTOS_DE_LA_CARGA.columna_ejemplos}"]`)).not.toBeNull();
    expect(texto).toMatch(/un plátano mediano \(115 g\)/);
    expect(texto).toContain("140–160 g");
    expect(texto).toContain("140–175 g");
    expect(caja.querySelectorAll('tbody th[scope="row"]')).toHaveLength(SIN_PESO.filas.length);

    // Ni red, ni almacenamiento, ni formulario, ni URL.
    for (const [que, espia] of Object.entries(espias)) expect(espia, que).not.toHaveBeenCalled();
    expect(envios).toBe(0);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(document.cookie).not.toContain("70");
    expect(window.location.href).not.toContain("70");
  });

  it("el campo: fuera de todo formulario, sin `name` y sin autocompletar", () => {
    act(() => raiz.render(<CalculadoraDeCarga bandas={BANDAS} adulto sinPeso={SIN_PESO} />));
    const input = caja.querySelector("input")!;
    expect(input.closest("form")).toBeNull();
    expect(input.hasAttribute("name")).toBe(false);
    expect(input.getAttribute("autocomplete")).toBe("off");
    expect(input.value).toBe(""); // nada precargado
  });

  it("sin peso, la tabla de la versión aprobada con su marca «Para 50–75 kg»", () => {
    act(() => raiz.render(<CalculadoraDeCarga bandas={BANDAS} adulto sinPeso={SIN_PESO} />));
    const texto = sinEspacioDuro(caja.textContent);
    expect(texto).toContain(TEXTOS_DE_LA_CALCULADORA.sin_peso);
    expect(texto).toContain(`${sinEspacioDuro(SIN_PESO.dia)} al día`);
    for (const f of SIN_PESO.filas) expect(texto).toContain(sinEspacioDuro(f.g));
    expect(caja.querySelectorAll("table")).toHaveLength(1);
  });

  it("fuera de 35–150 kg, el aviso y la tabla de la versión aprobada, sin cifras con su peso", () => {
    act(() => raiz.render(<CalculadoraDeCarga bandas={BANDAS} adulto sinPeso={SIN_PESO} />));
    escribir(caja.querySelector("input")!, "20");
    expect(caja.textContent).toContain(TEXTOS_DE_LA_CALCULADORA.fuera);
    expect(caja.textContent).not.toContain("Con tus");
    expect(caja.querySelectorAll("table")).toHaveLength(1);
    expect(sinEspacioDuro(caja.textContent)).toContain(sinEspacioDuro(SIN_PESO.filas[0]!.g));
  });

  it("sin kcal, sin peso objetivo y sin «dieta», «plan nutricional» ni «nutricionista» suelto", () => {
    act(() => raiz.render(<CalculadoraDeCarga bandas={BANDAS} adulto sinPeso={SIN_PESO} />));
    escribir(caja.querySelector("input")!, "70");
    const t = caja.textContent!;
    expect(t).toContain("Tu peso no sale de este dispositivo.");
    expect(t).not.toMatch(/kcal|calor[ií]as|peso objetivo|adelgaz|perder peso|dieta|plan nutricional/i);
  });
});

describe("a quién no se le pinta", () => {
  it("con `adulto` falso o desconocido, o sin bandas, nada", () => {
    expect(renderToStaticMarkup(<CalculadoraDeCarga bandas={BANDAS} adulto={false} sinPeso={SIN_PESO} />)).toBe("");
    expect(renderToStaticMarkup(<CalculadoraDeCarga bandas={BANDAS} adulto={undefined as unknown as boolean} sinPeso={SIN_PESO} />)).toBe("");
    expect(renderToStaticMarkup(<CalculadoraDeCarga bandas={null} adulto sinPeso={SIN_PESO} />)).toBe("");
  });

  it("un menor (R11 «menor» en el plan) o quien no consta: sin bandas, y sin la tabla por kilos en el A4", () => {
    for (const cafeina of [{ motivo: "menor", solo_si_adulto: false }, { motivo: null, solo_si_adulto: true }]) {
      const i = informeConGramos();
      const plan = i.cifras!.plan as PlanDelInforme;
      plan.cafeina = { ...plan.cafeina, ...cafeina } as PlanDelInforme["cafeina"];
      expect(bandasDeLaCalculadora(plan)).toBeNull();
      const html = pintarLaFila(i);
      expect(html).not.toContain('data-bloque="por-kilos"');
      expect(html).not.toContain("Si pesas");
    }
  });
});

describe("en el informe", () => {
  it("el peso lo primero, UNA tabla en el sitio de la del pintor, la tabla por kilos solo en el papel, sin ningún `<form>`", () => {
    const html = pintarLaFila(informeConGramos(), { calculadora: HUECO }).replace(/\u00a0/g, " "); // el pintor pega cada cifra a su unidad con un espacio duro
    expect(html).toContain('data-bloque="por-kilos"');
    expect(html).toMatch(/class="tomas-tabla por-kilos-tabla solo-papel"/);
    for (const peso of ["50 kg", "60 kg", "70 kg", "80 kg", "90 kg"]) expect(html).toContain(peso);
    expect(html).toContain("DGE 2020");
    expect(html).toContain('data-bloque="carga"');
    expect(html).toContain(TEXTOS_DE_LA_CALCULADORA.derivacion);
    const doc = new DOMParser().parseFromString(html, "text/html");
    const input = doc.querySelector('[data-bloque="calculadora"] input')!;
    expect(input).not.toBeNull();
    expect(input.closest("form")).toBeNull();
    expect(doc.querySelectorAll("form")).toHaveLength(0);
    // El peso, lo primero de la sección (detrás del título); la decisión, debajo del peso; y la tabla del pintor no sale.
    const carga = doc.querySelector('[data-bloque="carga"]')!;
    const bloque = carga.querySelector('[data-bloque="calculadora"]')!;
    expect(bloque.previousElementSibling?.tagName).toBe("H3");
    expect(bloque.firstElementChild?.querySelector("input")).not.toBeNull();
    expect(bloque.textContent).toContain("Tu carrera dura");
    expect(carga.querySelector("table.carga-comidas")).toBeNull();
    expect(carga.querySelectorAll("table:not(.por-kilos-tabla)")).toHaveLength(1);
    // La línea del desayuno no repite sus gramos (van en su fila, que se ajusta con su peso).
    const desayuno = [...carga.querySelectorAll(".carga-lineas li")].find((li) => /^Desayuna/.test(li.textContent ?? ""));
    expect(desayuno?.textContent).not.toMatch(/\d g/);
  });

  it("sin calculadora (el entrenador, la página de un menor), la tabla general igual y ningún campo", () => {
    const html = pintarLaFila(informeConGramos()).replace(/\u00a0/g, " "); // el pintor pega cada cifra a su unidad con un espacio duro
    expect(html).toContain('data-bloque="por-kilos"');
    expect(html).not.toContain("solo-papel");
    expect(html).toContain('class="tomas-tabla carga-comidas"');
    // Ningún campo para escribir (las casillas del material, mejora 9, no son un campo: no reciben nada).
    expect(html).not.toMatch(/<input(?![^>]*type="checkbox")/);
  });
});
