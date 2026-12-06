"use client";

/**
 * LA INFORMACIÓN EXTRA DEL PAPEL, DETRÁS DE UNA «i» EN EL MÓVIL (encargo del dueño, 4-dic). Lo monta
 * `informe-web.tsx` junto al informe (`informe-carrera.tsx`, el pintor único, espejo del
 * entrenador: no cambia) y trabaja sobre lo ya pintado, como `CapasDelInforme`:
 *
 *  · Por debajo de 768 px, de dónde salen las cifras (`p.tomas-cifras` de «Tus tomas» y la regla
 *    por kilo de la carga, `[data-bloque="carga"] > p.tomas-cifras` tras la tabla), el pie de la gráfica del ritmo
 *    (cómo se calcula) y su leyenda se esconden (`data-info-oculta`) y en su sitio queda una «i»
 *    (`InfoExtra`, la de toda la app) que los abre en la hoja inferior.
 *  · Desde 768 px (el iPad y el escritorio), todo a la vista: cabe con elegancia.
 *  · Al imprimir no hay nada de esto: el papel sale con su información impresa (las marcas solo
 *    esconden en pantalla, `informe-web.module.css`).
 * Lo que ya pliega una capa (las fuentes del cierre) no se toca.
 */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { InfoExtra } from "@/components/ui/info-extra";

const MOVIL = "(max-width: 767px)";

interface Pieza {
  sitio: HTMLElement;
  contenido: HTMLElement;
  titulo: string;
  etiqueta: string;
}

/** El título de la sección en la que está (para el nombre del botón). */
function seccionDe(el: Element): string {
  return el.closest("section[data-seccion]")?.querySelector(":scope > header h2")?.textContent?.trim() ?? "el plan";
}

export function InfoDelPapel({ papel: idDelPapel }: { papel: string }) {
  const [movil, setMovil] = useState(false);
  const [piezas, setPiezas] = useState<Pieza[]>([]);

  useEffect(() => {
    const mq = window.matchMedia(MOVIL);
    const cambiar = () => setMovil(mq.matches);
    cambiar();
    mq.addEventListener("change", cambiar);
    return () => mq.removeEventListener("change", cambiar);
  }, []);

  useEffect(() => {
    const raiz = document.getElementById(idDelPapel);
    if (!movil || !raiz) return;
    const nuevas: Pieza[] = [];
    const poner = (contenido: HTMLElement, titulo: string, etiqueta: string) => {
      if (contenido.hasAttribute("data-capa-oculta") || contenido.hasAttribute("data-info-oculta") || !contenido.textContent?.trim()) return;
      const sitio = document.createElement("div");
      sitio.dataset.infoSitio = "";
      contenido.before(sitio);
      contenido.dataset.infoOculta = "";
      nuevas.push({ sitio, contenido, titulo, etiqueta });
    };
    for (const p of raiz.querySelectorAll<HTMLElement>('[data-bloque="tomas"] > p.tomas-cifras, [data-bloque="carga"] > [data-bloque="por-kilos"] ~ p.tomas-cifras'))
      poner(p, "De dónde sale", `De dónde sale: ${seccionDe(p)}`);
    for (const f of raiz.querySelectorAll<HTMLElement>('figure[data-grafica="ritmo"]')) {
      const leyenda = f.querySelector<HTMLElement>('[data-parte="leyenda"]');
      const pie = f.querySelector<HTMLElement>("figcaption");
      if (leyenda) poner(leyenda, "Leyenda de la gráfica", "Leyenda de la gráfica del ritmo");
      if (pie) poner(pie, "Cómo se calcula", "Cómo se calcula el ritmo por tramos");
    }
    // Los nodos de las «i» se acaban de meter en el papel (fuera de React): el estado solo dice dónde pintarlas.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPiezas(nuevas);
    return () => {
      for (const p of nuevas) {
        p.sitio.remove();
        delete p.contenido.dataset.infoOculta;
      }
      setPiezas([]);
    };
  }, [movil, idDelPapel]);

  return <>{piezas.map((p, i) => createPortal(<InfoExtra titulo={p.titulo} etiqueta={p.etiqueta} contenido={p.contenido} />, p.sitio, `info-${i}`))}</>;
}
