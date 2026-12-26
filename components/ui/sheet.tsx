"use client";

import { memo, useEffect, useRef, useState, useSyncExternalStore, type ReactNode, type TransitionEvent } from "react";
import { createPortal } from "react-dom";

import { useEntradaDeTrazos } from "@/components/forma/entrada-de-trazos";
import type { OpcionesDeEntrada } from "@/components/forma/entrada";
import { cn } from "@/lib/utils";

import styles from "./sheet.module.css";
import { useArrastrarParaCerrar } from "./use-arrastrar-para-cerrar";
import { useBloquearScroll } from "./use-bloquear-scroll";

/**
 * Sheet — hoja inferior modal, anclada al shell (no al viewport).
 *
 * El prototipo la resuelve con un `<button>` a pantalla completa de fondo y
 * nada más. Aquí, además:
 *  · `role="dialog" aria-modal` y `aria-label`, para que el lector de pantalla
 *    anuncie que se ha abierto algo modal.
 *  · Escape cierra — SOLO la de arriba. Con dos hojas abiertas a la vez (el
 *    aviso de «Hoy» que sale solo encima de una que abrió el atleta) cada una
 *    escuchaba Escape en `document` y una pulsación cerraba las dos de golpe.
 *    `abiertas` es la pila: Escape y Tab los atiende la última que se abrió.
 *  · El foco entra en la hoja al abrir y vuelve al disparador al cerrar. Sin
 *    esto, quien navega con teclado sigue en la lista de detrás mientras la
 *    hoja tapa la pantalla. Si no hubo disparador (la hoja se abrió sola, como
 *    los avisos de «Hoy»), vuelve a `devolverFoco`; sin él, caía al principio
 *    de la página (26-oct-2026).
 *  · Y no se escapa: Tab y Mayús+Tab dan la vuelta dentro de la hoja
 *    (`atraparFoco`). Antes, tres Tab después de abrirla el foco ya estaba en
 *    la pantalla de detrás, que la hoja tapa.
 *  · SALE animada (30-oct-2026): al cerrar, la hoja baja hasta `--mov-sheet`
 *    y el fondo se desvanece en `--dur-base` con `--ease-in` (clase
 *    `saliendo`); al acabar se desmonta. Hasta entonces salía de golpe. Durante
 *    la salida la capa es `inert` y `aria-hidden`: para el lector de pantalla,
 *    el teclado y los tests ya está cerrada, y no se puede tocar. Su contenido
 *    se queda el de la última vez abierta (`<Congelado>`): quien la usa suele
 *    vaciarla al cerrar, y bajaría una hoja en blanco. Si se vuelve a abrir a
 *    mitad de salida, vuelve a subir desde donde esté (son transiciones, no
 *    animaciones que empiecen de cero).
 *  · Se cierra ARRASTRANDO hacia abajo con el dedo (`useArrastrarParaCerrar`),
 *    solo en móvil. El tirador de 36×4 sigue siendo decorativo para el lector
 *    de pantalla (ya está «Cerrar»): su objetivo táctil es la franja de 44 px
 *    de arriba de la hoja.
 *  · Mientras está abierta, la página de detrás no se desplaza ni rebota
 *    (`useBloquearScroll`).
 *  · ABIERTA, ESTÁ A LA VISTA POR DEFECTO (25-dic-2026): la entrada (subir
 *    desde abajo, el fundido del fondo) es un añadido que `useEntradaDeTrazos`
 *    arranca al montarse la capa y solo si va a correr. En una página que no
 *    pinta cuadros la hoja sale ya en su sitio. Reabrirla a mitad de su salida
 *    no la repite: la capa ya estaba montada.
 *
 * Forma del handoff de Nexo («Hoja inferior»): radio 20 solo arriba
 * (`--radius-sheet`), asa 36×4 en el color del borde, título 20/700
 * (`<SheetTitulo>`) y acciones —principal y secundaria a partes iguales,
 * terciaria debajo— (`<SheetAcciones>`). Las dos piezas son opcionales: quien
 * ya pinta su propio contenido sigue funcionando igual.
 */
export function Sheet({
  open,
  onClose,
  label,
  children,
  className,
  devolverFoco,
}: {
  open: boolean;
  onClose: () => void;
  /** Adónde va el foco al cerrar si la hoja se abrió sola, sin un botón que la abriera. */
  devolverFoco?: () => HTMLElement | null;
  /** Nombre accesible de la hoja (lo que hay dentro, en una línea). */
  label: string;
  children: ReactNode;
  className?: string;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const fondo = useRef<HTMLButtonElement>(null);
  const opener = useRef<Element | null>(null);
  // Por referencia: quien la usa suele pasar funciones nuevas en cada render, y
  // si fueran dependencias del efecto, el disparador se volvería a apuntar en
  // cada repintado (y acababa siendo la propia hoja, que desaparece al cerrar).
  const alCerrar = useRef(onClose);
  const destinoSinDisparador = useRef(devolverFoco);
  useEffect(() => {
    alCerrar.current = onClose;
    destinoSinDisparador.current = devolverFoco;
  });

  // Montada desde que se abre hasta que ACABA su salida. Se ajusta al pintar
  // cuando cambia `open` (el patrón de React para «estado que sigue a una
  // prop»): al abrir se monta en el mismo render; al cerrar se queda montada
  // y pasa a `saliendo` hasta que su transición termina.
  const [montada, setMontada] = useState(open);
  const [abiertaAntes, setAbiertaAntes] = useState(open);
  if (open !== abiertaAntes) {
    setAbiertaAntes(open);
    if (open) setMontada(true);
  }
  const saliendo = montada && !open;
  // La entrada es de la capa al MONTARSE, no de cada vez que `open` vuelve a cierto.
  const capaDeLaHoja = useEntradaDeTrazos(montada, DE_LA_HOJA);

  // Red de seguridad de la salida: si la transición no avisa (no había nada
  // que mover, o el navegador no la pinta), se desmonta igual.
  useEffect(() => {
    if (!saliendo) return;
    const t = window.setTimeout(() => setMontada(false), SALIDA_MAX_MS);
    return () => window.clearTimeout(t);
  }, [saliendo]);

  function alAcabarTransicion(e: TransitionEvent<HTMLDivElement>) {
    if (!saliendo || e.target !== e.currentTarget) return;
    if (PROPIEDADES_DE_SALIDA.has(e.propertyName)) setMontada(false);
  }

  useBloquearScroll(open);
  useArrastrarParaCerrar({ panel, fondo, activo: open, alCerrar: onClose });

  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement;
    panel.current?.focus();
    const yo = Symbol("hoja");
    abiertas.push(yo);

    function onKey(e: KeyboardEvent) {
      if (abiertas[abiertas.length - 1] !== yo) return;
      if (e.key === "Escape") alCerrar.current();
      if (e.key === "Tab") atraparFoco(e, panel.current);
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      abiertas.splice(abiertas.indexOf(yo), 1);
      const o = opener.current;
      const hubo = o instanceof HTMLElement && o !== document.body && o.isConnected;
      (hubo ? o : destinoSinDisparador.current?.())?.focus();
    };
  }, [open]);

  const capa = useSyncExternalStore(sinSuscripcion, capaDelShell, sinCapa);

  if (!montada) return null;

  const hoja = (
    <div
      ref={capaDeLaHoja}
      className={cn(styles.sheetLayer, saliendo && styles.saliendo)}
      // Su grupo en las View Transitions lo pone globals.css («LAS HOJAS»):
      // en un CSS module el nombre y la clase saldrían con hash.
      data-capa-hoja=""
      inert={saliendo}
      aria-hidden={saliendo || undefined}
    >
      <button
        ref={fondo}
        type="button"
        className={styles.scrim}
        onClick={onClose}
        aria-label="Cerrar"
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className={cn(styles.sheet, className)}
        onTransitionEnd={alAcabarTransicion}
      >
        <span className={styles.grabber} aria-hidden />
        <Congelado abierta={open}>{children}</Congelado>
      </div>
    </div>
  );
  // Al shell, no donde se declara: `.sheetLayer` es `position: absolute; inset: 0`
  // y se ancla al primer antepasado con posición. Dentro del `<Cielo>` de
  // Amanecer o de una tarjeta de vidrio (su `backdrop-filter` también hace de
  // contenedor) se quedaba encerrada en esa caja, se iba con el scroll y su
  // capa seguía tapando los toques (2-nov-2026). Sin shell (un test), en su sitio.
  return capa ? createPortal(hoja, capa) : hoja;
}

/** El shell (`data-capa-de-hojas`, `components/ui/app-shell.tsx`): donde se apilan las hojas. */
function capaDelShell(): Element | null {
  return document.querySelector("[data-capa-de-hojas]");
}
const sinCapa = () => null;
const sinSuscripcion = () => () => {};

/** El atributo que enciende la entrada en `sheet.module.css`; dura lo que sus animaciones y un margen. */
const DE_LA_HOJA: OpcionesDeEntrada = { atributo: "data-hoja-entrando" };

/** Lo que mueve la salida (móvil: `translate`; reduced-motion: `opacity`; escritorio: `opacity` y `scale`). */
const PROPIEDADES_DE_SALIDA = new Set(["translate", "opacity", "scale"]);
/** Tope de la salida, por encima de `--dur-base` (200 ms): pasado, se desmonta sin esperar. */
const SALIDA_MAX_MS = 400;

/**
 * El contenido de la hoja, quieto mientras sale: con `abierta = false` no se
 * vuelve a pintar y se queda lo último que se vio. Al reabrir, se pinta lo
 * nuevo.
 */
const Congelado = memo(
  function Congelado({ children }: { children: ReactNode; abierta: boolean }) {
    return <>{children}</>;
  },
  (_antes, ahora) => !ahora.abierta,
);

/** Las hojas abiertas, de la primera a la última: Escape y Tab son de la de arriba. */
const abiertas: symbol[] = [];

/** ¿Hay alguna hoja abierta? Para no abrir otra encima sin que nadie la pida (los avisos de «Hoy»). */
export function hayHojaAbierta(): boolean {
  return abiertas.length > 0;
}

/**
 * El título de la hoja (20/700). Es un `<h2>`: la hoja es una capa sobre la
 * página. Es su CABECERA para el gesto (`data-hoja-cabecera`): arrastrar desde
 * él hacia abajo baja la hoja aunque su contenido esté desplazado.
 */
export function SheetTitulo({ children, className, id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <h2 id={id} className={cn(styles.title, className)} data-hoja-cabecera>
      {children}
    </h2>
  );
}

/**
 * La descripción de la hoja, bajo `<SheetTitulo>`: 15/400 apagada. Una sola
 * forma para todas las hojas (QA A-12).
 */
export function SheetDescripcion({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn(styles.descripcion, className)}>{children}</p>;
}

/**
 * Las acciones de la hoja, en el orden del handoff: principal, secundaria (las
 * dos a partes iguales) y, si hay, la terciaria debajo. Se pasan como hijos en
 * ese orden; con una sola, ocupa el ancho entero.
 */
export function SheetAcciones({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn(styles.actions, className)}>{children}</div>;
}

const ENFOCABLES =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Tab en el último enfocable vuelve al primero, y Mayús+Tab en el primero, al último. */
function atraparFoco(e: KeyboardEvent, panel: HTMLElement | null) {
  if (!panel) return;
  const todos = Array.from(panel.querySelectorAll<HTMLElement>(ENFOCABLES));
  if (todos.length === 0) {
    e.preventDefault();
    return;
  }
  const primero = todos[0];
  const ultimo = todos[todos.length - 1];
  const activo = document.activeElement;
  const fuera = !panel.contains(activo);
  if (e.shiftKey && (activo === primero || activo === panel || fuera)) {
    e.preventDefault();
    ultimo.focus();
  } else if (!e.shiftKey && (activo === ultimo || fuera)) {
    e.preventDefault();
    primero.focus();
  }
}
