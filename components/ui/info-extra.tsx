"use client";

/**
 * LA «i» DE LA INFORMACIÓN EXTRA (encargo del dueño, 4-dic): lo que explica algo —una nota, una
 * fuente, el porqué de una cifra, la leyenda de una tabla— no ocupa el cuerpo en el móvil: va
 * detrás de un botón «i» pequeño junto a lo que explica, que abre la hoja inferior de Nexo
 * (`Sheet`: Escape, tocar fuera y «Cerrar» la cierran; el foco queda dentro mientras está abierta
 * y vuelve al botón al cerrar). UN componente para todos los sitios: el papel del plan lo usa por
 * `InfoDelPapel` (`components/preparacion-carrera/info-del-papel.tsx`) y cualquier pantalla puede
 * ponerlo tal cual con su contenido.
 *
 *  · El botón: 28 px a la vista, 44 px de objetivo táctil, `aria-expanded` y `aria-controls`.
 *    Sin hover (el iPad es el dispositivo principal): solo toque y teclado.
 *  · La hoja va en una capa FIJA a la pantalla (en una página sin el shell de la app, como el
 *    enlace personal, la hoja se anclaría a la primera caja posicionada).
 *  · `contenido` en vez de `children`: un nodo ya pintado (lo que el papel imprime) que se copia
 *    dentro al abrir, sin pintarlo dos veces en React.
 *  · `HojaDeInfo`: la misma hoja, sin el botón, para quien la abre de otra forma (tocar un tramo
 *    del mapa del recorrido, `mapa-vivo-del-recorrido.tsx`).
 */
import { Info, X } from "lucide-react";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";

import s from "./info-extra.module.css";
import { Sheet, SheetTitulo } from "./sheet";

const sinSuscripcion = () => () => {};

export function InfoExtra({
  titulo,
  etiqueta,
  children,
  contenido,
  className,
}: {
  /** El título de la hoja («De dónde sale», «Leyenda»). */
  titulo: string;
  /** El nombre del botón para el lector de pantalla («Más sobre la carga»); sin él, «Más información: {titulo}». */
  etiqueta?: string;
  children?: ReactNode;
  /** Un nodo ya pintado que se copia dentro al abrir (el del papel). */
  contenido?: HTMLElement | null;
  className?: string;
}) {
  const [abierta, setAbierta] = useState(false);
  const id = useId();
  return (
    <>
      <button
        type="button"
        className={cn(s.boton, className)}
        aria-expanded={abierta}
        aria-controls={id}
        aria-label={etiqueta ?? `Más información: ${titulo}`}
        onClick={() => setAbierta(true)}
      >
        <Info aria-hidden="true" />
      </button>
      <HojaDeInfo id={id} abierta={abierta} alCerrar={() => setAbierta(false)} titulo={titulo} contenido={contenido}>
        {children}
      </HojaDeInfo>
    </>
  );
}

/** La hoja de la «i», sin su botón: la abre quien la usa (`abierta`) y se cierra con `alCerrar`. */
export function HojaDeInfo({
  id,
  abierta,
  alCerrar,
  titulo,
  children,
  contenido,
}: {
  id?: string;
  abierta: boolean;
  alCerrar: () => void;
  titulo: string;
  children?: ReactNode;
  contenido?: HTMLElement | null;
}) {
  const cuerpo = useRef<HTMLDivElement>(null);
  const enElNavegador = useSyncExternalStore(sinSuscripcion, () => true, () => false);

  // El nodo del papel, copiado dentro (sus enlaces siguen funcionando; el original no se toca).
  useEffect(() => {
    const destino = cuerpo.current;
    if (!abierta || !contenido || !destino) return;
    const copia = contenido.cloneNode(true) as HTMLElement;
    copia.removeAttribute("data-info-oculta");
    copia.removeAttribute("id");
    destino.replaceChildren(copia);
    return () => destino.replaceChildren();
  }, [abierta, contenido]);

  return enElNavegador
    ? createPortal(
        <div className={s.capa}>
          <Sheet open={abierta} onClose={alCerrar} label={titulo} className={s.hoja}>
            <div id={id} className={s.contenido}>
              <div className={s.cabeza}>
                <SheetTitulo>{titulo}</SheetTitulo>
                <button type="button" className={s.cerrar} onClick={alCerrar} aria-label="Cerrar">
                  <X aria-hidden="true" />
                </button>
              </div>
              <div ref={cuerpo} className={s.cuerpo}>
                {contenido ? null : children}
              </div>
            </div>
          </Sheet>
        </div>,
        document.body,
      )
    : null;
}
