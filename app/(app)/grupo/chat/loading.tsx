import { EsqueletoDelChat } from "@/components/chat/esqueleto-del-chat";
import { Pantalla } from "@/components/layout/transiciones";

/**
 * El esqueleto del chat del grupo mientras `page.tsx` espera el hilo: la misma
 * forma que la pantalla real, con el hueco de las caras. `<Pantalla>` funde el
 * uno en la otra.
 */
export default function ChatDelGrupoLoading() {
  return (
    <Pantalla>
      <EsqueletoDelChat conAvatares />
    </Pantalla>
  );
}
