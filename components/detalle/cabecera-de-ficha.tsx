"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { Compartido, VOLVER } from "@/components/layout/transiciones";
import { Icon } from "@/components/ui/icon";

import s from "./detalle.module.css";

/**
 * LA CABECERA DE UNA PANTALLA DE DETALLE (23-dic-2026, dirección A · Ficha):
 * la de una pantalla empujada en iOS.
 *
 *  · Arriba, siempre a la vista, la vuelta con el nombre del origen
 *    («‹ Calendario») y las `acciones` («⋯»).
 *  · Debajo, el cuadro del icono y el título grande; al bajar se pliegan en
 *    la barra, que entonces gana su fondo con desenfoque y el título a 17.
 *    Sin escuchar el scroll: un `IntersectionObserver` mira cuándo el `<h1>`
 *    pasa bajo la barra (como `components/layout/cabecera-grande`).
 *  · `linea`: lo que va bajo el título (la fecha, un chip).
 *
 * `compartido`: el nombre del elemento compartido (`nombreCompartido.sesion(id)`,
 * `nombreCompartido.actividad(id)`). El icono y el título son la otra punta de
 * la tarjeta de la que se viene: aterrizan aquí.
 */
export function CabeceraDeFicha({
  volver,
  titulo,
  icono,
  tinte,
  tinteDelTexto,
  iconoDoble = false,
  linea,
  acciones,
  compartido,
  idDelTitulo,
}: {
  volver: { href: string; texto: string };
  titulo: string;
  /** El icono (o los dos, en un encadenado) dentro del cuadro. */
  icono: ReactNode;
  /** El color del deporte (un `var(--…)`): tiñe el cuadro. */
  tinte?: string;
  /** Su versión legible como tinta sobre el cuadro; por defecto, la apagada. */
  tinteDelTexto?: string;
  iconoDoble?: boolean;
  linea?: ReactNode;
  acciones?: ReactNode;
  compartido?: string;
  idDelTitulo?: string;
}) {
  const h1 = useRef<HTMLHeadingElement>(null);
  const [plegado, setPlegado] = useState(false);

  useEffect(() => {
    const el = h1.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([e]) => {
        // Plegado cuando el título ha subido por encima de la barra, no cuando
        // aún no ha llegado (abajo, fuera de la vista).
        setPlegado(!e.isIntersecting && e.boundingClientRect.top < (e.rootBounds?.top ?? 0) + 60);
      },
      { rootMargin: "-44px 0px 0px 0px", threshold: 0 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const titular = (
    <div className={s.titular}>
      <span
        className={s.icono}
        data-doble={iconoDoble || undefined}
        style={{ "--tinte": tinte, "--tinte-texto": tinteDelTexto } as CSSProperties}
        aria-hidden
      >
        {icono}
      </span>
      <h1 ref={h1} id={idDelTitulo}>
        {titulo}
      </h1>
    </div>
  );

  return (
    <>
      <div className={s.nav} data-plegado={plegado || undefined}>
        <Link href={volver.href} transitionTypes={VOLVER} className={s.volver}>
          <Icon name="atras" aria-hidden />
          <span>{volver.texto}</span>
        </Link>
        {/* Decorativo para el lector: el `<h1>` sigue en la página. */}
        <span className={s.navTitulo} aria-hidden>
          {titulo}
        </span>
        <div className={s.navAcciones}>{acciones}</div>
      </div>
      <header className={s.cabecera}>
        {compartido ? <Compartido nombre={compartido}>{titular}</Compartido> : titular}
        {linea ? <div className={s.linea}>{linea}</div> : null}
      </header>
    </>
  );
}
