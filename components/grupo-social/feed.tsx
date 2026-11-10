"use client";

import { useState, useTransition, type ReactNode } from "react";
import { MessageCircle } from "lucide-react";

import { cargarMasFeed } from "@/app/(app)/grupo/actions";
import { AvatarDelGrupo } from "@/components/hoy/avatares-del-grupo";
import { detalleDeInsignia } from "@/components/insignias/catalogo";
import { Insignia } from "@/components/insignias/insignia";
import { Button } from "@/components/ui/button";
import type { FilaFeed } from "@/lib/grupo-social/contrato";
import { deporteDe, diaYFranja, metaDeEntreno, tituloDeItemInsignia } from "@/lib/grupo-social/pantalla";

import { BotonDeAplauso, CLASE_CIFRA_DEL_GRUPO, CLASE_ICONO_DEL_GRUPO, CLASE_PASTILLA_DEL_GRUPO } from "./boton-de-aplauso";
import styles from "./grupo.module.css";
import { useHojasDelGrupo } from "./hojas-del-grupo";

/**
 * EL FEED del grupo: lo hecho por los compañeros que comparten (y lo propio),
 * mezclado con las insignias ganadas, del más reciente al más antiguo
 * (`grupo_feed`; «Cargar más» pide la página siguiente con el `cursor_feed`
 * de la última).
 *
 * Con Amanecer (2-nov-2026), filas dentro de la tarjeta de vidrio del bloque
 * (`BloqueDelFeed`): a la izquierda el avatar del compañero (el mismo que en
 * Hoy, `AvatarDelGrupo`: iniciales con el aro de su disciplina) o la insignia
 * ganada a 36 px, en medio quién y qué, y el aplauso y los comentarios en
 * pastillas de 44.
 *
 * 👏 es `<BotonDeAplauso>` (`boton-de-aplauso.tsx`, el mismo que en Hoy), con
 * «Deshacer»; 💬 abre la hoja de comentarios (`comentarios.tsx`, por `useHojasDelGrupo`).
 */

/**
 * La tarjeta de vidrio del feed, con su rótulo. La usan el feed y, cuando no
 * se ve por reciprocidad, la invitación de `page.tsx`. La hoja de comentarios
 * va fuera del cielo (`hojas-del-grupo.tsx`).
 */
export function BloqueDelFeed({ children }: { children: ReactNode }) {
  return (
    <section className="vidrio relleno-tarjeta" aria-labelledby="grupo-feed">
      <h2 id="grupo-feed" className="rotulo">
        Ahora en el grupo
      </h2>
      {children}
    </section>
  );
}

const clave = (f: Pick<FilaFeed, "item_tipo" | "item_id">) => `${f.item_tipo}:${f.item_id}`;

export function Feed({ inicial, hoy, pagina }: { inicial: FilaFeed[]; hoy: string; pagina: number }) {
  const [items, setItems] = useState<FilaFeed[]>(inicial);
  const [hayMas, setHayMas] = useState(inicial.length >= pagina);
  const [falloAlCargar, setFalloAlCargar] = useState(false);
  const [cargando, empezarCarga] = useTransition();
  const { comentarios } = useHojasDelGrupo();
  function actualizar(k: string, cambio: Partial<FilaFeed>) {
    setItems((xs) => xs.map((x) => (clave(x) === k ? { ...x, ...cambio } : x)));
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
    return (
      <BloqueDelFeed>
        <p className={styles.textoSuave}>Aún no hay entrenos compartidos en tu grupo. Cuando alguien termine uno, saldrá aquí.</p>
      </BloqueDelFeed>
    );
  }

  return (
    <>
      <BloqueDelFeed>
        <ul className={styles.lista}>
          {items.map((f, i) => {
            const k = clave(f);
            return (
              // Lo que llega con «Cargar más» entra con el fundido común (`.aparecer`).
              <li key={k} className={i >= inicial.length ? `${styles.fila} aparecer` : styles.fila}>
                {f.item_tipo === "insignia" ? <FilaDeInsignia f={f} hoy={hoy} /> : <FilaDeEntreno f={f} hoy={hoy} />}

                <div className={styles.acciones}>
                  <BotonDeAplauso item={f} conDeshacer />
                  <button
                    type="button"
                    className={CLASE_PASTILLA_DEL_GRUPO}
                    onClick={() => comentarios(f, (k, n) => actualizar(k, { n_comentarios: n }))}
                    aria-label={`Comentarios (${f.n_comentarios})`}
                  >
                    <MessageCircle className={CLASE_ICONO_DEL_GRUPO} aria-hidden />
                    <span className={CLASE_CIFRA_DEL_GRUPO}>{f.n_comentarios > 0 ? f.n_comentarios : null}</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>

        {falloAlCargar ? (
          <p className={`${styles.textoSuave} mt-3`} role="alert">
            No se pudieron traer más entrenos. Comprueba tu conexión.
          </p>
        ) : null}
        {hayMas ? (
          <div className={styles.pieDeLista}>
            <Button variant="outline" className={styles.cargarMas} onClick={cargarMas} disabled={cargando} aria-busy={cargando}>
              {cargando ? "Cargando…" : falloAlCargar ? "Reintentar" : "Cargar más"}
            </Button>
          </div>
        ) : null}
      </BloqueDelFeed>
    </>
  );
}

/** Un entreno hecho: quién (con el aro de su deporte) y qué, y cuánto y cuándo. */
function FilaDeEntreno({ f, hoy }: { f: FilaFeed; hoy: string }) {
  const d = deporteDe(f.deporte);
  // El título que repite el deporte («Natación» en natación) no dice nada más.
  const titulo = f.titulo && f.titulo !== d?.etiqueta ? f.titulo : null;
  const detalle = [d?.etiqueta, metaDeEntreno(f), diaYFranja(f.dia, f.franja, hoy)].filter(Boolean).join(" · ");
  return (
    <>
      <span className={styles.quien}>
        <AvatarDelGrupo nombre={f.nombre} deporte={f.deporte} />
      </span>
      <div className={styles.filaTexto}>
        <p className={styles.frase}>
          <b>{f.es_mio ? "Tú" : f.nombre}</b>
          {titulo ? <> · {titulo}</> : null}
        </p>
        <p className={styles.detalle}>{detalle}</p>
      </div>
    </>
  );
}

/** Una insignia ganada: el pin a 36 px y «Ana ganó «8 semanas seguidas»». */
function FilaDeInsignia({ f, hoy }: { f: FilaFeed; hoy: string }) {
  const titulo = tituloDeItemInsignia(f);
  return (
    <>
      <span className={styles.quien} aria-hidden>
        {f.insignia_clave ? (
          <Insignia
            clave={f.insignia_clave}
            detalle={detalleDeInsignia(f.insignia_clave, f.insignia_periodo)}
            tamano="36"
            nombre={titulo}
          />
        ) : null}
      </span>
      <div className={styles.filaTexto}>
        <p className={styles.frase}>
          <b>{f.es_mio ? "Tú" : f.nombre}</b> {f.es_mio ? "ganaste" : "ganó"} «{titulo}»
        </p>
        <p className={styles.detalle}>{diaYFranja(f.dia, f.franja, hoy)}</p>
      </div>
    </>
  );
}
