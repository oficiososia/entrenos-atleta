import { SelectorSegmentadoDeEnlaces } from "@/components/ui/selector-segmentado";

import styles from "./grupo.module.css";

/**
 * Arriba de `/grupo` y de `/coach`: **Grupo** · **Entrenador** (decisión del
 * dueño, 1-nov-2026: la pestaña «Coach» pasa a ser «Grupo» y el chat queda
 * dentro como segunda vista). Son dos rutas y no un estado: `/coach` sigue
 * siendo el chat porque los avisos ya enviados apuntan ahí.
 *
 * Solo se pinta si el atleta tiene grupo; sin grupo, la pestaña lleva directo
 * al chat (`app/(app)/grupo/page.tsx` redirige) y no hay nada que elegir.
 */
export function SelectorDeVista({ vista }: { vista: "grupo" | "entrenador" }) {
  return (
    <div className={styles.selector}>
      <SelectorSegmentadoDeEnlaces
        etiqueta="Vista"
        valor={vista}
        opciones={[
          { id: "grupo", etiqueta: "Grupo", href: "/grupo" },
          { id: "entrenador", etiqueta: "Entrenador", href: "/coach" },
        ]}
      />
    </div>
  );
}
