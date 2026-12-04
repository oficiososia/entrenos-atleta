"use client";

import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

import s from "./informe-web.module.css";

interface Entrada {
  id: string;
  texto: string;
}

/**
 * EL ÍNDICE de la vista web del informe en escritorio (`informe-web.tsx`): las
 * secciones que de verdad se pintaron, leídas del papel (`h2[id^="sec-"]`, las
 * de `Seccion`, y lo marcado con `data-indice`), para no repetir aquí qué se ve y qué ocultó el entrenador. La
 * que se lee ahora va marcada (`aria-current`). Sin JS no hay índice: el
 * informe se lee igual.
 */
export function IndiceDelInforme({ papel }: { papel: string }) {
  const [entradas, setEntradas] = useState<Entrada[]>([]);
  const [activa, setActiva] = useState<string | null>(null);

  useEffect(() => {
    const raiz = document.getElementById(papel);
    if (!raiz) return;
    // Las secciones del papel y lo que la página añade debajo con `data-indice` («Tus datos»).
    const titulos = [...raiz.querySelectorAll<HTMLElement>('h2[id^="sec-"], [data-indice][id]')];
    // Leer el DOM ya pintado es justo lo que hace falta aquí: es la única fuente de qué secciones salieron.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEntradas(titulos.map((h) => ({ id: h.id, texto: (h.dataset.indice ?? h.textContent)?.trim() ?? "" })).filter((e) => e.texto));
    // La que se lee: la ÚLTIMA cuyo título ya pasó por encima del 35 % de la ventana (si ninguna, la primera).
    // Se recalcula cada vez que un título cruza esa línea, en los dos sentidos: sin escuchar el scroll.
    const marcar = () => {
      const linea = window.innerHeight * 0.35;
      let actual = titulos[0]?.id ?? null;
      for (const h of titulos) if (h.getBoundingClientRect().top <= linea) actual = h.id;
      setActiva(actual);
    };
    const obs = new IntersectionObserver(marcar, { rootMargin: "0px 0px -65% 0px" });
    marcar();
    for (const h of titulos) obs.observe(h);
    return () => obs.disconnect();
  }, [papel]);

  if (entradas.length === 0) return null;
  return (
    <nav aria-label="En este informe" className={s.indice}>
      <ol>
        {entradas.map((e) => (
          <li key={e.id}>
            <a href={`#${e.id}`} className={cn(s.entrada, activa === e.id && s.entradaActiva)} aria-current={activa === e.id ? "location" : undefined}>
              {e.texto}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/**
 * ¿Están a la vista las cifras grandes del resumen (`[data-bloque="resumen"]` del papel)?
 * Lo apunta en la columna (`data-resumen-a-la-vista`) para que esconda lo que ya dicen
 * (`informe-web.module.css`). Sin escuchar el scroll: un IntersectionObserver. Sin
 * resumen en el papel (el entrenador lo ocultó), la columna lo enseña todo.
 */
export function ResumenALaVista({ papel, columna }: { papel: string; columna: string }) {
  useEffect(() => {
    const aside = document.getElementById(columna);
    if (!aside) return;
    // Con la portada de la web (4-dic), la portada: sus cifras son las mismas que la tarjeta.
    const marco = document.getElementById(papel)?.closest("[data-capas-web], [data-con-portada]") ?? document;
    const resumen = marco.querySelector("[data-portada]") ?? document.getElementById(papel)?.querySelector('[data-bloque="resumen"]');
    if (!resumen) {
      delete aside.dataset.resumenALaVista;
      return;
    }
    const obs = new IntersectionObserver(([e]) => {
      if (e?.isIntersecting) aside.dataset.resumenALaVista = "";
      else delete aside.dataset.resumenALaVista;
    });
    obs.observe(resumen);
    return () => obs.disconnect();
  }, [papel, columna]);
  return null;
}
