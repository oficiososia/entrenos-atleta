import { Pin } from "lucide-react";

import type { EntradaTablon } from "@/lib/grupo-social/lecturas";

import { FotoDelTablon } from "./foto-del-tablon";
import styles from "./grupo.module.css";

/**
 * EL TABLÓN del entrenador, en una tarjeta de vidrio: lo fijado arriba y luego
 * lo último (la base ya lo ordena, `grupo_tablon_leer`). Lo ve cualquier
 * miembro, consienta o no. El entrenador va en su azul (`--color-coach`). La
 * foto viene del bucket privado `grupo-adjuntos` con una URL firmada que
 * caduca en una hora (firmada en el servidor, `lecturas.ts`).
 *
 * Del boceto quedan fuera las respuestas («Voy · 6», 👏): el tablón no tiene
 * aplausos ni comentarios en la base (`FilaTablon`).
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

export function Tablon({ entradas }: { entradas: EntradaTablon[] }) {
  if (entradas.length === 0) return null;
  return (
    <section className={`vidrio concentrica ${styles.tarjeta}`} aria-labelledby="grupo-tablon">
      <h2 id="grupo-tablon" className="rotulo">
        Tablón del entrenador
      </h2>
      <ul className={styles.lista}>
        {entradas.map((e) => (
          <li key={e.id} className={styles.nota}>
            <div className={styles.notaCabecera}>
              <span className={`${styles.avatar} ${styles.avatarCoach}`} aria-hidden>
                {iniciales(e.coach_nombre)}
              </span>
              <span className={styles.notaQuien}>
                <span className={styles.notaNombre}>{e.coach_nombre}</span>
                <time className={styles.notaCuando} dateTime={e.creado_en}>
                  {CUANDO.format(new Date(e.creado_en))}
                </time>
              </span>
              {e.fijado ? (
                <span className={`vidrio-pastilla ${styles.fijado}`}>
                  <Pin className="size-4" aria-hidden />
                  Fijado
                </span>
              ) : null}
            </div>
            {e.cuerpo ? <p className={styles.notaTexto}>{e.cuerpo}</p> : null}
            {e.adjunto_path ? <FotoDelTablon url={e.fotoUrl} autor={e.coach_nombre} /> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
