"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import s from "./cabecera-grande.module.css";

/**
 * LA CABECERA GRANDE DE iOS, compartida (23-dic-2026; nació en Hoy). Úsala
 * como primer hijo de `<Page>` en cualquier pestaña:
 *
 *   <CabeceraGrande titulo="Hoy" subtitulo="Miércoles, 23 de diciembre" acciones={<Botones />} />
 *
 *  · `titulo`     el `<h1>` a 34 px, y lo que dice la barra plegada a 17.
 *  · `subtitulo`  una línea gris debajo (se corta con «…», nunca salta a dos:
 *                 si parte llega tarde con `<Suspense>`, no mueve nada).
 *  · `acciones`   a la derecha del título: botones de 44 (mensajes, avisos).
 *  · `id`         para el `<h1>`, por si la página lo nombra (`aria-labelledby`).
 *
 * Al bajar, el título se esconde bajo una barra fija y opaca (con el fondo
 * de la página y un filo abajo): nada de lo que pasa debajo se transparenta.
 * Sin escuchar el scroll: un `IntersectionObserver`
 * mira cuándo el `<h1>` pasa por debajo de la barra (44 px). La barra es
 * decorativa para el lector de pantalla (el `<h1>` sigue ahí). En escritorio
 * no se pinta: la barra lateral ya dice dónde estás.
 *
 * Mide siempre lo mismo (41 + 20 + aire), así que su esqueleto es ella misma
 * con el subtítulo de relleno.
 */
export function CabeceraGrande({
  titulo,
  subtitulo,
  acciones,
  id,
}: {
  titulo: string;
  subtitulo?: ReactNode;
  acciones?: ReactNode;
  id?: string;
}) {
  const h1 = useRef<HTMLHeadingElement>(null);
  const [plegado, setPlegado] = useState(false);

  useEffect(() => {
    const el = h1.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([e]) => {
        // Plegado cuando el título ha subido por encima de la barra, no cuando
        // aún no ha llegado (abajo del todo, fuera de la vista).
        setPlegado(!e.isIntersecting && e.boundingClientRect.top < (e.rootBounds?.top ?? 0) + 60);
      },
      { rootMargin: "-44px 0px 0px 0px", threshold: 0 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <>
      <div className={s.barra} data-plegado={plegado || undefined} aria-hidden>
        <span>{titulo}</span>
      </div>
      <header className={s.cabecera}>
        <div className={s.fila}>
          <h1 ref={h1} id={id}>
            {titulo}
          </h1>
          {acciones ? <div className={s.acciones}>{acciones}</div> : null}
        </div>
        <p className={s.subtitulo}>{subtitulo}</p>
      </header>
    </>
  );
}
