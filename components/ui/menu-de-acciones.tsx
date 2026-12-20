"use client";

/**
 * EL MENÚ «⋯» — las acciones que no deben estar a un toque (fase 6, 31-oct).
 *
 * Lo pide la acción destructiva: «Eliminar» un objetivo estaba como botón
 * visible al lado de «Editar», a 8 px, y el dedo que va a editar puede caer en
 * él. Ahora vive aquí dentro y la confirmación de después sigue igual. Lo usa
 * `app/(app)/objetivos/event-row.tsx`; no hay otro menú desplegable en la app.
 *
 * Un botón de icono de 44×44 (`size="icon"`) con `aria-haspopup="menu"` y
 * `aria-expanded`, y un `role="menu"` con sus `menuitem`:
 *   · al abrir, el foco va al primer elemento;
 *   · ↑/↓ (y Inicio/Fin) se mueven entre ellos;
 *   · Escape cierra y devuelve el foco al botón; Tab cierra y sigue;
 *   · un toque fuera cierra.
 * Al elegir, el menú se cierra y el foco vuelve al botón ANTES de la acción:
 * si la acción abre un diálogo (`AlertDialog`), el diálogo guarda el botón
 * como el sitio al que devolver el foco al cerrarse.
 *
 * Se abre HACIA ARRIBA y pegado a la derecha del botón: el botón va al pie de
 * su tarjeta, y hacia abajo taparía la tarjeta siguiente o, en la última, se
 * metería bajo la barra de pestañas. Borde y superficie, sin sombra (marca).
 * En la cabecera de una pantalla (la ficha de un segmento) no hay sitio
 * arriba: `abre="abajo"`; y si esa cabecera va sobre el cielo, `tono="cielo"`
 * pone el botón en su tinta (`--cielo-tx`).
 */
import { Ellipsis } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface AccionDelMenu {
  etiqueta: string;
  icono?: ReactNode;
  /** Acción destructiva: en la tinta de peligro. */
  peligro?: boolean;
  alElegir: () => void;
}

const ELEMENTO = '[role="menuitem"]:not(:disabled)';

export function MenuDeAcciones({
  acciones,
  etiqueta = "Más acciones",
  disabled,
  abre = "arriba",
  tono,
  className,
}: {
  acciones: readonly AccionDelMenu[];
  /** Nombre accesible del botón. */
  etiqueta?: string;
  disabled?: boolean;
  /** Hacia dónde se despliega. */
  abre?: "arriba" | "abajo";
  /** `"cielo"`: el botón va sobre el cielo de Amanecer. */
  tono?: "cielo";
  className?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!abierto) return;
    menu.current?.querySelector<HTMLElement>(ELEMENTO)?.focus();
    function alTocarFuera(e: PointerEvent) {
      if (!raiz.current?.contains(e.target as Node)) setAbierto(false);
    }
    document.addEventListener("pointerdown", alTocarFuera);
    return () => document.removeEventListener("pointerdown", alTocarFuera);
  }, [abierto]);

  function cerrarYVolver() {
    setAbierto(false);
    boton.current?.focus();
  }

  function alTeclear(e: KeyboardEvent<HTMLDivElement>) {
    if (!abierto) return;
    const elementos = Array.from(menu.current?.querySelectorAll<HTMLElement>(ELEMENTO) ?? []);
    const actual = elementos.indexOf(document.activeElement as HTMLElement);
    const ir = (i: number) => {
      e.preventDefault();
      elementos[(i + elementos.length) % elementos.length]?.focus();
    };
    switch (e.key) {
      case "Escape":
        e.preventDefault();
        cerrarYVolver();
        break;
      case "ArrowDown":
        ir(actual + 1);
        break;
      case "ArrowUp":
        ir(actual - 1);
        break;
      case "Home":
        ir(0);
        break;
      case "End":
        ir(elementos.length - 1);
        break;
      case "Tab":
        setAbierto(false);
        break;
    }
  }

  return (
    <div ref={raiz} className={cn("relative", className)} onKeyDown={alTeclear}>
      <Button
        ref={boton}
        type="button"
        variant="ghost"
        size="icon"
        aria-label={etiqueta}
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-controls={abierto ? id : undefined}
        disabled={disabled}
        onClick={() => setAbierto((a) => !a)}
        className={
          tono === "cielo"
            ? "text-[color:var(--cielo-tx)] hover:text-[color:var(--cielo-tx)]"
            : "text-[color:var(--color-fg-muted)] hover:text-[color:var(--color-fg)]"
        }
      >
        <Ellipsis className="size-5" aria-hidden />
      </Button>
      {abierto && (
        <div
          ref={menu}
          id={id}
          role="menu"
          aria-label={etiqueta}
          className={cn(
            "aparecer absolute right-0 z-20 flex min-w-44 flex-col rounded-[var(--radio-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-1 supports-[backdrop-filter:blur(1px)]:bg-[color:color-mix(in_srgb,var(--color-surface)_88%,transparent)] supports-[backdrop-filter:blur(1px)]:backdrop-blur-xl supports-[backdrop-filter:blur(1px)]:backdrop-saturate-150",
            abre === "abajo" ? "top-full mt-1" : "bottom-full mb-1",
          )}
        >
          {acciones.map((a) => (
            <button
              key={a.etiqueta}
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => {
                cerrarYVolver();
                a.alElegir();
              }}
              className={cn(
                "flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-[var(--radio-pequeno)] px-3 text-left text-[length:var(--fs-4)] font-semibold whitespace-nowrap pulsable",
                a.peligro
                  ? "text-[color:var(--color-danger-text)] hover:bg-[color:var(--color-danger)]/10"
                  : "text-[color:var(--color-fg)] hover:bg-[color:var(--color-surface-2)]",
              )}
            >
              {a.icono}
              {a.etiqueta}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
