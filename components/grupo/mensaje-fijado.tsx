import Link from "next/link";
import { Pin } from "lucide-react";

import type { AnuncioFijado } from "@/lib/grupo-chat/contrato";
import { autorDelAnuncio } from "@/lib/grupo-chat/entrenador-a-la-vista";

import styles from "./pulso.module.css";

/**
 * EL MENSAJE FIJADO del entrenador: el anuncio más reciente fijado en el chat
 * del grupo (`grupo_chat_fijados`, el mismo de siempre), en una tarjeta con el
 * azul del entrenador que lleva al chat. Si hay más de uno, lo dice. Lo ve
 * cualquier miembro, comparta o no. Las fotos se ven en el chat.
 */
export function MensajeFijado({ anuncios }: { anuncios: AnuncioFijado[] }) {
  const [a] = anuncios;
  if (!a) return null;
  const autor = autorDelAnuncio(a.autorNombre);
  const mas = anuncios.length - 1;
  return (
    <Link href="/grupo/chat" className={`pulsable ${styles.fijado}`} aria-label={`Fijado por ${autor}: ${a.cuerpo || "una foto"}. Abrir el chat del grupo`}>
      <span className={styles.fijadoIcono} aria-hidden>
        <Pin size={18} />
      </span>
      <span>
        <span className={styles.fijadoQuien}>
          {autor} · fijado{mas > 0 ? ` · y ${mas} más` : ""}
        </span>
        <span className={styles.fijadoTexto}>{a.cuerpo || "Ha fijado una foto en el chat del grupo."}</span>
      </span>
    </Link>
  );
}
