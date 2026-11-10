"use client";

import type { ComponentPropsWithoutRef, FormEvent } from "react";
import { Loader2, Search } from "lucide-react";

import { cn } from "@/lib/utils";

import styles from "./campo-de-busqueda.module.css";

/**
 * EL CAMPO DE BÚSQUEDA de la app (pulido 9-nov-2026): el campo y su botón de
 * buscar dentro de UNA cápsula, con los radios concéntricos (el del botón sale
 * del de la cápsula menos su relleno) y una sola altura (`--control-alto`).
 * Sustituye a la pareja suelta `<Input>` + `<Button size="icon">`, que tenía
 * alturas (48/44) y radios (6/8) distintos y no casaba. Reglas en
 * `docs/marca/GUIA-ESTILO-UI.md`.
 *
 *  · `forma`: `"pildora"` (por defecto, para ir suelta sobre la página o el
 *    cielo) o `"interior"`, que toma el `--radio-interior` de la caja
 *    `.concentrica` que la contiene (una tarjeta, el panel de sitios).
 *  · `material`: `"superficie"` (blanco con borde) o `"vidrio"` (la pastilla
 *    de vidrio de Amanecer, sobre el cielo).
 *  · `textoBoton`: sin él, el botón es la lupa (con su nombre accesible
 *    `etiquetaBoton`); con él, el texto («Buscar»).
 *
 * Es un `<form role="search">`: Enter busca. Quien lo usa decide qué pasa
 * (`alBuscar`) y lleva el texto (`valor`/`alCambiar`).
 *
 * `botonDesactivado` APAGA el botón (se ve gris, `aria-disabled`) pero NO lo
 * desactiva: un botón de envío `disabled` bloquea también el Enter del campo,
 * y con menos de 2 letras Enter no hacía nada y el aviso «Escribe al menos 2
 * letras…» de quien valida no salía nunca (9-nov, grupo D). Enter y el clic
 * siguen llamando a `alBuscar`, que valida y explica. Solo `buscando` lo
 * desactiva de verdad (para no buscar dos veces).
 */
export function CampoDeBusqueda({
  valor,
  alCambiar,
  alBuscar,
  etiqueta,
  placeholder,
  etiquetaBoton = "Buscar",
  textoBoton,
  buscando = false,
  botonDesactivado = false,
  invalido = false,
  forma = "pildora",
  material = "superficie",
  className,
  campo,
}: {
  valor: string;
  alCambiar: (valor: string) => void;
  alBuscar: () => void;
  /** Nombre accesible del campo (no se ve: el placeholder hace de pista). */
  etiqueta: string;
  placeholder?: string;
  etiquetaBoton?: string;
  textoBoton?: string;
  buscando?: boolean;
  botonDesactivado?: boolean;
  invalido?: boolean;
  forma?: "pildora" | "interior";
  material?: "superficie" | "vidrio";
  className?: string;
  /** Lo demás del `<input>` (maxLength, autoComplete, autoFocus…). */
  campo?: Omit<ComponentPropsWithoutRef<"input">, "value" | "onChange" | "type" | "className" | "placeholder">;
}) {
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (buscando) return;
    alBuscar();
  };

  return (
    <form
      role="search"
      onSubmit={enviar}
      className={cn(styles.capsula, material === "vidrio" && "vidrio-pastilla", className)}
      data-material={material}
      data-invalido={invalido || undefined}
      data-forma={forma}
    >
      <input
        type="search"
        enterKeyHint="search"
        {...campo}
        value={valor}
        onChange={(e) => alCambiar(e.target.value)}
        placeholder={placeholder}
        aria-label={etiqueta}
        aria-invalid={invalido || undefined}
        className={cn("campo", styles.campo)}
      />
      <button
        type="submit"
        className={cn("pulsable", styles.boton)}
        data-con-texto={textoBoton ? "" : undefined}
        aria-label={textoBoton ? undefined : etiquetaBoton}
        aria-busy={buscando || undefined}
        disabled={buscando}
        aria-disabled={(!buscando && botonDesactivado) || undefined}
      >
        {buscando ? (
          <Loader2 className={cn(styles.icono, "animate-spin")} aria-hidden />
        ) : (
          !textoBoton && <Search className={styles.icono} aria-hidden />
        )}
        {textoBoton}
      </button>
    </form>
  );
}
