"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import s from "./pantalla.module.css";

/**
 * EL TÍTULO GRANDE DE iOS (dirección A, 23-dic-2026): «Hoy» a 34 px con la
 * fecha, el bloque y el periodo debajo, y los botones (mensajes y avisos) a la
 * derecha. Al bajar, el título se esconde bajo una barra fija con «Hoy» en
 * 17 px: la barra es la ÚNICA capa con blur de la pantalla, junto con la barra
 * de pestañas y las hojas (regla de la casa: blur solo en capas flotantes).
 *
 * Sin escuchar el scroll: un `IntersectionObserver` mira cuándo el título
 * grande pasa por debajo de la barra (44 px), y la barra entra con un fundido.
 * La barra es decorativa para el lector de pantalla (el `<h1>` sigue ahí).
 *
 * Solo en el móvil y la tableta: en escritorio la barra lateral ya dice dónde
 * estás, y la barra no se pinta (CSS).
 */
export function TituloGrande({
  titulo,
  subtitulo,
  acciones,
}: {
  titulo: string;
  subtitulo: ReactNode;
  acciones?: ReactNode;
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
      <header className={s.titulo}>
        <div className={s.tituloFila}>
          <h1 ref={h1}>{titulo}</h1>
          {acciones ? <div className={s.tituloAcciones}>{acciones}</div> : null}
        </div>
        <p className={s.subtitulo}>{subtitulo}</p>
      </header>
    </>
  );
}
