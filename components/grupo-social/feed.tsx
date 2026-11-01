"use client";

import { useRef, useState, useTransition } from "react";
import { Medal } from "lucide-react";
import { toast } from "sonner";

import { aplaudir, cargarMasFeed, quitarAplauso } from "@/app/(app)/grupo/actions";
import { SportIcon } from "@/components/icons/sport";
import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import type { FilaFeed } from "@/lib/grupo-social/contrato";
import { deporteDe, diaYFranja, metaDeEntreno, tituloDeItemInsignia } from "@/lib/grupo-social/pantalla";
import { haptic } from "@/lib/ui/haptic";

import { HojaDeComentarios } from "./comentarios";
import styles from "./grupo.module.css";

/**
 * EL FEED del grupo: lo hecho por los compañeros que comparten (y lo propio),
 * mezclado con las insignias ganadas, del más reciente al más antiguo
 * (`grupo_feed`; «Cargar más» pide la página siguiente con el `cursor_feed`
 * de la última).
 *
 * 👏 es OPTIMISTA: cambia al tocar, se confirma con la base y, si falla,
 * vuelve atrás con un aviso; tras aplaudir, un aviso con «Deshacer». No se
 * puede aplaudir lo propio (la base tampoco lo deja). 💬 abre la hoja de
 * comentarios (`comentarios.tsx`).
 */

const AVISO_DESHACER_MS = 4000;

const clave = (f: Pick<FilaFeed, "item_tipo" | "item_id">) => `${f.item_tipo}:${f.item_id}`;

const DISCIPLINAS = new Set(["natacion", "ciclismo", "carrera"]);

export function Feed({ inicial, hoy, pagina }: { inicial: FilaFeed[]; hoy: string; pagina: number }) {
  const [items, setItems] = useState<FilaFeed[]>(inicial);
  const [hayMas, setHayMas] = useState(inicial.length >= pagina);
  const [falloAlCargar, setFalloAlCargar] = useState(false);
  const [cargando, empezarCarga] = useTransition();
  const [abierto, setAbierto] = useState<FilaFeed | null>(null);
  const enVuelo = useRef(new Set<string>());

  function actualizar(k: string, cambio: Partial<FilaFeed>) {
    setItems((xs) => xs.map((x) => (clave(x) === k ? { ...x, ...cambio } : x)));
  }

  async function cambiarAplauso(item: FilaFeed, quiere: boolean, conDeshacer: boolean) {
    const k = clave(item);
    if (item.es_mio || enVuelo.current.has(k)) return;
    enVuelo.current.add(k);
    // `item` es la foto de ANTES del toque: si la base dice que no, se vuelve a ella.
    actualizar(k, { yo_aplaudi: quiere, n_aplausos: Math.max(0, item.n_aplausos + (quiere ? 1 : -1)) });
    haptic(quiere ? "success" : "light");
    try {
      const r = quiere ? await aplaudir(item.item_tipo, item.item_id) : await quitarAplauso(item.item_tipo, item.item_id);
      if (!r.ok) {
        actualizar(k, { yo_aplaudi: item.yo_aplaudi, n_aplausos: item.n_aplausos });
        haptic("warning");
        toast.error(r.error);
        return;
      }
      actualizar(k, { yo_aplaudi: quiere, n_aplausos: r.aplausos });
      if (quiere && conDeshacer) {
        toast.success(`Aplaudiste a ${item.nombre}`, {
          duration: AVISO_DESHACER_MS,
          action: {
            label: "Deshacer",
            onClick: () => void cambiarAplauso({ ...item, yo_aplaudi: true, n_aplausos: r.aplausos }, false, false),
          },
        });
      }
    } finally {
      enVuelo.current.delete(k);
    }
  }

  function cargarMas() {
    const ultima = items[items.length - 1];
    if (!ultima) return;
    setFalloAlCargar(false);
    empezarCarga(async () => {
      const r = await cargarMasFeed(ultima.cursor_feed);
      if (r.estado !== "ok") {
        setFalloAlCargar(true);
        return;
      }
      setItems((xs) => {
        const vistos = new Set(xs.map(clave));
        return [...xs, ...r.datos.filter((d) => !vistos.has(clave(d)))];
      });
      setHayMas(r.datos.length >= pagina);
    });
  }

  if (items.length === 0) {
    return <p className={styles.textoSuave}>Aún no hay entrenos compartidos en tu grupo. Cuando alguien termine uno, saldrá aquí.</p>;
  }

  return (
    <>
      <ul className={styles.feed}>
        {items.map((f) => (
          <li key={clave(f)} className={`${styles.tarjeta} ${styles.item}`}>
            <div className={styles.itemCabecera}>
              <span className={styles.itemNombre}>{f.es_mio ? "Tú" : f.nombre}</span>
              <span className={styles.itemCuando}>{diaYFranja(f.dia, f.franja, hoy)}</span>
            </div>

            {f.item_tipo === "insignia" ? (
              <div className={styles.itemInsignia}>
                <span className={styles.medalla} aria-hidden>
                  <Medal className="size-5" />
                </span>
                <p className={styles.itemTitulo}>
                  {f.es_mio ? "Ganaste" : "Ganó"} «{tituloDeItemInsignia(f)}»
                </p>
              </div>
            ) : (
              <>
                <Deporte deporte={f.deporte} />
                {f.titulo ? <p className={styles.itemTitulo}>{f.titulo}</p> : null}
                {metaDeEntreno(f) ? <p className={styles.itemMeta}>{metaDeEntreno(f)}</p> : null}
              </>
            )}

            <div className={styles.acciones}>
              <button
                type="button"
                className={`${styles.accion} pulsable`}
                aria-pressed={f.yo_aplaudi}
                disabled={f.es_mio}
                onClick={() => void cambiarAplauso(f, !f.yo_aplaudi, true)}
                aria-label={
                  f.es_mio
                    ? `${f.n_aplausos} aplausos`
                    : f.yo_aplaudi
                      ? `Quitar tu aplauso (${f.n_aplausos})`
                      : `Aplaudir a ${f.nombre} (${f.n_aplausos})`
                }
              >
                <span className={styles.emoji} aria-hidden>
                  👏
                </span>
                {f.n_aplausos > 0 ? f.n_aplausos : null}
              </button>
              <button
                type="button"
                className={`${styles.accion} pulsable`}
                onClick={() => setAbierto(f)}
                aria-label={`Comentarios (${f.n_comentarios})`}
              >
                <span className={styles.emoji} aria-hidden>
                  💬
                </span>
                {f.n_comentarios > 0 ? f.n_comentarios : null}
              </button>
            </div>
          </li>
        ))}
      </ul>

      {falloAlCargar ? (
        <p className={styles.textoSuave} role="alert">
          No se pudieron traer más entrenos. Comprueba tu conexión.
        </p>
      ) : null}
      {hayMas ? (
        <Button variant="outline" className={styles.cargarMas} onClick={cargarMas} disabled={cargando} aria-busy={cargando}>
          {cargando ? "Cargando…" : falloAlCargar ? "Reintentar" : "Cargar más"}
        </Button>
      ) : null}

      <HojaDeComentarios
        item={abierto}
        onClose={() => setAbierto(null)}
        onCuenta={(k, n) => actualizar(k, { n_comentarios: n })}
      />
    </>
  );
}

function Deporte({ deporte }: { deporte: string | null }) {
  const d = deporteDe(deporte);
  if (!d) return null;
  return (
    <span className={styles.itemDeporte} style={d.color ? { color: d.color } : undefined}>
      {deporte && DISCIPLINAS.has(deporte) ? (
        <SportIcon discipline={deporte as "natacion" | "ciclismo" | "carrera"} size={18} />
      ) : deporte === "gimnasio" ? (
        <Icon name="fuerza" size={18} />
      ) : null}
      {d.etiqueta}
    </span>
  );
}
