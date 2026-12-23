import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { ComponenteIcono } from "@/components/ui/icon";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";
import { cn } from "@/lib/utils";

import s from "./ajustes.module.css";

/**
 * Las listas agrupadas de Ajustes con Amanecer (2-nov-2026): cada grupo, su
 * rótulo y una tarjeta de vidrio con las filas separadas por un filete; cada
 * fila, icono, título, un detalle opcional y el chevron. Las pintan `/ajustes`
 * y las subpantallas; los estilos, en `ajustes.module.css`.
 *
 * Las filas que no son un enlace (descargar, cerrar sesión, un interruptor)
 * usan las mismas clases: `CLASE_FILA` y las piezas de `s` que exporta
 * `piezasDeFila`. Las filas que vienen de fuera (`<DescargarApp variante="fila">`,
 * `<VerTutorial>`) ya traen su forma y caben tal cual en la tarjeta.
 */

/** La fila táctil: su forma, el gesto al pulsarla y el fondo al pasar el ratón. */
export const CLASE_FILA = cn(s.fila, "pulsable pulsable-fila hover:bg-[color:var(--color-surface-2)]");

/** La tarjeta de vidrio con las filas, para una lista sin rótulo (los sitios del tiempo). */
export const CLASE_LISTA = cn("vidrio", s.lista);

/**
 * El rótulo de un grupo, FUERA de su tarjeta (como los Ajustes de iOS): la
 * pieza global `.rotulo` (`app/globals.css`), más junta a su tarjeta y alineada
 * con el borde redondeado. Y el título de una sección con grupos dentro.
 */
export const CLASE_ROTULO = "rotulo mb-2 px-1";
export const CLASE_SECCION = s.seccion;

/** La celda fija a la izquierda de una tabla que puede scrollear de lado (la del chip de la zona). */
export const CLASE_CELDA_FIJA = s.celdaFija;

/** Las piezas de dentro de una fila, para las que no son `<FilaDeAjustes>`. */
export const piezasDeFila = {
  icono: s.icono,
  texto: s.texto,
  titulo: s.tituloFila,
  detalle: s.detalle,
  chevron: s.chevron,
  peligro: s.peligro,
} as const;

/** La columna de grupos de una pantalla. */
export function GruposDeAjustes({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn(s.grupos, className)}>{children}</div>;
}

/** Un grupo: su rótulo y la tarjeta de vidrio con las filas. */
export function GrupoDeAjustes({
  id,
  titulo,
  children,
  className,
  tour,
}: {
  id: string;
  titulo: string;
  children: ReactNode;
  className?: string;
  /** Su ancla en el recorrido del tutorial (`components/bienvenida/recorrido.ts`). */
  tour?: string;
}) {
  return (
    <section aria-labelledby={id} className={cn("min-w-0", className)}>
      <h2 id={id} className={CLASE_ROTULO}>
        {titulo}
      </h2>
      <div data-tour={tour} className={CLASE_LISTA}>
        {children}
      </div>
    </section>
  );
}

/**
 * Una fila que lleva a otra pantalla. `falta`, el chip ámbar corto que dice lo
 * que le queda por decir a su entrenador: SIEMPRE debajo del título, al
 * principio de la línea del detalle (9-nov, QA C-06). Antes iba junto al título
 * cuando cabía y debajo cuando no, y dos filas hermanas salían distintas.
 * Icono de fila 20 y chevron 16 (la guía: 16/20/24; era 18).
 */
export function FilaDeAjustes({
  href,
  icono: Icono,
  titulo,
  detalle,
  falta,
  peligro = false,
  tour,
}: {
  href: string;
  icono: ComponenteIcono;
  titulo: string;
  detalle?: string;
  falta?: string;
  /** Lo que borra: en el token de peligro. */
  peligro?: boolean;
  tour?: string;
}) {
  return (
    <Link
      href={href}
      transitionTypes={IR_AL_DETALLE}
      data-tour={tour}
      className={cn(CLASE_FILA, peligro && s.peligro)}
    >
      <Icono className={cn(s.icono, "size-5")} aria-hidden />
      <span className={s.texto}>
        <span className={s.tituloFila}>{titulo}</span>
        {falta ? (
          <span className="flex">
            <Badge tone="warning">{falta}</Badge>
          </span>
        ) : null}
        {detalle ? <span className={s.detalle}>{detalle}</span> : null}
      </span>
      <ChevronRight className={cn(s.chevron, "size-4")} aria-hidden />
    </Link>
  );
}

/**
 * La silueta de una fila (transiciones, 23-dic-2026), para `ajustes/loading.tsx`:
 * la MISMA caja que `<FilaDeAjustes>` (`.fila`, su icono en su cuadradito y el
 * chevron) con el título de verdad —el de cada fila no depende de los datos— y
 * el hueco de la línea de detalle, que sí. Así, al llegar Ajustes, solo cambia
 * el texto gris: ni el alto de la fila ni nada de alrededor.
 */
export function FilaDeAjustesEsqueleto({
  icono: Icono,
  titulo,
  ancho = "w-40",
}: {
  icono: ComponenteIcono;
  titulo: string;
  /** El ancho del hueco del detalle (una clase de Tailwind). */
  ancho?: string;
}) {
  return (
    <div className={s.fila} aria-hidden>
      <Icono className={cn(s.icono, "size-5")} aria-hidden />
      <span className={s.texto}>
        <span className={s.tituloFila}>{titulo}</span>
        <span className={s.detalle}>
          <Skeleton className={cn("inline-block h-[0.85em] max-w-full align-middle", ancho)} />
        </span>
      </span>
      <ChevronRight className={cn(s.chevron, "size-4")} aria-hidden />
    </div>
  );
}
