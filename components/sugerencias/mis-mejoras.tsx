/**
 * TEMPORAL — las mejoras que ha mandado el atleta (QUITAR-SUGERENCIAS.md):
 * fecha, tipo, pantalla y texto, de la más nueva a la más vieja. Solo las
 * suyas (la RLS de `nexo_sugerencias`).
 *
 * Con la base de iPhone (23-dic-2026): una tarjeta lisa con una fila por
 * mejora (arriba la fecha y la pantalla en gris, con «Fallo» o «Idea» en un
 * chip de radio 8 a la derecha; debajo, el texto en 15/22). Sin ninguna, o si
 * no se han podido leer, la misma tarjeta lo dice.
 */
import v from "@/components/cuenta/subpantallas.module.css";
import { CLASE_LISTA } from "@/components/cuenta/lista-de-ajustes";
import { fechaCorta } from "@/lib/sugerencias/sugerencias";
import type { MiSugerencia } from "@/lib/sugerencias/sugerencias-queries";

export function MisMejoras({ mejoras, hoy }: { mejoras: MiSugerencia[] | null; hoy: Date }) {
  if (mejoras === null) {
    return (
      <div className={CLASE_LISTA}>
        <p role="alert" className={v.nota} data-tono="error">
          No se han podido cargar. Recarga la página.
        </p>
      </div>
    );
  }
  if (mejoras.length === 0) {
    return (
      <div className={CLASE_LISTA}>
        <div className={v.vacio}>
          <p className={v.vacioTitulo}>Aún no has mandado ninguna</p>
          <p className={v.vacioTexto}>Cuando mandes un fallo o una idea, aparecerá aquí con su fecha.</p>
        </div>
      </div>
    );
  }
  return (
    <ul className={CLASE_LISTA}>
      {mejoras.map((m) => (
        <li key={m.id} className="flex flex-col gap-1 px-4 py-[11px]">
          <span className="flex items-center gap-2 text-[13px] leading-[18px] text-[color:var(--color-fg-subtle)]">
            <time dateTime={m.createdAt} className="flex-none tabular-nums">
              {fechaCorta(m.createdAt, hoy)}
            </time>
            {m.pantalla ? (
              <span className="min-w-0 flex-1 truncate" title={m.pantalla}>
                · {m.pantalla}
              </span>
            ) : (
              <span className="flex-1" />
            )}
            <span className={v.chip} data-tono={m.tipo === "fallo" ? "peligro" : undefined}>
              {m.tipo === "fallo" ? "Fallo" : "Idea"}
            </span>
          </span>
          <p className="text-[15px] leading-[22px] break-words whitespace-pre-line text-[color:var(--color-fg)]">{m.texto}</p>
        </li>
      ))}
    </ul>
  );
}
