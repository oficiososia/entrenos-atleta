import { SelectorSegmentadoDeEnlaces } from "@/components/ui/selector-segmentado";

import styles from "./grupo.module.css";

/**
 * Arriba de `/grupo`, `/grupo/chat` y `/coach`: **Grupo** · **Chat** ·
 * **Entrenador** (Grupo primero desde el rediseño «Pulso», 23-dic-2026) (1-nov-2026 la pestaña «Coach» pasó a «Grupo» con el chat
 * del entrenador dentro; 11-nov-2026 llega el chat DEL GRUPO, primera vista).
 * Son rutas y no un estado: los avisos push apuntan a `/grupo/chat` y `/coach`.
 *
 * Solo se pinta si el atleta tiene grupo; sin grupo, la pestaña lleva directo
 * al chat (`app/(app)/grupo/page.tsx` redirige) y no hay nada que elegir.
 */
export function SelectorDeVista({ vista }: { vista: "chat" | "grupo" | "entrenador" }) {
  return (
    <div className={styles.selector}>
      <SelectorSegmentadoDeEnlaces
        etiqueta="Vista"
        valor={vista}
        opciones={[
          { id: "grupo", etiqueta: "Grupo", href: "/grupo" },
          { id: "chat", etiqueta: "Chat", href: "/grupo/chat" },
          { id: "entrenador", etiqueta: "Entrenador", href: "/coach" },
        ]}
      />
    </div>
  );
}
