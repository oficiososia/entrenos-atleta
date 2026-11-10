"use client";

import { useRef, useState } from "react";
import { HandHeart } from "lucide-react";
import { toast } from "sonner";

import { aplaudir, quitarAplauso } from "@/app/(app)/grupo/actions";
import type { FilaFeed } from "@/lib/grupo-social/contrato";
import { cuantos } from "@/lib/grupo-social/pantalla";
import { haptic } from "@/lib/ui/haptic";
import { buttonClassName } from "@/components/ui/button-clases";
import { cn } from "@/lib/utils";

import styles from "./boton-de-aplauso.module.css";

/**
 * EL APLAUSO a un ítem del grupo, UNO para toda la app: el feed de `/grupo`
 * (`feed.tsx`) y «Tu grupo» en Hoy (`components/hoy/grupo-en-hoy.tsx`).
 *
 * El botón compacto del sistema (`sm`, 40 + diana de 44) con icono de 20 (no un emoji: B-04) y la cifra en un hueco
 * fijo, para que la fila no baile; marcado, la variante `oro` sin su halo y, al pulsarlo, la mano rebota. Es OPTIMISTA: cambia al tocar, se confirma con la base
 * (`aplaudir` / `quitarAplauso`) y, si falla, vuelve atrás con un aviso. Con
 * `conDeshacer`, tras aplaudir sale un aviso con «Deshacer». No se puede
 * aplaudir lo propio (la base tampoco lo deja).
 *
 * La cuenta es suya desde que se monta: quien lo pinta le pasa el ítem tal
 * como llegó y le pone `key` por ítem.
 */

const AVISO_DESHACER_MS = 4000;

/**
 * La forma de la pastilla, para el botón que va al lado (los comentarios del
 * feed): el botón compacto del sistema (`sm`: píldora de 40 con diana de 44).
 */
export const CLASE_PASTILLA_DEL_GRUPO = cn(buttonClassName({ variant: "outline", size: "sm" }), styles.pastilla);
export const CLASE_ICONO_DEL_GRUPO = styles.icono;
export const CLASE_CIFRA_DEL_GRUPO = styles.cifra;

type Item = Pick<FilaFeed, "item_tipo" | "item_id" | "nombre" | "es_mio" | "yo_aplaudi" | "n_aplausos">;

export function BotonDeAplauso({ item, conDeshacer = false }: { item: Item; conDeshacer?: boolean }) {
  const [estado, setEstado] = useState({ yo: item.yo_aplaudi, n: item.n_aplausos });
  // Solo rebota el que se acaba de pulsar, no el que ya venía marcado.
  const [rebote, setRebote] = useState(false);
  const enVuelo = useRef(false);

  async function cambiar(antes: { yo: boolean; n: number }, quiere: boolean, deshacer: boolean) {
    if (item.es_mio || enVuelo.current) return;
    enVuelo.current = true;
    setEstado({ yo: quiere, n: Math.max(0, antes.n + (quiere ? 1 : -1)) });
    setRebote(quiere);
    haptic(quiere ? "success" : "light");
    const volverAtras = (error: string) => {
      setEstado(antes);
      setRebote(false);
      haptic("warning");
      toast.error(error);
    };
    try {
      const r = quiere ? await aplaudir(item.item_tipo, item.item_id) : await quitarAplauso(item.item_tipo, item.item_id);
      if (!r.ok) {
        volverAtras(r.error);
        return;
      }
      const ahora = { yo: quiere, n: r.aplausos };
      setEstado(ahora);
      if (quiere && deshacer) {
        toast.success(`Aplaudiste a ${item.nombre}`, {
          duration: AVISO_DESHACER_MS,
          action: { label: "Deshacer", onClick: () => void cambiar(ahora, false, false) },
        });
      }
    } catch {
      // Sin red (la acción ni llegó): lo mismo que un «no» de la base.
      volverAtras("No se pudo guardar tu aplauso. Comprueba tu conexión.");
    } finally {
      enVuelo.current = false;
    }
  }

  return (
    <button
      type="button"
      className={cn(buttonClassName({ variant: estado.yo ? "oro" : "outline", size: "sm" }), styles.pastilla)}
      aria-pressed={estado.yo}
      data-rebote={rebote && estado.yo}
      disabled={item.es_mio}
      onClick={() => void cambiar(estado, !estado.yo, conDeshacer)}
      aria-label={
        item.es_mio
          ? cuantos(estado.n, "aplauso", "aplausos")
          : estado.yo
            ? `Quitar tu aplauso (${estado.n})`
            : `Aplaudir a ${item.nombre} (${estado.n})`
      }
    >
      <HandHeart className={styles.icono} aria-hidden />
      <span className={styles.cifra}>{estado.n > 0 ? estado.n : null}</span>
    </button>
  );
}
