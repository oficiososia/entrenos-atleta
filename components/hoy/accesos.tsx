"use client";

/**
 * LOS ACCESOS de «Hoy» — la rejilla de botones bajo la sesión del día.
 *
 * Pedido del atleta (28-oct-2026): «no quiero las cosas con scroll, sino más
 * el estilo de botones en la sección inicial». Hasta entonces «Hoy» apilaba
 * tarjetas altas una debajo de otra (la lesión, mandar a mi reloj, dónde
 * entrenar, la semana, la carga, la nota, descargar la app) y lo de abajo solo
 * se veía bajando. Ahora la primera pantalla es la sesión (o el día vacío) y
 * DEBAJO una rejilla de accesos: icono + rótulo corto + un dato, y cada uno
 * abre lo suyo —una hoja con el mismo contenido que antes era la tarjeta, o su
 * página—. No se pierde nada: se llega a todo con un toque.
 *
 * Forma (handoff de Nexo, «Botones → Secundario»): superficie, borde 1 px,
 * radio 10, sin sombra, 52 de alto (por encima del suelo táctil de 44). Dos
 * columnas en el móvil; las que quepan de 640 para arriba.
 *
 * Los accesos que solo existen a veces (lesión, dónde entrenar, la carga si
 * hay datos) simplemente no se pintan: la rejilla se recoloca sola. «Descargar
 * app» ya no es un acceso: es un enlace terciario debajo (revisión del 28-oct).
 */

import { useCallback, useState, type ReactNode } from "react";
import Link from "next/link";

import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

import styles from "./hoy.module.css";

/** La clase del botón de acceso, para quien pinta el suyo propio (el reloj). */
export const CLASE_ACCESO = cn("pulsable pulsable-tarjeta", styles.acceso);

/**
 * Acceso a todo el ancho y con el dato entero, sin recortar. Para la lesión:
 * su dato es lo que el atleta NO puede hacer hoy, una restricción médica, y
 * «Rodilla derecha · C…» la escondía.
 */
export const CLASE_ACCESO_ANCHO = styles.accesoAncho;

/** La rejilla. */
export function Accesos({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <nav aria-label="Más de hoy" className={cn(styles.accesos, className)}>
      {children}
    </nav>
  );
}

/** Lo de dentro de un acceso: icono, rótulo y, si lo hay, un dato en una línea. */
export function ContenidoDeAcceso({
  icono,
  etiqueta,
  detalle,
  aviso = false,
}: {
  icono: ReactNode;
  etiqueta: string;
  detalle?: string | null;
  /** Hay algo pendiente: el punto ámbar de «falta algo», como la campana. */
  aviso?: boolean;
}) {
  return (
    <>
      <span className={styles.accesoIcono} aria-hidden>
        {icono}
      </span>
      <span className={styles.accesoTexto}>
        <span className={styles.accesoEtiqueta}>{etiqueta}</span>
        {detalle && <span className={styles.accesoDetalle}>{detalle}</span>}
      </span>
      {aviso && <span className={styles.accesoPunto} aria-label="pendiente" />}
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
  className?: string;
};

/** Un acceso que lleva a una página. */
export function AccesoEnlace({ href, tour, className, ...contenido }: PropsDeAcceso & { href: string }) {
  return (
    <Link href={href} className={cn("pulsable pulsable-tarjeta", styles.acceso, className)} data-tour={tour}>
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
        className={cn("pulsable pulsable-tarjeta", styles.acceso, className)}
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
