import Link from "next/link";
import { Pin } from "lucide-react";

import type { AnuncioFijado } from "@/lib/grupo-chat/contrato";
import { autorDelAnuncio } from "@/lib/grupo-chat/entrenador-a-la-vista";

import { FotoDelAnuncio } from "./foto-del-anuncio";
import styles from "./grupo.module.css";

/**
 * LOS ANUNCIOS DEL ENTRENADOR en `/grupo`, en una tarjeta de vidrio: lo que
 * era el tablón. Desde el 11-nov-2026 (decisión D1 del dueño) un anuncio es un
 * mensaje del entrenador FIJADO en el chat del grupo: esta tarjeta lo LEE de
 * allí (`grupo_chat_fijados`, como mucho 3) — una sola fila en la base, dos
 * sitios donde se ve — y lleva al chat. Lo ve cualquier miembro, consienta o
 * no. El entrenador va en su azul (`--color-coach`). La foto llega firmada del
 * servidor (una hora).
 */

const CUANDO = new Intl.DateTimeFormat("es-ES", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Madrid",
});

function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).slice(0, 2);
  return partes.map((p) => p[0]?.toUpperCase() ?? "").join("") || "E";
}

export function AnunciosDelEntrenador({ anuncios, fotos }: { anuncios: AnuncioFijado[]; fotos: Record<string, string> }) {
  if (anuncios.length === 0) return null;
  return (
    <section className={`vidrio concentrica ${styles.tarjeta}`} aria-labelledby="grupo-anuncios">
      <h2 id="grupo-anuncios" className="rotulo">
        Anuncios del entrenador
      </h2>
      <ul className={styles.lista}>
        {anuncios.map((anuncio) => ({ ...anuncio, autorNombre: autorDelAnuncio(anuncio.autorNombre) })).map((e) => (
          <li key={e.id} className={styles.nota}>
            <div className={styles.notaCabecera}>
              <span className={`${styles.avatar} ${styles.avatarCoach}`} aria-hidden>
                {iniciales(e.autorNombre)}
              </span>
              <span className={styles.notaQuien}>
                <span className={styles.notaNombre}>{e.autorNombre}</span>
                <time className={styles.notaCuando} dateTime={e.creadoEn}>
                  {CUANDO.format(new Date(e.creadoEn))}
                </time>
              </span>
              <span className={`vidrio-pastilla ${styles.fijado}`}>
                <Pin className="size-4" aria-hidden />
                Fijado
              </span>
            </div>
            {e.cuerpo ? <p className={styles.notaTexto}>{e.cuerpo}</p> : null}
            {e.adjuntoPath ? <FotoDelAnuncio url={fotos[e.adjuntoPath] ?? null} autor={e.autorNombre} /> : null}
          </li>
        ))}
      </ul>
      <Link href="/grupo/chat" className={styles.enlace}>
        Abrir el chat del grupo
      </Link>
    </section>
  );
}
