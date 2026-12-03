"use client";

/**
 * LAS CAPAS Y EL MOVIMIENTO DEL INFORME EN PANTALLA (decisión del dueño, 3-dic). Lo
 * monta `informe-web.tsx` junto al papel (`informe-impreso.tsx`, espejo del entrenador:
 * no cambia) y trabaja sobre lo ya pintado, como `TablasApiladas`:
 *
 *  · PLIEGA lo que no es del día D (`CAPAS`, `lib/preparacion-carrera/capas-del-informe.ts`):
 *    cada capa deja su título y una fila con el resumen de sus datos y la flecha; un
 *    toque (o Intro / espacio) la abre. La fila es un `<button aria-expanded>`. Ir a una
 *    sección por el índice (`#sec-…`) la abre. La hoja que pliega antes de pintar la
 *    pone `informe-web.tsx`; esto añade las filas y el abrir y cerrar.
 *  · DIBUJA, una sola vez y al verlas: las tres cifras grandes cuentan desde cero
 *    (`textoDelConteo`, las reglas de `CifraAnimada`); «Tu día D» se llena hasta la
 *    salida; la gráfica del ritmo traza el perfil (con los puestos y las tomas en su
 *    km), luego el viento y luego los escalones del ritmo. Solo si el guion de
 *    `informe-web.tsx` dejó `data-capas-mov="espera"` (hay `IntersectionObserver` y no
 *    hay `prefers-reduced-motion`): si no, todo sale pintado. Los tiempos y las
 *    reglas, en `capas-del-informe.module.css`.
 *
 * Nada de esto se imprime: el papel sale entero y quieto (`@media screen`).
 */
import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";

import { CAPA_DE_LA_COMPRA, CAPA_DE_LAS_FUENTES, CAPAS, selectorDeLaSeccion, type LineaDeLaCapa, type ResumenesDeLasCapas } from "@/lib/preparacion-carrera/capas-del-informe";
import { DURACION_DEL_CONTEO_MS, textoDelConteo, trocearTexto, valoresDe } from "@/lib/ui/cifra-animada";
import { haEntrado, UMBRAL_DE_ENTRADA } from "@/lib/ui/entrada-en-pantalla";

import s from "./capas-del-informe.module.css";
import papelS from "./informe-impreso.module.css";

/** Lo que dura la entrada de la gráfica (ms), la del CSS más su último retraso: al pasar, queda quieta. */
const DURA_DE_LA_GRAFICA = 1500;
/** «Tu día D»: lo que tarda cada tramo de la línea sale del CSS (`--dia-d-paso`); y el último punto (`--dur-base`). */
const PUNTO_DEL_DIA_D = 200;
/**
 * Si el componente arranca más tarde que esto desde que se pintó el marco (`data-capas-t`),
 * el respaldo del CSS ya enseñó lo escondido: no se anima. Las cifras grandes, antes:
 * son lo primero que se lee (su respaldo, a 1,2 s).
 */
const TARDE_MS = 3600;
const TARDE_PARA_LAS_CIFRAS_MS = 1100;

interface Fila {
  id: string;
  /** Donde va la fila (un `div[data-capa-fila]` que se mete en el papel). */
  sitio: HTMLElement;
  /** Lo que se abre y se cierra: la sección (o el pie, las fuentes). */
  caja: HTMLElement;
  titulo: string;
  linea: LineaDeLaCapa | undefined;
  parcial: boolean;
}

export function CapasDelInforme({ papel, resumenes }: { papel: string; resumenes: ResumenesDeLasCapas }) {
  const [filas, setFilas] = useState<Fila[]>([]);
  const [abiertas, setAbiertas] = useState<ReadonlySet<string>>(new Set());
  const alternar = useCallback((id: string) => {
    setAbiertas((a) => {
      const b = new Set(a);
      if (b.has(id)) b.delete(id);
      else b.add(id);
      return b;
    });
  }, []);

  // Al navegar dentro de la app el guion de `informe-web.tsx` no corre: se pone aquí, antes de pintar.
  useLayoutEffect(() => {
    const marco = document.getElementById(papel)?.closest<HTMLElement>("[data-capas-web]");
    if (!marco || marco.hasAttribute("data-capas")) return;
    marco.setAttribute("data-capas", "");
    marco.setAttribute("data-capas-t", String(Math.round(performance.now())));
    if (typeof IntersectionObserver !== "undefined" && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) marco.setAttribute("data-capas-mov", "espera");
  }, [papel]);

  // Las filas: se meten en el papel ya pintado (y se quitan al irse).
  useEffect(() => {
    const raiz = document.getElementById(papel);
    if (!raiz) return;
    const nuevas: Fila[] = [];
    const meter = (id: string, caja: HTMLElement, despuesDe: Element | null, antesDe: Element | null, titulo: string, parcial: boolean) => {
      const sitio = document.createElement("div");
      sitio.dataset.capaFila = id;
      if (parcial) sitio.dataset.parcial = "";
      if (antesDe) antesDe.before(sitio);
      else if (despuesDe) despuesDe.after(sitio);
      else return;
      if (parcial) caja.dataset.capaParcial = id;
      else caja.dataset.capa = id;
      nuevas.push({ id, sitio, caja, titulo, linea: resumenes[id], parcial });
    };
    for (const { seccion, desde } of CAPAS) {
      const sec = raiz.querySelector<HTMLElement>(selectorDeLaSeccion(seccion));
      const h2 = sec?.querySelector(":scope > h2");
      if (!sec || !h2) continue;
      if (!desde) {
        if (h2.nextElementSibling) meter(seccion, sec, h2, null, h2.textContent ?? "", false);
        continue;
      }
      const ancla = sec.querySelector(`:scope > ${desde}`);
      if (ancla?.nextElementSibling) meter(seccion, sec, ancla, null, h2.textContent ?? "", true);
    }
    // Dos piezas sueltas: «Para comprar lo que te falta» (en «Tus tomas», con su nota) y las referencias del pie.
    const ocultas: HTMLElement[] = [];
    const tomas = raiz.querySelector<HTMLElement>(`${selectorDeLaSeccion("nutricion")} > [data-regla="TM"]`);
    const compra = tomas ? [...tomas.querySelectorAll<HTMLTableElement>(":scope > table")].find((t) => t.caption?.textContent?.trim().startsWith("Para comprar")) : undefined;
    if (tomas && compra) {
      for (let el: Element | null = compra; el; el = el.nextElementSibling) ocultas.push(el as HTMLElement);
      meter(CAPA_DE_LA_COMPRA, tomas, null, compra, resumenes[CAPA_DE_LA_COMPRA]?.etiqueta ?? "Para comprar", true);
    }
    const pie = raiz.querySelector<HTMLElement>("article > footer");
    const refs = pie ? [...pie.querySelectorAll<HTMLElement>(":scope > p")].find((p) => p.textContent?.trim().startsWith("Referencias")) : undefined;
    if (pie && refs) {
      ocultas.push(refs);
      meter(CAPA_DE_LAS_FUENTES, pie, null, refs, resumenes[CAPA_DE_LAS_FUENTES]?.etiqueta ?? "Fuentes", true);
    }
    for (const el of ocultas) el.dataset.capaOculta = "";
    // «Tu día D»: el orden de cada hora hasta la salida, que se marca (la línea se pinta hasta ella).
    const diaD = raiz.querySelector<HTMLTableElement>(`${selectorDeLaSeccion("dia_d")} table`);
    if (diaD) marcarElDiaD(diaD);
    // Las filas son nodos que se acaban de meter en el papel (fuera de React): el estado solo dice dónde pintar los botones.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFilas(nuevas);
    return () => {
      for (const f of nuevas) {
        f.sitio.remove();
        delete f.caja.dataset.capa;
        delete f.caja.dataset.capaParcial;
        delete f.caja.dataset.capaAbierta;
      }
      for (const el of ocultas) delete el.dataset.capaOculta;
    };
  }, [papel, resumenes]);

  // Abierta o cerrada: el atributo de la caja (lo lee la hoja que pliega).
  useEffect(() => {
    const raiz = document.getElementById(papel);
    for (const caja of raiz?.querySelectorAll<HTMLElement>("[data-capa], [data-capa-parcial]") ?? []) {
      const id = caja.dataset.capa ?? caja.dataset.capaParcial ?? "";
      if (abiertas.has(id)) caja.dataset.capaAbierta = "";
      else delete caja.dataset.capaAbierta;
    }
  }, [papel, filas, abiertas]);

  // El título también abre y cierra (con el ratón o el dedo; el teclado va por el botón).
  useEffect(() => {
    const quitar = filas
      .filter((f) => !f.parcial)
      .map((f) => {
        const h2 = f.caja.querySelector<HTMLElement>(":scope > h2");
        if (!h2) return () => {};
        const alPulsar = () => alternar(f.id);
        h2.addEventListener("click", alPulsar);
        return () => h2.removeEventListener("click", alPulsar);
      });
    return () => quitar.forEach((q) => q());
  }, [filas, alternar]);

  // Ir a una sección plegada (el índice, un enlace `#sec-…`) la abre.
  useEffect(() => {
    if (filas.length === 0) return;
    const abrirLaDe = (hash: string) => {
      const id = decodeURIComponent(hash.replace(/^#/, ""));
      const destino = id ? document.getElementById(id) : null;
      const f = destino && filas.find((x) => !x.parcial && x.caja.contains(destino));
      if (f) setAbiertas((a) => (a.has(f.id) ? a : new Set(a).add(f.id)));
    };
    abrirLaDe(window.location.hash);
    const alCambiar = () => abrirLaDe(window.location.hash);
    const alPulsar = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="#"]');
      if (a) abrirLaDe(a.getAttribute("href") ?? "");
    };
    window.addEventListener("hashchange", alCambiar);
    document.addEventListener("click", alPulsar, true);
    return () => {
      window.removeEventListener("hashchange", alCambiar);
      document.removeEventListener("click", alPulsar, true);
    };
  }, [filas]);

  // El movimiento: cada pieza, la primera vez que se ve.
  useEffect(() => {
    const raiz = document.getElementById(papel);
    const marco = raiz?.closest<HTMLElement>("[data-capas-web]");
    if (!raiz || !marco || marco.getAttribute("data-capas-mov") !== "espera") return;
    const tarde = performance.now() - Number(marco.getAttribute("data-capas-t") ?? 0);
    if (tarde > TARDE_MS) {
      marco.removeAttribute("data-capas-mov");
      return;
    }
    marco.setAttribute("data-capas-js", "");
    const relojes: number[] = [];
    const marcos: number[] = [];
    const piezas: Array<[HTMLElement | SVGElement, () => number]> = [];

    const resumen = raiz.querySelector<HTMLElement>('[data-bloque="resumen"]');
    if (resumen && tarde > TARDE_PARA_LAS_CIFRAS_MS) resumen.dataset.mov = "hecho";
    else if (resumen) piezas.push([resumen, () => contar(resumen, marcos)]);

    const diaD = raiz.querySelector<HTMLTableElement>(`${selectorDeLaSeccion("dia_d")} table`);
    if (diaD) {
      const paso = parseFloat(getComputedStyle(diaD).getPropertyValue("--dia-d-paso")) || 0;
      piezas.push([diaD, () => Number(diaD.style.getPropertyValue("--filas") || 1) * paso + PUNTO_DEL_DIA_D]);
    }

    for (const figura of raiz.querySelectorAll<HTMLElement>('figure[data-grafica="ritmo"]')) {
      prepararLaGrafica(figura);
      piezas.push([figura, () => DURA_DE_LA_GRAFICA]);
    }

    const avisos = new Map<Element, () => number>(piezas);
    const io = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          if (!e.isIntersecting) continue;
          const alto = e.rootBounds?.height ?? window.innerHeight;
          if (!haEntrado(e.intersectionRatio, e.intersectionRect.height, alto)) continue;
          const empezar = avisos.get(e.target);
          if (!empezar) continue;
          avisos.delete(e.target);
          io.unobserve(e.target);
          const el = e.target as HTMLElement;
          el.dataset.mov = "entra";
          const dura = empezar();
          relojes.push(window.setTimeout(() => acabar(el), dura + 60));
        }
      },
      { threshold: [0, 0.15, UMBRAL_DE_ENTRADA, 0.5, 1] },
    );
    for (const [el] of piezas) io.observe(el);
    return () => {
      io.disconnect();
      relojes.forEach(clearTimeout);
      marcos.forEach(cancelAnimationFrame);
      // Lo que no llegó a verse se queda pintado (sin esperar a una entrada que ya no vendrá).
      for (const [el] of piezas) acabar(el as HTMLElement);
    };
  }, [papel]);

  return (
    <>
      {filas.map((f) => {
        const abierta = abiertas.has(f.id);
        // El nombre del botón: el título de su sección (o su etiqueta) y el resumen.
        const resumenId = `capa-${f.id}-resumen`;
        const titulo = f.parcial ? undefined : `sec-${f.id}`;
        const nombre = [titulo, f.linea?.resumen ? resumenId : null].filter(Boolean).join(" ") || undefined;
        return createPortal(
          <button type="button" className={s.fila} aria-expanded={abierta} onClick={() => alternar(f.id)} aria-labelledby={nombre} aria-label={!nombre && !f.linea?.etiqueta ? f.titulo : undefined}>
            {f.linea?.etiqueta ? <span className={s.etiqueta}>{f.linea.etiqueta}</span> : null}
            {f.linea?.resumen ? (
              <span id={resumenId} className={s.resumen}>
                {f.linea.resumen}
              </span>
            ) : null}
            <span className={s.flecha} aria-hidden="true" />
          </button>,
          f.sitio,
          f.id,
        );
      })}
    </>
  );
}

/** Deja la pieza quieta, como si nunca se hubiera animado. */
function acabar(el: HTMLElement) {
  el.dataset.mov = "hecho";
  for (const p of el.querySelectorAll("[data-traza]")) {
    p.removeAttribute("pathLength");
    p.removeAttribute("data-traza");
  }
  for (const v of el.querySelectorAll<HTMLElement>("[data-conteo]")) {
    v.removeAttribute("data-conteo");
    v.removeAttribute("data-contando");
  }
}

/** Las cifras grandes del resumen cuentan desde cero hasta su texto. Devuelve lo que dura. */
function contar(resumen: HTMLElement, marcos: number[]): number {
  const valores = [...resumen.querySelectorAll<HTMLElement>("dd[data-k] > span:first-child")];
  const t0 = performance.now();
  for (const v of valores) {
    const final = v.textContent ?? "";
    const destino = trocearTexto(final);
    const ceros = valoresDe(destino).map(() => 0);
    if (ceros.length === 0) continue;
    v.dataset.contando = "";
    v.dataset.conteo = textoDelConteo(ceros, destino, final, 0);
    const paso = (ahora: number) => {
      const t = Math.min(1, (ahora - t0) / DURACION_DEL_CONTEO_MS);
      v.dataset.conteo = textoDelConteo(ceros, destino, final, t);
      if (t < 1) marcos.push(requestAnimationFrame(paso));
      else {
        delete v.dataset.contando;
        delete v.dataset.conteo;
      }
    };
    marcos.push(requestAnimationFrame(paso));
  }
  return DURACION_DEL_CONTEO_MS;
}

/** «Tu día D»: el orden de cada fila (`--i`) hasta la salida, que se marca. */
function marcarElDiaD(tabla: HTMLTableElement) {
  const filas = [...(tabla.tBodies[0]?.rows ?? [])];
  const salida = filas.findIndex((f) => f.classList.contains(papelS.destacada ?? ""));
  const hasta = salida >= 0 ? salida : filas.length - 1;
  filas.forEach((f, i) => {
    f.style.setProperty("--i", String(i));
    if (i === hasta) f.dataset.salida = "";
    if (i > hasta) f.dataset.despues = "";
  });
  tabla.style.setProperty("--filas", String(hasta + 1));
}

/** La gráfica: en qué punto del recorrido va cada pieza (`--k`, de 0 a 1), y los trazos que se dibujan. */
function prepararLaGrafica(figura: HTMLElement) {
  for (const svg of figura.querySelectorAll<SVGSVGElement>("svg")) {
    // De 0 (la salida) a 1 (la meta): los extremos del perfil, sin los márgenes del dibujo.
    const d = svg.querySelector('[data-pieza="perfil"]')?.getAttribute("d") ?? "";
    const xs = [...d.matchAll(/[ML]([\d.]+),/g)].map((m) => Number(m[1]));
    const desde = xs.length > 1 ? Math.min(...xs) : 0;
    const largo = xs.length > 1 ? Math.max(...xs) - desde : svg.viewBox.baseVal?.width || 1;
    const k = (x: number) => String(Math.min(1, Math.max(0, (x - desde) / (largo || 1))).toFixed(3));
    for (const c of svg.querySelectorAll<SVGCircleElement>('[data-pieza="puesto"]')) c.style.setProperty("--k", k(Number(c.getAttribute("cx"))));
    for (const p of svg.querySelectorAll<SVGPathElement>('[data-pieza="toma"]')) p.style.setProperty("--k", k(Number(/^M([\d.]+)/.exec(p.getAttribute("d") ?? "")?.[1] ?? 0)));
    for (const g of svg.querySelectorAll<SVGGElement>('[data-pieza="viento"]')) g.style.setProperty("--k", k(Number(g.querySelector("rect")?.getAttribute("x") ?? 0)));
    for (const p of svg.querySelectorAll<SVGPathElement>('[data-pieza="perfil"], [data-pieza="ritmo"]')) {
      p.setAttribute("pathLength", "1");
      p.setAttribute("data-traza", "");
    }
  }
}
