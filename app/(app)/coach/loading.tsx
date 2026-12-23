import { EsqueletoDelChat } from "@/components/chat/esqueleto-del-chat";
import { Pantalla } from "@/components/layout/transiciones";

/**
 * El esqueleto de la conversación con el entrenador mientras `page.tsx` espera
 * el hilo. Tiene la forma exacta de la pantalla real (mismas clases de marco,
 * barra, hilo y campo): al llegar los datos, `<Pantalla>` funde el uno en la
 * otra y nada cambia de sitio.
 */
export default function CoachLoading() {
  return (
    <Pantalla>
      <EsqueletoDelChat />
    </Pantalla>
  );
}
