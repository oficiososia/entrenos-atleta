import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import type { ComponenteIcono } from "@/components/ui/icon";
import { Compartido, IR_AL_DETALLE } from "@/components/layout/transiciones";
import { cn } from "@/lib/utils";

import s from "./ajustes.module.css";

/**
 * Las listas agrupadas de Ajustes, con la base de iPhone (23-dic-2026): cada
 * grupo, su rótulo gris fuera, una tarjeta lisa con filas de 44 separadas por
 * un filete que empieza donde el texto, y un pie gris si hace falta explicar
 * algo. Cada fila: el cuadrado de color con su icono (o nada), el título, el
 * valor en gris a la derecha y el chevron. Las pintan `/ajustes` y las
 * subpantallas; los estilos, en `ajustes.module.css`.
 *
 * Las filas que no son un enlace (descargar, cerrar sesión, un interruptor)
 * usan las mismas clases: `CLASE_FILA` y las piezas de `piezasDeFila`. Las
 * que vienen de fuera (`<DescargarApp variante="fila">`, `<VerTutorial>`) ya
 * traen su forma y caben tal cual en la tarjeta.
 */

/** La fila táctil: su forma, el velo al pulsarla y el fondo al pasar el ratón. */
export const CLASE_FILA = cn(s.fila, "pulsable pulsable-fila hover:bg-[color:var(--color-surface-2)]");

/** La tarjeta lisa con las filas, para una lista sin rótulo (los sitios del tiempo). */
export const CLASE_LISTA = s.lista;

/**
 * El rótulo de un grupo, FUERA de su tarjeta (como los Ajustes de iOS), y el
 * pie que la explica. Y el título de una sección con grupos dentro.
 */
export const CLASE_ROTULO = s.rotulo;
export const CLASE_PIE = s.pie;
export const CLASE_SECCION = s.seccion;

/** La celda fija a la izquierda de una tabla que puede scrollear de lado (la del chip de la zona). */
export const CLASE_CELDA_FIJA = s.celdaFija;

/** Las piezas de dentro de una fila, para las que no son `<FilaDeAjustes>`. */
export const piezasDeFila = {
  icono: s.icono,
  texto: s.texto,
  titulo: s.tituloFila,
  detalle: s.detalle,
  valor: s.valor,
  falta: s.falta,
  accion: s.accion,
  chevron: s.chevron,
  peligro: s.peligro,
  centrada: s.centrada,
} as const;

/** El color del cuadrado de una fila (los de la maqueta; `ajustes.module.css`). */
export type ColorDeFila = "laton" | "azul" | "noche" | "verde" | "rojo";

/**
 * Los elementos compartidos de Ajustes: el cuadrado de una fila viaja a la
 * cabecera de su pantalla (`<CabeceraDeAjustes icono>`). Un nombre por pareja.
 */
export const COMPARTIDO_DE_AJUSTES = {
  zonas: "ajustes-zonas",
} as const;

/** La columna de grupos de una pantalla. */
export function GruposDeAjustes({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn(s.grupos, className)}>{children}</div>;
}

/** Un grupo: su rótulo (si lo lleva), la tarjeta con las filas y su pie. */
export function GrupoDeAjustes({
  id,
  titulo,
  pie,
  children,
  className,
  tour,
}: {
  id: string;
  /** Sin título, la tarjeta va sola con su aire (la de «Cerrar sesión»). */
  titulo?: string;
  /** La frase gris de debajo de la tarjeta. */
  pie?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Su ancla en el recorrido del tutorial (`components/bienvenida/recorrido.ts`). */
  tour?: string;
}) {
  return (
    <section
      aria-labelledby={titulo ? id : undefined}
      data-sin-rotulo={titulo ? undefined : ""}
      className={cn(s.grupo, className)}
    >
      {titulo ? (
        <h2 id={id} className={s.rotulo}>
          {titulo}
        </h2>
      ) : null}
      <div data-tour={tour} className={s.lista}>
        {children}
      </div>
      {pie ? typeof pie === "string" ? <p className={s.pie}>{pie}</p> : <div className={s.pie}>{pie}</div> : null}
    </section>
  );
}

/** Lo de dentro de una fila: cuadrado, texto, valor y chevron. */
export function ContenidoDeFila({
  icono: Icono,
  titulo,
  detalle,
  valor,
  falta,
  derecha,
  chevron = true,
  compartido,
}: {
  icono?: ComponenteIcono;
  titulo: ReactNode;
  detalle?: ReactNode;
  valor?: ReactNode;
  falta?: string;
  /** Lo que va a la derecha en lugar del valor (un icono de acción, un interruptor). */
  derecha?: ReactNode;
  chevron?: boolean;
  compartido?: string;
}) {
  const cuadrado = Icono ? <Icono className={s.icono} aria-hidden /> : null;
  return (
    <>
      {cuadrado && compartido ? <Compartido nombre={compartido}>{cuadrado}</Compartido> : cuadrado}
      <span className={s.texto}>
        <span className={s.tituloFila}>{titulo}</span>
        {falta ? <span className={s.falta}>{falta}</span> : null}
        {detalle ? <span className={s.detalle}>{detalle}</span> : null}
      </span>
      {valor ? <span className={s.valor}>{valor}</span> : null}
      {derecha}
      {chevron ? <ChevronRight className={s.chevron} strokeWidth={2.5} aria-hidden /> : null}
    </>
  );
}

/**
 * Una fila que lleva a otra pantalla. `valor`, el dato en gris a la derecha;
 * `falta`, el aviso ámbar corto que dice lo que le queda por decir a su
 * entrenador (a la derecha del título, o debajo si no cabe); `detalle`, la
 * línea gris de debajo.
 */
export function FilaDeAjustes({
  href,
  icono,
  color = "noche",
  titulo,
  detalle,
  valor,
  falta,
  peligro = false,
  tour,
  compartido,
}: {
  href: string;
  icono?: ComponenteIcono;
  /** El color de su cuadrado. */
  color?: ColorDeFila;
  titulo: string;
  detalle?: string;
  valor?: string;
  falta?: string;
  /** Lo que borra: en el token de peligro. */
  peligro?: boolean;
  tour?: string;
  /** El nombre con el que su cuadrado viaja a la cabecera de su pantalla. */
  compartido?: string;
}) {
  return (
    <Link
      href={href}
      transitionTypes={IR_AL_DETALLE}
      data-tour={tour}
      data-color={icono ? color : undefined}
      className={cn(CLASE_FILA, peligro && s.peligro)}
    >
      <ContenidoDeFila
        icono={icono}
        titulo={titulo}
        detalle={detalle}
        valor={valor}
        falta={falta}
        compartido={compartido}
      />
    </Link>
  );
}

/**
 * La silueta de una fila, para los `loading.tsx`: la MISMA caja que
 * `<FilaDeAjustes>` (su cuadrado, el hueco del título y el del valor). Al
 * llegar la pantalla solo cambia el gris por el texto: ni el alto de la fila
 * ni nada de alrededor.
 */
export function FilaDeAjustesEsqueleto({
  conCuadrado = true,
  ancho = "46%",
  conValor = true,
  conDetalle = false,
}: {
  conCuadrado?: boolean;
  /** El ancho del hueco del título. */
  ancho?: string;
  conValor?: boolean;
  conDetalle?: boolean;
}) {
  return (
    <div className={cn(s.fila, conCuadrado && s.conCuadrado)} aria-hidden>
      {conCuadrado ? <Skeleton className="size-[29px] flex-none rounded-[7px]" /> : null}
      <span className={s.texto}>
        <span className={cn(s.tituloFila, "flex h-[22px] items-center")} style={{ width: ancho }}>
          <Skeleton className="h-[13px] w-full" />
        </span>
        {conDetalle ? (
          <span className={cn(s.detalle, "flex h-[18px] items-center")}>
            <Skeleton className="h-[11px] w-3/5" />
          </span>
        ) : null}
      </span>
      {conValor ? <Skeleton className="h-3 w-[54px] flex-none" /> : null}
    </div>
  );
}

/**
 * Las piezas de los formularios de las subpantallas (`ajustes.module.css`,
 * «Formularios»): el campo sin caja dentro de una fila, la fila de bloque con
 * la etiqueta arriba, las opciones de marcar y el pie con el botón y el estado.
 */
/**
 * `ref` de un aviso que aparece tras guardar («Guardado», el error del
 * servidor): lo trae a la vista si quedó fuera, bajo el teclado o más abajo del
 * botón de la barra. Es una función estable, así que solo corre al montarse el
 * aviso, no en cada pintado.
 */
export function aLaVista(el: HTMLElement | null): void {
  el?.scrollIntoView({ block: "nearest" });
}

export const piezasDeFormulario = {
  /** `<input>` dentro de una fila: sin caja, a la derecha (o `data-izquierda`). */
  campo: s.campo,
  /** La cifra fuerte de un dato que no se toca, y su unidad en gris. */
  cifra: s.cifra,
  unidad: s.unidad,
  candado: s.candado,
  /** Fila de bloque: etiqueta arriba, control debajo. */
  bloque: s.bloque,
  etiqueta: s.etiqueta,
  ayuda: s.ayuda,
  /** `<textarea>` dentro de una fila de bloque. */
  area: s.area,
  /** El grupo de opciones de marcar (`data-siete` para los días) y cada una. */
  opciones: s.opciones,
  opcion: s.opcion,
  /** El pie: el botón compartido al ancho y la línea de estado (`data-tono`). */
  acciones: s.acciones,
  estado: s.estado,
} as const;
