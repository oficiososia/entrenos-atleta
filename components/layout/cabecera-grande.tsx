"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

import s from "./cabecera-grande.module.css";

/**
 * LA CABECERA GRANDE DE iOS, compartida por Hoy, Calendario y Grupo
 * (23-dic-2026). Primer hijo de `<Page>` (o de la columna de la pantalla):
 *
 *   <CabeceraGrande titulo="Hoy" subtitulo="Miércoles, 23 de diciembre" acciones={<Botones />} />
 *
 *  · `titulo`          el `<h1>` a 34 px (700, letra de títulos), y lo que dice
 *                      la barra plegada a 17.
 *  · `subtitulo`       una línea gris de 15 debajo; se corta con «…», nunca
 *                      salta a dos: si llega tarde con `<Suspense>`, no mueve nada.
 *  · `acciones`        a la derecha del título: botones de 44 sin relleno.
 *  · `children`        lo que va dentro de la cabecera, debajo del subtítulo
 *                      (la fila de la carrera del Calendario).
 *  · `largoDelTitulo`  1 = largo, 2 = muy largo: el título baja a 28 px cuando
 *                      la fila no da para él y las acciones (a 335 px de fila,
 *                      y ya a 350 si es muy largo). Sin él, siempre 34.
 *  · `plegarCon`       "titulo" (por defecto): la barra sale cuando el `<h1>`
 *                      pasa bajo ella; "cabecera": cuando sale la cabecera
 *                      entera (con subtítulo y lo de debajo).
 *  · `conBarra`        false si la pantalla pinta su propia barra plegada (el
 *                      Calendario la lleva pegada a la fila L–D, con botones);
 *                      `alPlegarse` le dice cuándo, con el mismo criterio.
 *  · `id`, `className` para el `<h1>` y para colocar el `<header>`.
 *
 * La barra plegada es fija bajo la muesca, opaca (nada se transparenta) y con
 * un filo abajo; decorativa para el lector de pantalla (el `<h1>` sigue ahí).
 * Sin escuchar el scroll: un `IntersectionObserver`. En escritorio no se
 * pinta: la barra lateral ya dice dónde estás.
 *
 * El aire de arriba y el hueco entre hijos de la pantalla los descuenta la
 * barra con dos variables del contenedor: `--cabecera-arriba` (el relleno de
 * arriba, 0 por defecto) y `--cabecera-hueco` (el `gap`, 0 por defecto).
 *
 * Mide siempre lo mismo, así que su esqueleto es ella misma con el subtítulo
 * de relleno.
 */
export function CabeceraGrande({
  titulo,
  subtitulo,
  acciones,
  children,
  largoDelTitulo,
  plegarCon = "titulo",
  conBarra = true,
  alPlegarse,
  id,
  className,
}: {
  /** Texto (un hueso de esqueleto también vale: entonces, `conBarra={false}`). */
  titulo: ReactNode;
  subtitulo?: ReactNode;
  acciones?: ReactNode;
  children?: ReactNode;
  largoDelTitulo?: 1 | 2;
  plegarCon?: "titulo" | "cabecera";
  conBarra?: boolean;
  alPlegarse?: (plegado: boolean) => void;
  id?: string;
  className?: string;
}) {
  const h1 = useRef<HTMLHeadingElement>(null);
  const cabecera = useRef<HTMLElement>(null);
  const [plegado, setPlegado] = useState(false);
  const avisar = useRef(alPlegarse);

  useEffect(() => {
    avisar.current = alPlegarse;
  }, [alPlegarse]);

  useEffect(() => {
    const el = plegarCon === "cabecera" ? cabecera.current : h1.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([e]) => {
        // Plegada cuando lo observado ha subido por encima de la barra, no
        // cuando aún no ha llegado (abajo del todo, fuera de la vista).
        const p = !e.isIntersecting && e.boundingClientRect.top < (e.rootBounds?.top ?? 0) + 60;
        setPlegado(p);
        avisar.current?.(p);
      },
      { rootMargin: "-44px 0px 0px 0px", threshold: 0 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [plegarCon]);

  return (
    <>
      {conBarra ? (
        <div className={s.barra} data-plegado={plegado || undefined} aria-hidden>
          <span>{titulo}</span>
        </div>
      ) : null}
      <header ref={cabecera} className={cn(s.cabecera, className)}>
        <div className={s.fila} data-largo={largoDelTitulo}>
          <h1 ref={h1} id={id}>
            {titulo}
          </h1>
          {acciones ? <div className={s.acciones}>{acciones}</div> : null}
        </div>
        <p className={s.subtitulo}>{subtitulo}</p>
        {children}
      </header>
    </>
  );
}
