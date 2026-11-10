/**
 * TEMPORAL — las mejoras que ha mandado el atleta (QUITAR-SUGERENCIAS.md):
 * fecha, tipo, pantalla y texto, de la más nueva a la más vieja. Solo las
 * suyas (la RLS de `nexo_sugerencias`).
 */
import { Badge } from "@/components/ui/badge";
import { CLASE_LISTA } from "@/components/cuenta/lista-de-ajustes";
import { fechaCorta } from "@/lib/sugerencias/sugerencias";
import type { MiSugerencia } from "@/lib/sugerencias/sugerencias-queries";

export function MisMejoras({ mejoras, hoy }: { mejoras: MiSugerencia[] | null; hoy: Date }) {
  if (mejoras === null) {
    return <p className="px-1 text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]">No se han podido cargar.</p>;
  }
  if (mejoras.length === 0) {
    return <p className="px-1 text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]">Aún no has mandado ninguna.</p>;
  }
  return (
    <ul className={CLASE_LISTA}>
      {mejoras.map((m) => (
        <li key={m.id} className="flex flex-col gap-1.5 px-4 py-3">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[length:var(--fs-1)] text-[color:var(--color-fg-muted)]">
            <time dateTime={m.createdAt} className="tabular-nums">
              {fechaCorta(m.createdAt, hoy)}
            </time>
            <Badge tone={m.tipo === "fallo" ? "danger" : "info"}>{m.tipo === "fallo" ? "Fallo" : "Idea"}</Badge>
            {m.pantalla ? <span className="min-w-0 truncate" title={m.pantalla}>{m.pantalla}</span> : null}
          </span>
          <p className="whitespace-pre-line break-words text-[length:var(--fs-4)] text-[color:var(--color-fg)]">{m.texto}</p>
        </li>
      ))}
    </ul>
  );
}
