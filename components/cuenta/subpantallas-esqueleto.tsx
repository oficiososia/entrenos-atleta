import type { CSSProperties } from "react";

/**
 * Líneas de texto en hueso para los `loading.tsx` de las subpantallas de
 * Ajustes: cada una ocupa el alto de SU línea (20 la descripción de la
 * cabecera, 18 el pie de un grupo, 22 el texto de una tarjeta), así que al
 * llegar el texto nada cambia de sitio.
 *
 * Son `<span>` y no el `<Skeleton>` de la casa (un `<div>`): van DENTRO del
 * `<p>` de la descripción de `<CabeceraDeAjustes>` y del pie de
 * `<GrupoDeAjustes>`, donde un `<div>` no puede ir.
 */
export function LineasEnHueso({
  anchos,
  alto = 18,
}: {
  /** El ancho de cada línea («100%», «62%»…): tantas líneas como anchos. */
  anchos: readonly string[];
  /** El alto de línea del texto al que sustituyen, en px. */
  alto?: number;
}) {
  return (
    <>
      {anchos.map((ancho, i) => (
        <span key={i} className="flex items-center" style={{ height: alto } as CSSProperties} aria-hidden>
          <span className="esqueleto block h-[11px] max-w-full rounded-md bg-[color:var(--color-surface-2)]" style={{ width: ancho }} />
        </span>
      ))}
    </>
  );
}
