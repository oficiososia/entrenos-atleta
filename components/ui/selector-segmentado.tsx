"use client";

import Link from "next/link";
import { startTransition, useState } from "react";

import { cn } from "@/lib/utils";

/**
 * El selector de pastillas que cambia lo que se ve debajo sin cambiar de
 * pantalla (Natación · Ciclismo · Carrera en Zonas; 4 semanas · Este año ·
 * Siempre en Analítica). UNO para toda la app: antes cada pantalla dibujaba el
 * suyo. Las opciones se reparten el ancho a partes iguales; la elegida, rellena
 * en tinta, sobre una pista de vidrio.
 *
 * Es un `tablist`: cada opción es un `tab` con `aria-selected`, y quien lo usa
 * pone `role="tabpanel"` en lo que cambia (con `idPanel` las une).
 *
 * Dos sabores con la MISMA forma: `SelectorSegmentado` cambia un estado en el
 * navegador, y `SelectorSegmentadoDeEnlaces` cambia la dirección (cuando lo
 * que se ve lo calcula el servidor, como los filtros de Analítica).
 */

/*
 * La forma es la de Amanecer (2-nov-2026): la pista es la pastilla de vidrio
 * común (`.vidrio-pastilla`, `app/globals.css`) con 3 px de relleno; el
 * activo, una píldora RELLENA en tinta (`--color-brand-solid`, con su texto
 * `--color-brand-fg`; en oscuro se invierte sola); el inactivo, fg-muted (AA
 * sobre el vidrio). Texto 15/600. Del 28-oct al 2-nov fue el «Control
 * segmentado» del handoff de Nexo (pista surface-2 de radio 8 y el activo en
 * superficie con sombra).
 *
 * 40 de alto (`--control-chip`) con su diana de 44 (`.diana`) desde el 9-nov
 * (fase 2 del pulido): es la familia de los chips, una sola altura para toda
 * píldora de elección. Del 31-oct al 9-nov midió 44 (el suelo táctil lo da
 * ahora la diana, no la caja). La pista con su relleno da 46.
 * La pastilla no cambia: va con `inset-y-[3px]`, o sea que sigue la
 * altura que tenga la opción.
 *
 * EL FONDO DEL ACTIVO SE DESLIZA (fase 4 del movimiento): no lo pinta cada
 * opción sino UNA pastilla (`<Pastilla>`) que va detrás de todas y se mueve con
 * `translate` (compositor, sin CLS) de una a otra en `--dur-base` con el muelle
 * (`--ease-spring`). Sin medir nada: las opciones son columnas iguales
 * (`1fr`), así que su ancho y su paso salen de una cuenta en CSS con el
 * relleno (3 px) y el hueco (`--hueco`) de la pista. Con reduced-motion,
 * salta. En la variante de enlaces el servidor tarda en contestar: la pastilla
 * se mueve AL PULSAR (`onNavigate`, solo en navegación de cliente: con ⌘/Ctrl
 * no se mueve), y la verdad (`aria-current`) sigue siendo lo que diga el
 * servidor.
 */
/*
 * Bajo 360 px (pulido 10-nov): la letra baja a 4vw (12,8 a 320) y el relleno
 * de cada opción a 4 px. Con tres opciones dentro de una tarjeta de 320 cada
 * una deja ~73 px de texto: «Temporada» (los picos de Analítica) pedía 73 a
 * 13,4 y se cortaba en «Tempora…». Desde 375 no cambia nada (15 px y 8 px).
 */
/*
 * LOS TOKENS (23-dic-2026): pista, pulgar, su sombra, las etiquetas y los dos
 * radios salen de `--segmentado-*` y `--radio-segmentado*` (globals.css). De
 * serie siguen siendo la forma de Amanecer de arriba; el kit de Nexo pone el
 * de iOS: pista gris de radio 9, pulgar blanco con sombra de radio 7 (en
 * oscuro, pista oscura y pulgar más claro) y las etiquetas en tinta. El
 * relleno de la pista baja a 2 px, para que los radios sean concéntricos.
 * La caja sigue en 40 con su diana de 44.
 */
const carril =
  "relative grid gap-[var(--hueco)] border border-[color:var(--segmentado-pista-borde)] bg-[color:var(--segmentado-pista)] p-[2px] [--hueco:2px] rounded-[var(--radio-segmentado)]";
const columnas = (n: number) => ({ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` });
const opcion = (activa: boolean) =>
  cn(
    // `.diana` la deja en `relative`: por encima de la pastilla, que va posicionada.
    // Letra con tope por ancho (QA 9-nov, texto del sistema al 200 % a 320 px: las
    // etiquetas se salían de su columna) y el texto en su propio `truncate`: en un
    // flex el recorte con puntos solo funciona en un hijo.
    "diana inline-flex h-[var(--control-chip)] min-w-0 items-center justify-center rounded-[var(--radio-segmentado-pulgar)] px-2 text-[length:min(var(--fs-4-5),4vw)] font-semibold pulsable max-[359px]:px-1",
    activa
      ? "text-[color:var(--segmentado-activo-texto)]"
      : "text-[color:var(--segmentado-texto)] hover:text-[color:var(--color-fg)]",
  );

/** El fondo del activo: uno, detrás de las opciones, en la columna `indice`. */
function Pastilla({ indice, total }: { indice: number; total: number }) {
  if (indice < 0) return null;
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-y-[2px] left-[2px] rounded-[var(--radio-segmentado-pulgar)] bg-[color:var(--segmentado-pulgar)] [box-shadow:var(--segmentado-pulgar-sombra)] [transition:translate_var(--dur-base)_var(--ease-spring)] motion-reduce:[transition:none]"
      style={{
        width: `calc((100% - 4px - ${total - 1} * var(--hueco)) / ${total})`,
        translate: `calc(${indice} * (100% + var(--hueco))) 0`,
      }}
    />
  );
}

export interface OpcionSegmentada<T extends string> {
  id: T;
  etiqueta: string;
}

export function SelectorSegmentado<T extends string>({
  opciones,
  valor,
  onCambio,
  etiqueta,
  idPanel,
  className,
}: {
  opciones: readonly OpcionSegmentada<T>[];
  valor: T;
  onCambio: (id: T) => void;
  /** Nombre accesible del grupo («Deporte», «Periodo»). */
  etiqueta: string;
  /** Prefijo de los ids de los paneles que controla (`${idPanel}-${id}`). */
  idPanel?: string;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={etiqueta}
      className={cn(carril, className)}
      style={columnas(opciones.length)}
    >
      <Pastilla indice={opciones.findIndex((o) => o.id === valor)} total={opciones.length} />
      {opciones.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          id={idPanel ? `${idPanel}-tab-${o.id}` : undefined}
          aria-selected={valor === o.id}
          aria-controls={idPanel ? `${idPanel}-${o.id}` : undefined}
          // En una transición: así el panel que cambia con un
          // `<CambioDeContenido>` alrededor funde lo viejo con lo nuevo
          // (estilo iPhone, 20-dic-2026). Sin él, el cambio es igual de seco.
          onClick={() => startTransition(() => onCambio(o.id))}
          className={opcion(valor === o.id)}
        >
          <span className="min-w-0 truncate">{o.etiqueta}</span>
        </button>
      ))}
    </div>
  );
}

/**
 * El mismo selector, con enlaces: cada opción lleva a su dirección. Las
 * direcciones llegan YA calculadas (`href`) y no como función: lo pinta a menudo
 * un componente de servidor, y una función no puede cruzar a uno de cliente.
 */
export function SelectorSegmentadoDeEnlaces<T extends string | number>({
  opciones,
  valor,
  etiqueta,
  className,
}: {
  opciones: readonly { id: T; etiqueta: string; href: string }[];
  valor: T;
  etiqueta: string;
  className?: string;
}) {
  // Lo pulsado mientras el servidor contesta. Se apunta CONTRA qué valor se
  // pulsó: en cuanto el servidor trae otro, manda el suyo (sin efectos que lo
  // limpien).
  const [pulsado, setPulsado] = useState<{ desde: T; id: T } | null>(null);
  const elegido = pulsado && pulsado.desde === valor ? pulsado.id : valor;

  return (
    <nav aria-label={etiqueta} className={cn(carril, className)} style={columnas(opciones.length)}>
      <Pastilla indice={opciones.findIndex((o) => o.id === elegido)} total={opciones.length} />
      {opciones.map((o) => (
        <Link
          key={String(o.id)}
          href={o.href}
          scroll={false}
          aria-current={valor === o.id ? "true" : undefined}
          onNavigate={() => setPulsado({ desde: valor, id: o.id })}
          className={opcion(elegido === o.id)}
        >
          <span className="min-w-0 truncate">{o.etiqueta}</span>
        </Link>
      ))}
    </nav>
  );
}
