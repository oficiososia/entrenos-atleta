"use client";

/**
 * LOS ACCESOS de «Hoy»: lo que acompaña a la sesión (tu lesión, «Me duele
 * algo», dónde entrenar) como una LISTA AGRUPADA de iOS (dirección A,
 * 23-dic-2026): filas de 52 de alto con su icono en un cuadrado de color, el
 * rótulo, un dato debajo y el chevrón; separadores finos que empiezan tras el
 * icono. Antes era una rejilla de tarjetas de vidrio (28-oct); la lista se lee
 * de un vistazo y no compite con la tarjeta de la sesión.
 *
 * Los que solo existen a veces simplemente no se pintan: la lista se recoloca
 * sola. La API es la de siempre (`Accesos`, `AccesoEnlace`, `AccesoConHoja`,
 * `ContenidoDeAcceso`, `CLASE_ACCESO`): quien los usa no cambia.
 */

import { Children, useCallback, useState, type ReactNode } from "react";
import Link from "next/link";

import { Sheet } from "@/components/ui/sheet";
import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";

import styles from "./hoy.module.css";
import s from "./pantalla.module.css";

/** La clase del botón de acceso, para quien pinta el suyo propio (el reloj). */
export const CLASE_ACCESO = s.fila;

/**
 * Se queda por compatibilidad: en la lista todas las filas van a todo el
 * ancho y el dato nunca se recorta (la lesión dice entera su restricción).
 */
export const CLASE_ACCESO_ANCHO = "";

/**
 * La lista: cada acceso, en su `<li>`. Los huecos (`null`, `false`) no llegan
 * a ser filas; un acceso que se pinta vacío deja un `<li>` vacío que el CSS
 * esconde y que no cuenta para los separadores.
 */
export function Accesos({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <ul role="list" aria-label="Más de hoy" className={cn(s.filas, className)}>
      {Children.map(children, (hijo) => (hijo == null || typeof hijo === "boolean" ? null : <li>{hijo}</li>))}
    </ul>
  );
}

/** Lo de dentro de un acceso: icono, rótulo y, si lo hay, un dato en una línea. */
export function ContenidoDeAcceso({
  icono,
  etiqueta,
  detalle,
  aviso = false,
  color,
}: {
  icono: ReactNode;
  etiqueta: string;
  detalle?: string | null;
  /** Hay algo pendiente: el punto ámbar de «falta algo», como la campana. */
  aviso?: boolean;
  /** El fondo del cuadrado del icono; sin él, el gris del sistema. */
  color?: string;
}) {
  return (
    <>
      <span className={s.icono} style={color ? ({ "--c": color } as React.CSSProperties) : undefined} aria-hidden>
        {icono}
      </span>
      <span className={s.filaTexto}>
        <b>{etiqueta}</b>
        {detalle && <small>{detalle}</small>}
      </span>
      {aviso && <span className={s.puntoFila} role="img" aria-label="pendiente" />}
      <ChevronRight className={s.chevron} aria-hidden />
    </>
  );
}

type PropsDeAcceso = {
  icono: ReactNode;
  etiqueta: string;
  detalle?: string | null;
  aviso?: boolean;
  /** El `data-tour` del recorrido, si este acceso es un paso. */
  tour?: string;
  color?: string;
  className?: string;
};

/** Un acceso que lleva a una página. */
export function AccesoEnlace({ href, tour, className, ...contenido }: PropsDeAcceso & { href: string }) {
  return (
    <Link href={href} className={cn(s.fila, className)} data-tour={tour}>
      <ContenidoDeAcceso {...contenido} />
    </Link>
  );
}

/**
 * Un acceso que abre una hoja con `children`, que llega ya pintado (puede ser
 * un componente de servidor: la lesión, la carga). La hoja solo monta su
 * contenido mientras está abierta.
 */
export function AccesoConHoja({
  titulo,
  tour,
  className,
  children,
  ...contenido
}: PropsDeAcceso & { titulo: string; children: ReactNode }) {
  const [abierta, setAbierta] = useState(false);
  const cerrar = useCallback(() => setAbierta(false), []);
  return (
    <>
      <button
        type="button"
        className={cn(s.fila, className)}
        onClick={() => setAbierta(true)}
        aria-haspopup="dialog"
        data-tour={tour}
      >
        <ContenidoDeAcceso {...contenido} />
      </button>
      <Sheet open={abierta} onClose={cerrar} label={titulo}>
        <div className={styles.accesoHoja}>{children}</div>
      </Sheet>
    </>
  );
}
