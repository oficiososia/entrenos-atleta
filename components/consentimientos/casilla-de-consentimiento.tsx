/**
 * UNA CASILLA DE CONSENTIMIENTO: una caja que se marca (nunca viene marcada),
 * su texto literal —el que se guarda como prueba— y, debajo y FUERA de la
 * etiqueta, los enlaces que lo acompañan (términos, privacidad): un enlace
 * dentro de la etiqueta marcaría la casilla al tocarlo en el móvil.
 *
 * La usan el alta (`components/altas/cuestionario-de-alta.tsx`) y la pantalla
 * que los pide al entrar (`app/consentimientos/`). Es un `<input
 * type="checkbox">` de verdad (lo lee un formulario y el lector de pantalla),
 * a 24 con diana de 44 por toda la fila. Opcional: el rótulo lo dice.
 */
"use client";

import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function CasillaDeConsentimiento({
  id,
  nombre,
  titulo,
  texto,
  marcada,
  alCambiar,
  opcional = false,
  error,
  enlaces,
}: {
  id: string;
  /** Nombre del campo del formulario (vale «si» si está marcada). */
  nombre?: string;
  titulo: string;
  texto: string;
  marcada: boolean;
  alCambiar: (v: boolean) => void;
  opcional?: boolean;
  error?: string;
  enlaces?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5" id={`campo-${id}`}>
      <label
        htmlFor={`casilla-${id}`}
        className={cn(
          "flex min-h-11 cursor-pointer items-start gap-3 rounded-[var(--radio-control)] border p-3 pulsable",
          marcada
            ? "border-[color:var(--color-brand-solid)] bg-[color:var(--color-surface)]"
            : "border-[color:var(--color-border)] bg-[color:var(--color-surface)]",
          error && "border-[color:var(--color-danger-text)]",
        )}
      >
        <input
          id={`casilla-${id}`}
          name={nombre}
          value="si"
          type="checkbox"
          checked={marcada}
          onChange={(x) => alCambiar(x.target.checked)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `error-${id}` : undefined}
          className="mt-0.5 size-6 shrink-0 accent-[color:var(--color-brand-solid)]"
        />
        <span className="flex min-w-0 flex-col gap-1">
          <span className="flex flex-wrap items-baseline gap-x-2 text-[length:var(--fs-4)] font-semibold text-[color:var(--color-fg)]">
            {titulo}
            <span className="text-[length:var(--fs-2)] font-normal text-[color:var(--color-fg-subtle)]">
              {opcional ? "Opcional" : "Necesario"}
            </span>
          </span>
          <span className="text-[length:var(--fs-4)] leading-snug text-[color:var(--color-fg-muted)] [overflow-wrap:anywhere]">
            {texto}
          </span>
        </span>
      </label>
      {enlaces ? <div className="flex flex-wrap gap-x-4 px-1">{enlaces}</div> : null}
      {error ? (
        <span id={`error-${id}`} role="alert" className="px-1 text-[length:var(--fs-4)] text-[color:var(--color-danger-text)]">
          {error}
        </span>
      ) : null}
    </div>
  );
}

/** Los dos enlaces de la casilla de términos. */
export function EnlacesLegales() {
  const clase =
    "inline-flex min-h-11 items-center text-[length:var(--fs-4)] font-semibold underline underline-offset-4 pulsable";
  return (
    <>
      <a href="/terminos" target="_blank" rel="noopener noreferrer" className={clase}>
        Términos de uso
      </a>
      <a href="/privacidad" target="_blank" rel="noopener noreferrer" className={clase}>
        Política de privacidad
      </a>
    </>
  );
}
