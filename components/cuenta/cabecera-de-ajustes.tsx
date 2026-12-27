"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { Compartido } from "@/components/layout/transiciones";
import { VolverAAjustes } from "@/components/layout/volver-a-ajustes";

import { HUECO_DE_LA_BARRA } from "./accion-de-barra";

import s from "./ajustes.module.css";
import type { ColorDeFila } from "./lista-de-ajustes";

/**
 * La cabecera de las pantallas que cuelgan de Ajustes (Disponibilidad, Zonas,
 * Objetivos, Tus sitios para el tiempo, Integraciones…), con la base de iPhone
 * (23-dic-2026): UNA para todas.
 *
 *  · Arriba, una barra de 44 pegada con «‹ Ajustes». Transparente mientras el
 *    título grande se ve; cuando pasa por debajo, se vuelve de vidrio y enseña
 *    el título en pequeño, centrado. El desenfoque vive solo ahí: es la única
 *    capa que flota. Lisa si el sistema pide menos transparencia.
 *  · Debajo, el título grande (34) y una línea que dice para qué es la pantalla.
 *
 * En ordenador no hay barra ni vuelta: Ajustes está siempre en la barra lateral.
 *
 * `volver`: el «‹ Ajustes» (`VolverAAjustes`). `vuelta`: otra vuelta en su
 * lugar (la ayuda del reloj vuelve a su sesión). `accion`: lo que va a la
 * derecha de la barra; un formulario de más abajo pone ahí su «Guardar» con
 * `<GuardarEnLaBarra>` (`accion-de-barra.tsx`). `icono`: el cuadrado de su fila en grande, sobre el
 * título; con `compartido`, viaja desde la fila al entrar (Zonas). `viaja`: lo
 * mismo con el título, desde el nombre de su fila (una ruta, un segmento).
 * `extra`: lo que va bajo la descripción.
 */
export function CabeceraDeAjustes({
  titulo,
  descripcion,
  volver = false,
  vuelta,
  accion,
  icono,
  color = "noche",
  compartido,
  viaja,
  extra,
}: {
  titulo: string;
  descripcion?: ReactNode;
  volver?: boolean;
  vuelta?: ReactNode;
  accion?: ReactNode;
  icono?: ReactNode;
  color?: ColorDeFila;
  compartido?: string;
  viaja?: string;
  extra?: ReactNode;
}) {
  const h1 = useRef<HTMLHeadingElement>(null);
  const [plegada, setPlegada] = useState(false);

  useEffect(() => {
    const el = h1.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    // Plegada cuando el título ha salido POR ARRIBA (bajo la barra), no cuando
    // aún no ha entrado por abajo.
    const io = new IntersectionObserver(
      ([e]) => setPlegada(!e.isIntersecting && e.boundingClientRect.top < (e.rootBounds?.top ?? 0) + 60),
      { rootMargin: "-44px 0px 0px 0px", threshold: 0 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const cuadrado = icono ? (
    <div className={s.iconoGrande} data-color={color} aria-hidden>
      {icono}
    </div>
  ) : null;

  const titular = (
    <h1 ref={h1} className={s.titulo} data-largo={titulo.length > 20 ? "" : undefined} data-viaja={viaja ? "" : undefined}>
      {titulo}
    </h1>
  );

  return (
    <>
      <div className={s.barra} data-plegada={plegada || undefined}>
        <div className={s.barraIzq}>{vuelta ?? (volver ? <VolverAAjustes /> : null)}</div>
        <span className={s.barraTitulo} aria-hidden>
          {titulo}
        </span>
        <div className={s.barraDer} {...{ [HUECO_DE_LA_BARRA]: "" }}>
          {accion}
        </div>
      </div>
      <header className={s.cabecera}>
        {cuadrado && compartido ? <Compartido nombre={compartido}>{cuadrado}</Compartido> : cuadrado}
        {viaja ? <Compartido nombre={viaja}>{titular}</Compartido> : titular}
        {descripcion ? typeof descripcion === "string" ? <p className={s.descripcion}>{descripcion}</p> : <div className={s.descripcion}>{descripcion}</div> : null}
        {extra ? <div className={s.extra}>{extra}</div> : null}
      </header>
    </>
  );
}
