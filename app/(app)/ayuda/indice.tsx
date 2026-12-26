import v from "@/components/cuenta/subpantallas.module.css";
import { DesplazableHorizontal } from "@/components/ui/desplazable-horizontal";

/**
 * El índice de la Guía: la tira de anclas que se desliza de lado (guía de
 * estilo §5), una por sección y, al final, «Palabras». Cada ancla es un chip
 * de radio 8 con diana de 44 (el chip mide 36; el enlace, 44).
 *
 * Aparte de la página para que `loading.tsx` pinte la MISMA tira (los títulos
 * de las secciones no dependen de ningún dato) y nada se mueva al llegar.
 */
export function IndiceDeLaGuia({ secciones }: { secciones: readonly { id: string; titulo: string }[] }) {
  return (
    <nav aria-label="Pantallas de la guía" className="pt-3">
      <DesplazableHorizontal
        etiqueta="Pantallas"
        anteriores="Ver pantallas anteriores"
        siguientes="Ver más pantallas"
        clasePista="flex gap-2"
      >
        {[...secciones.map((s) => ({ id: s.id, titulo: s.titulo })), { id: "palabras", titulo: "Palabras" }].map((s) => (
          <a key={s.id} href={`#${s.id}`} className={v.ancla}>
            <span>{s.titulo}</span>
          </a>
        ))}
      </DesplazableHorizontal>
    </nav>
  );
}
