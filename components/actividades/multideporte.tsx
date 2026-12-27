import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import { SportIcon } from "@/components/icons/sport";
import { duracionDelPaso, partesDeDuracion } from "@/lib/duracion";
import { disciplineColor, type DisciplineCode } from "@/lib/design/tokens";

import s from "./multideporte.module.css";

/**
 * UN TRIATLÓN, JUNTO (27-dic-2026). Se guarda como una actividad por deporte;
 * estas dos piezas lo enseñan como lo que fue: los deportes en orden, con su
 * transición entre medias (`lib/actividades/multideporte.ts`).
 *
 *  · `TiraDeMultideporte`, en la ficha de cada deporte: dónde estás y los
 *    demás, a un toque. Entre ellos se pasa con el fundido de la app.
 *  · `BloqueDeMultideporte`, en la lista: sus fichas de siempre, atadas.
 */
export interface TramoDeLaTira {
  id: string;
  nombre: string;
  disciplina: DisciplineCode | null;
  duracion_s: number;
  href: string;
}

export interface DatosDeLaTira {
  nombre: string;
  total_s: number;
  tramos: TramoDeLaTira[];
  transiciones: number[];
}

export function TiraDeMultideporte({ d, actual }: { d: DatosDeLaTira; actual: string }) {
  return (
    <nav className={s.tira} aria-label={`${d.nombre}: los deportes`} data-multideporte>
      <p className={s.cabeza}>
        <b>{d.nombre}</b>
        <span>{duracionDelPaso(d.total_s)} en total</span>
      </p>
      <ol className={s.tramos}>
        {d.tramos.map((t, i) => {
          const transicion = d.transiciones[i];
          const p = transicion != null ? partesDeDuracion(transicion) : null;
          return (
            <li key={t.id} className={s.paso}>
              <Link
                href={t.href}
                className={s.tramo}
                aria-current={t.id === actual ? "page" : undefined}
                style={t.disciplina ? ({ "--disc": disciplineColor(t.disciplina) } as CSSProperties) : undefined}
              >
                <SportIcon discipline={t.disciplina} className="size-5" aria-hidden />
                <span className={s.nombre}>{t.nombre}</span>
                <span className={s.tiempo}>{duracionDelPaso(t.duracion_s)}</span>
              </Link>
              {p ? (
                <span className={s.transicion}>
                  <span className="sr-only">
                    Transición {i + 1}: {p.valor} {p.unidad}
                  </span>
                  <span aria-hidden>T{i + 1}</span>
                  <span aria-hidden>{p.valor}</span>
                  <span aria-hidden>{p.unidad}</span>
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function BloqueDeMultideporte({
  nombre,
  total_s,
  transiciones,
  fichas,
}: {
  nombre: string;
  total_s: number;
  transiciones: number[];
  /** Las fichas de sus deportes, en el orden en que se hicieron. */
  fichas: Array<{ id: string; ficha: ReactNode }>;
}) {
  return (
    <section className={s.bloque} aria-label={`${nombre}, ${duracionDelPaso(total_s)} en total`} data-multideporte>
      <p className={s.cabezaDelBloque} aria-hidden>
        <b>{nombre}</b>
        <span>{duracionDelPaso(total_s)} en total</span>
      </p>
      <ol className={s.fichas}>
        {fichas.map(({ id, ficha }, i) => (
          <li key={id}>
            {ficha}
            {transiciones[i] != null ? (
              <p className={s.entreFichas}>
                Transición {i + 1}, {duracionDelPaso(transiciones[i])}
              </p>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
