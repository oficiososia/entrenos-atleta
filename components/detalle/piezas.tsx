import type { CSSProperties, ReactNode } from "react";

import { Page } from "@/components/layout/layouts";
import { cn } from "@/lib/utils";

import s from "./detalle.module.css";

/**
 * LAS PIEZAS SIN ESTADO DE UNA PANTALLA DE DETALLE (23-dic-2026): el lienzo,
 * el cuerpo, la sección con su título, la tarjeta, la fila de cifras de
 * cabecera, el chip de la línea y la barra de acción. De servidor todas. Cómo
 * se montan: `components/detalle/LEEME.md`.
 */

/** La pantalla: va en el sitio de `<Page>`, dentro de `<Pantalla>`. */
export function LienzoDeFicha({ children, className }: { children: ReactNode; className?: string }) {
  return <Page className={cn(s.lienzo, className)}>{children}</Page>;
}

/** Lo que va entre la cabecera y la barra de acción, con el margen de la página. */
export function CuerpoDeFicha({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn(s.cuerpo, className)}>{children}</div>;
}

/** Una sección con su título a 22 y, si hace falta, un dato a la derecha. */
export function SeccionDeFicha({
  titulo,
  detalle,
  id,
  children,
  className,
}: {
  titulo: string;
  detalle?: ReactNode;
  id?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn(s.seccion, className)} aria-labelledby={id}>
      <div className={s.seccionCabeza}>
        <h2 id={id}>{titulo}</h2>
        {detalle ? <span>{detalle}</span> : null}
      </div>
      {children}
    </section>
  );
}

/** La tarjeta de la ficha: superficie, radio 12 y la sombra de la casa. */
export function TarjetaDeFicha({
  children,
  className,
  ...resto
}: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn(s.tarjeta, className)} {...resto}>
      {children}
    </div>
  );
}

export interface CifraDeCabecera {
  etiqueta: string;
  valor: string;
  /** «min», «km», «W»; sin ella, la cifra va sola (TSS, IF). */
  unidad?: string | null;
  /** Una cifra que es una frase («Sin detallar»): se pinta más pequeña. */
  texto?: boolean;
}

/**
 * La fila de cifras de cabecera: hasta tres, en una tarjeta, con un filo entre
 * ellas. Sin cifras no pinta nada (lo que no tiene dato no sale).
 */
export function CifrasDeCabecera({ cifras, className }: { cifras: readonly CifraDeCabecera[]; className?: string }) {
  if (cifras.length === 0) return null;
  return (
    <dl className={cn(s.tarjeta, s.cifras, className)} style={{ "--n": cifras.length } as CSSProperties}>
      {cifras.map((c) => (
        <div key={c.etiqueta} className={s.cifra} data-texto={c.texto || undefined}>
          <dt>{c.etiqueta}</dt>
          <dd>
            <b>{c.valor}</b>
            {c.unidad ? <em>{c.unidad}</em> : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** El chip de la línea bajo el título: «Hoy», «Hecha», «Omitida». */
export function ChipDeFicha({
  children,
  tono,
}: {
  children: ReactNode;
  tono?: "acento" | "hecho" | "aviso";
}) {
  return (
    <span className={s.chip} data-tono={tono}>
      {children}
    </span>
  );
}

/**
 * La barra de acción: pegada abajo con desenfoque mientras se desplaza la
 * ficha. Tiene que ser el ÚLTIMO hijo de `<LienzoDeFicha>`. Dentro, la acción
 * principal (un botón `oro` `grande`) y, si acaso, una segunda debajo.
 */
export function BarraDeAccion({ children, etiqueta = "Acciones" }: { children: ReactNode; etiqueta?: string }) {
  return (
    <div className={s.barra} role="group" aria-label={etiqueta} data-barra-de-accion>
      <div className={s.barraDentro}>{children}</div>
    </div>
  );
}

/** La clase del botón redondo de la barra de arriba («⋯»). */
export const claseDelBotonRedondo = s.redondo;

/** Un hueco de esqueleto con el brillo de la casa. */
export function HuecoDeFicha({ className, style }: { className?: string; style?: CSSProperties }) {
  return <span className={cn(s.esq, className)} style={style} aria-hidden />;
}
