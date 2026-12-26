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
 *
 * El aspecto es el del boceto de Entrar (23-dic-2026): tarjeta blanca de radio
 * 12 y casilla de radio 7 que se rellena de latón (`.module.css`). Los textos,
 * los enlaces y lo que se envía no han cambiado.
 */
"use client";

import type { ReactNode } from "react";
import { CircleAlert } from "lucide-react";

import { cn } from "@/lib/utils";

import styles from "./casilla-de-consentimiento.module.css";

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
    <div className={styles.bloque} id={`campo-${id}`}>
      <label htmlFor={`casilla-${id}`} className={cn("pulsable", styles.tarjeta)} data-mal={error ? "" : undefined}>
        <input
          id={`casilla-${id}`}
          name={nombre}
          value="si"
          type="checkbox"
          checked={marcada}
          onChange={(x) => alCambiar(x.target.checked)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `error-${id}` : undefined}
          className={styles.casilla}
        />
        <span className={styles.textos}>
          <span className={styles.titulo}>
            {titulo}
            <span className={styles.rotulo}>{opcional ? "Opcional" : "Necesario"}</span>
          </span>
          <span className={styles.texto}>{texto}</span>
        </span>
      </label>
      {error ? (
        <span id={`error-${id}`} role="alert" className={styles.error}>
          <CircleAlert size={16} aria-hidden />
          <span>{error}</span>
        </span>
      ) : null}
      {enlaces ? <div className={styles.enlaces}>{enlaces}</div> : null}
    </div>
  );
}

/** Los dos enlaces de la casilla de términos. */
export function EnlacesLegales() {
  const clase = cn("pulsable", styles.enlace);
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
