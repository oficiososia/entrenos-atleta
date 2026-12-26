import { SelectorSegmentadoDeEnlaces } from "@/components/ui/selector-segmentado";

import styles from "./grupo.module.css";

/**
 * Arriba de `/grupo` y `/grupo/mensajes`: **Grupo** · **Mensajes**.
 *
 * Hasta el chat nuevo (23-dic-2026) eran tres: Grupo · Chat · Entrenador, y
 * cada chat se abría DENTRO de la pestaña, con el segmentado encima. Ahora una
 * conversación es una pantalla empujada, con su barra y su «volver», y el
 * segundo segmento es la lista de conversaciones (la del entrenador y la del
 * grupo). Las rutas de los chats no cambian (`/coach`, `/grupo/chat`): los
 * avisos push apuntan a ellas.
 *
 * Solo se pinta si el atleta tiene grupo; sin grupo, la pestaña lleva directo
 * al chat del entrenador (`app/(app)/grupo/page.tsx` redirige) y no hay nada
 * que elegir.
 */
export function SelectorDeVista({ vista }: { vista: "grupo" | "mensajes" }) {
  return (
    <div className={styles.selector}>
      <SelectorSegmentadoDeEnlaces
        etiqueta="Vista"
        valor={vista}
        opciones={[
          { id: "grupo", etiqueta: "Grupo", href: "/grupo" },
          { id: "mensajes", etiqueta: "Mensajes", href: "/grupo/mensajes" },
        ]}
      />
    </div>
  );
}
