"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

import { borrarComentario, cargarComentarios, comentar } from "@/app/(app)/grupo/actions";
import { Icon } from "@/components/ui/icon";
import { Sheet, SheetTitulo } from "@/components/ui/sheet";
import type { FilaComentario, FilaFeed } from "@/lib/grupo-social/contrato";
import { haceCuanto, tituloDeItemInsignia, type Lectura } from "@/lib/grupo-social/pantalla";
import { PARAMETROS_GRUPO_SOCIAL } from "@/lib/grupo-social/parametros";
import { haptic } from "@/lib/ui/haptic";

import styles from "./grupo.module.css";

/**
 * LOS COMENTARIOS de un ítem del feed, en una hoja (`grupo_comentarios_de`).
 *
 *  - Publicar es OPTIMISTA: el comentario aparece al momento (atenuado hasta
 *    que la base lo confirma); si falla, desaparece y el texto vuelve al campo.
 *  - Borrar el propio es optimista y con «Deshacer»: se oculta al momento y
 *    la base solo se toca cuando el aviso caduca sin deshacer (o al cerrar la
 *    hoja). No hay «desborrar» en la base: por eso se espera.
 *  - Un fallo al leer se dice como fallo, no como «sin comentarios».
 */

const AVISO_DESHACER_MS = 5000;
const MAX = PARAMETROS_GRUPO_SOCIAL.maxComentario;

type Comentario = FilaComentario & { pendiente?: boolean };

const claveDe = (f: Pick<FilaFeed, "item_tipo" | "item_id">) => `${f.item_tipo}:${f.item_id}`;

export function HojaDeComentarios({
  item,
  onClose,
  onCuenta,
}: {
  item: FilaFeed | null;
  onClose: () => void;
  /** Cuántos comentarios visibles tiene ahora el ítem (para el contador del feed). */
  onCuenta: (clave: string, n: number) => void;
}) {
  const k = item ? claveDe(item) : null;
  const [leido, setLeido] = useState<{ clave: string; lectura: Lectura<Comentario[]> } | null>(null);
  const [intento, setIntento] = useState(0);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [ocultos, setOcultos] = useState<Set<string>>(new Set());
  const pendientes = useRef(new Map<string, number>());

  // Leer al abrir (y al reintentar). El estado se pone solo en la respuesta.
  useEffect(() => {
    if (!item || !k) return;
    let vigente = true;
    void cargarComentarios(item.item_tipo, item.item_id).then((lectura) => {
      if (vigente) setLeido({ clave: k, lectura });
    });
    return () => {
      vigente = false;
    };
  }, [item, k, intento]);

  const lectura = leido && leido.clave === k ? leido.lectura : null;
  const lista = lectura?.estado === "ok" ? lectura.datos.filter((c) => !ocultos.has(c.id)) : [];

  function ponerLista(f: (xs: Comentario[]) => Comentario[]) {
    setLeido((l) => (l && l.lectura.estado === "ok" ? { ...l, lectura: { estado: "ok", datos: f(l.lectura.datos) } } : l));
  }

  /** Manda a la base los borrados que esperaban su «Deshacer». */
  async function confirmarBorrado(id: string) {
    const t = pendientes.current.get(id);
    if (t === undefined) return;
    window.clearTimeout(t);
    pendientes.current.delete(id);
    const r = await borrarComentario(id);
    if (!r.ok) {
      setOcultos((s) => {
        const n = new Set(s);
        n.delete(id);
        return n;
      });
      toast.error(r.error);
      return;
    }
    ponerLista((xs) => xs.filter((c) => c.id !== id));
  }

  // Al desmontar, lo pendiente se confirma (el aviso de «Deshacer» ya no se verá).
  useEffect(() => {
    const mapa = pendientes.current;
    return () => {
      for (const id of [...mapa.keys()]) void borrarComentario(id);
      mapa.clear();
    };
  }, []);

  function cerrar() {
    for (const id of [...pendientes.current.keys()]) void confirmarBorrado(id);
    onClose();
  }

  function borrar(c: Comentario) {
    if (!k) return;
    haptic("light");
    setOcultos((s) => new Set(s).add(c.id));
    onCuenta(k, lista.length - 1);
    const t = window.setTimeout(() => void confirmarBorrado(c.id), AVISO_DESHACER_MS);
    pendientes.current.set(c.id, t);
    toast("Comentario borrado", {
      duration: AVISO_DESHACER_MS,
      action: {
        label: "Deshacer",
        onClick: () => {
          const pend = pendientes.current.get(c.id);
          if (pend === undefined) return;
          window.clearTimeout(pend);
          pendientes.current.delete(c.id);
          setOcultos((s) => {
            const n = new Set(s);
            n.delete(c.id);
            return n;
          });
          onCuenta(k, lista.length);
        },
      },
    });
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!item || !k || enviando) return;
    const cuerpo = texto.trim();
    if (!cuerpo) return;
    const temporal: Comentario = {
      id: `tmp-${Date.now()}`,
      autor_nombre: "Tú",
      autor_es_entrenador: false,
      es_mio: true,
      cuerpo,
      creado_en: new Date().toISOString(),
      puedo_borrar: false,
      pendiente: true,
    };
    setEnviando(true);
    setTexto("");
    ponerLista((xs) => [...xs, temporal]);
    const titulo = item.item_tipo === "insignia" ? tituloDeItemInsignia(item) : item.titulo;
    const r = await comentar(item.item_tipo, item.item_id, cuerpo, titulo);
    setEnviando(false);
    if (!r.ok) {
      ponerLista((xs) => xs.filter((c) => c.id !== temporal.id));
      setTexto(cuerpo);
      haptic("warning");
      toast.error(r.error);
      return;
    }
    haptic("success");
    ponerLista((xs) => xs.map((c) => (c.id === temporal.id ? { ...c, id: r.id, pendiente: false, puedo_borrar: true } : c)));
    onCuenta(k, lista.length + 1);
  }

  const queEs = item
    ? item.item_tipo === "insignia"
      ? `«${tituloDeItemInsignia(item)}» de ${item.es_mio ? "ti" : item.nombre}`
      : `${item.titulo ?? "El entreno"} de ${item.es_mio ? "ti" : item.nombre}`
    : "";

  return (
    <Sheet open={item !== null} onClose={cerrar} label="Comentarios">
      <SheetTitulo>Comentarios</SheetTitulo>
      <p className={`${styles.textoSuave} mb-3`}>{queEs}</p>

      {lectura === null ? (
        <div className="mb-3 flex flex-col gap-2" aria-hidden>
          <div className="esqueleto h-10 rounded-lg" />
          <div className="esqueleto h-10 rounded-lg" />
        </div>
      ) : lectura.estado !== "ok" ? (
        <div className="mb-3 flex flex-col items-start gap-2" role="alert">
          <p className={styles.textoSuave}>
            {lectura.estado === "reciprocidad"
              ? "Para ver y escribir comentarios tienes que compartir tus entrenos con el grupo."
              : lectura.estado === "menor"
                ? "Los menores de 16 años no participan en los comentarios."
                : "No se pudieron cargar los comentarios. Comprueba tu conexión."}
          </p>
          {lectura.estado === "fallo" ? (
            <button type="button" className={styles.enlace} onClick={() => setIntento((n) => n + 1)}>
              Reintentar
            </button>
          ) : null}
        </div>
      ) : lista.length === 0 ? (
        <p className={`${styles.textoSuave} mb-3`}>Nadie ha comentado aún. ¡Sé el primero!</p>
      ) : (
        <ul className={styles.comentarios}>
          {lista.map((c) => (
            <li key={c.id} className={styles.comentario} data-pendiente={c.pendiente === true}>
              <div className={styles.comentarioCabecera}>
                <span className={styles.comentarioAutor}>{c.es_mio ? "Tú" : c.autor_nombre}</span>
                {c.autor_es_entrenador ? <span className={styles.comentarioEntrenador}>Entrenador</span> : null}
                <time className={styles.comentarioCuando} dateTime={c.creado_en}>
                  {c.pendiente ? "enviando…" : haceCuanto(c.creado_en)}
                </time>
                {c.puedo_borrar && !c.pendiente ? (
                  <button
                    type="button"
                    className={`${styles.comentarioBorrar} pulsable`}
                    onClick={() => borrar(c)}
                    aria-label="Borrar tu comentario"
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                ) : null}
              </div>
              <p className={styles.comentarioTexto}>{c.cuerpo}</p>
            </li>
          ))}
        </ul>
      )}

      {lectura?.estado === "ok" ? (
        <form onSubmit={enviar}>
          <div className={styles.redactar}>
            <textarea
              className={styles.campo}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Escribe un comentario"
              aria-label="Escribe un comentario"
              maxLength={MAX}
              rows={1}
            />
            <button
              type="submit"
              className={`${styles.enviar} pulsable`}
              disabled={enviando || texto.trim().length === 0}
              aria-label="Publicar comentario"
            >
              <Icon name="enviar" size={20} />
            </button>
          </div>
          {texto.length > MAX * 0.8 ? (
            <p className={styles.contador}>
              {texto.length}/{MAX}
            </p>
          ) : null}
        </form>
      ) : null}
    </Sheet>
  );
}
