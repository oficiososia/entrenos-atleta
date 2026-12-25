"use client";

import { useRef, useState } from "react";
import { HandHeart, MessageCircle } from "lucide-react";
import { toast } from "sonner";

import { aplaudir, quitarAplauso } from "@/app/(app)/grupo/actions";
import type { FilaFeed } from "@/lib/grupo-social/contrato";
import { cuantos } from "@/lib/grupo-social/pantalla";
import { EntradaDeTrazos } from "@/components/forma/entrada-de-trazos";
import { haptic } from "@/lib/ui/haptic";

import styles from "./pulso.module.css";

/**
 * EL APLAUSO de la pestaña Grupo. Las mismas acciones que el de siempre
 * (`aplaudir` / `quitarAplauso`, con su aviso push en `after()`), pero la
 * cuenta vive en el feed de `Pulso` (`onCambio`): así la tarjeta y el detalle
 * del entreno dicen lo mismo. OPTIMISTA: cambia al tocar y, si la base dice
 * que no, vuelve atrás con un aviso. Al aplaudir, el icono salta y la cifra
 * sube (con reduced-motion, quietos). Lo propio no se aplaude.
 */
export function Aplauso({
  item,
  onCambio,
}: {
  item: Pick<FilaFeed, "item_tipo" | "item_id" | "nombre" | "es_mio" | "yo_aplaudi" | "n_aplausos">;
  onCambio: (yo: boolean, n: number) => void;
}) {
  const [salto, setSalto] = useState(0);
  const enVuelo = useRef(false);

  async function cambiar() {
    if (item.es_mio || enVuelo.current) return;
    enVuelo.current = true;
    const antes = { yo: item.yo_aplaudi, n: item.n_aplausos };
    const quiere = !antes.yo;
    onCambio(quiere, Math.max(0, antes.n + (quiere ? 1 : -1)));
    if (quiere) setSalto((s) => s + 1);
    haptic(quiere ? "success" : "light");
    const volverAtras = (error: string) => {
      onCambio(antes.yo, antes.n);
      haptic("warning");
      toast.error(error);
    };
    try {
      const r = quiere ? await aplaudir(item.item_tipo, item.item_id) : await quitarAplauso(item.item_tipo, item.item_id);
      if (!r.ok) volverAtras(r.error);
      else onCambio(quiere, r.aplausos);
    } catch {
      volverAtras("No se pudo guardar tu aplauso. Comprueba tu conexión.");
    } finally {
      enVuelo.current = false;
    }
  }

  return (
    <button
      type="button"
      className={`pulsable ${styles.accion}`}
      aria-pressed={item.yo_aplaudi}
      data-salto={salto > 0 && item.yo_aplaudi}
      disabled={item.es_mio}
      onClick={() => void cambiar()}
      aria-label={
        item.es_mio
          ? cuantos(item.n_aplausos, "aplauso", "aplausos")
          : item.yo_aplaudi
            ? `Quitar tu aplauso (${item.n_aplausos})`
            : `Aplaudir a ${item.nombre} (${item.n_aplausos})`
      }
    >
      <HandHeart key={salto} className={styles.accionIcono} aria-hidden />
      {/* La cifra está escrita; sube (entra desde abajo) solo tras un toque, y solo si la animación va a correr. */}
      <EntradaDeTrazos como="span" key={`n${item.n_aplausos}`} className={styles.cuenta} activa={salto > 0}>
        {item.n_aplausos > 0 ? item.n_aplausos : null}
      </EntradaDeTrazos>
    </button>
  );
}

/** El botón de comentarios (abre la hoja de siempre, `HojaDeComentarios`). */
export function BotonComentarios({ n, onClick }: { n: number; onClick: () => void }) {
  return (
    <button type="button" className={`pulsable ${styles.accion}`} onClick={onClick} aria-label={`Comentarios (${n})`}>
      <MessageCircle className={styles.accionIcono} aria-hidden />
      <span className={styles.cuenta}>{n > 0 ? n : null}</span>
    </button>
  );
}
