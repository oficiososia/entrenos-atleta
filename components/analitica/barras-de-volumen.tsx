"use client";

/**
 * LAS HORAS DE CADA SEMANA, por deporte (Volumen): barras apiladas, una idea.
 * La leyenda de arriba dice qué es cada color CON su cifra, y cambia con la
 * semana elegida (toque, arrastre o flechas); la media va escrita sobre su
 * línea de rayas. Sin tocar nada se lee la semana actual.
 *
 * Bajo el dedo, la barra se ensancha y sus vecinas algo menos, como el Dock,
 * con sus horas al lado. Solo a lo ancho: el alto es el dato.
 *
 * Los colores no van solos: cada tramo tiene su nombre y su cifra en la
 * leyenda, 2 px de aire entre tramos y una tabla para el lector de pantalla.
 */
import { useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";

import { useBarrasConLupa } from "@/components/ui/usar-lupa";
import { ValorBajoElDedo } from "@/components/ui/valor-bajo-el-dedo";

import s from "./analitica.module.css";

export interface SemanaPintada {
  /** «14 dic». */
  corta: string;
  /** «Semana del 14 de diciembre» · «Esta semana». */
  larga: string;
  total: number;
  /** «9 h 05». */
  totalTexto: string;
  tramos: { deporte: string; nombre: string; color: string; segundos: number; texto: string }[];
}

export function BarrasDeVolumen({
  semanas,
  media,
  mediaTexto,
}: {
  semanas: readonly SemanaPintada[];
  media: number | null;
  mediaTexto: string | null;
}) {
  const n = semanas.length;
  const [elegida, setElegida] = useState(n - 1);
  const lienzo = useBarrasConLupa();
  const semana = semanas[elegida];
  const max = Math.max(...semanas.map((x) => x.total), media ?? 0, 1);
  // Los deportes que salen en alguna semana, en el orden de la pila.
  const deportes = semanas[0].tramos.filter((_, i) => semanas.some((x) => x.tramos[i].segundos > 0));

  const elegirEn = (e: PointerEvent<HTMLDivElement>) => {
    const caja = e.currentTarget.getBoundingClientRect();
    if (caja.width === 0) return;
    setElegida(Math.min(n - 1, Math.max(0, Math.floor(((e.clientX - caja.left) / caja.width) * n))));
  };
  const tecla = (e: KeyboardEvent<HTMLDivElement>) => {
    const a: Record<string, number> = {
      ArrowLeft: elegida - 1,
      ArrowDown: elegida - 1,
      ArrowRight: elegida + 1,
      ArrowUp: elegida + 1,
      Home: 0,
      End: n - 1,
    };
    if (!(e.key in a)) return;
    e.preventDefault();
    setElegida(Math.min(n - 1, Math.max(0, a[e.key])));
  };
  const diferencia = media != null && semana.total > 0 ? semana.total - media : null;

  return (
    <div>
      <ul className={s.leyenda} data-filas="hasta-2">
        {deportes.map((d) => {
          const t = semana.tramos.find((x) => x.deporte === d.deporte)!;
          return (
            <li key={d.deporte}>
              <i style={{ "--c": d.color } as CSSProperties} />
              {d.nombre} <b>{t.segundos > 0 ? t.texto : "0"}</b>
            </li>
          );
        })}
      </ul>

      <div
        ref={lienzo}
        className={s.lienzo}
        role="slider"
        tabIndex={0}
        aria-label="Semana"
        aria-valuemin={1}
        aria-valuemax={n}
        aria-valuenow={elegida + 1}
        aria-valuetext={`${semana.larga}: ${semana.totalTexto}`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          elegirEn(e);
        }}
        onPointerMove={(e) => {
          if (e.buttons > 0 || e.pointerType === "touch") elegirEn(e);
        }}
        onKeyDown={tecla}
      >
        <div className={s.barras} style={{ "--n": n } as CSSProperties} aria-hidden>
          {semanas.map((x, i) => (
            <div key={i} className={s.columna} data-barra data-elegida={i === elegida || undefined}>
              {x.tramos
                .filter((t) => t.segundos > 0)
                .map((t) => (
                  <span
                    key={t.deporte}
                    className={s.tramo}
                    data-trazo="barra"
                    style={{ "--c": t.color, height: `${(t.segundos / max) * 100}%` } as CSSProperties}
                  />
                ))}
            </div>
          ))}
          {media != null && mediaTexto ? (
            <div className={s.media} style={{ "--y": `${(media / max) * 100}%` } as CSSProperties}>
              <span>media {mediaTexto}</span>
            </div>
          ) : null}
          <i
            className={s.marca}
            style={{ "--i": elegida, "--w": `calc((100% + 6px) / ${n} - 6px)` } as CSSProperties}
          />
          <ValorBajoElDedo x={(elegida + 0.5) / n} y={1 - semana.total / max} filas={[{ texto: semana.totalTexto }]} />
        </div>
      </div>
      <div className={s.ejeX} aria-hidden>
        <span data-borde="inicio">{semanas[0].corta}</span>
        <span style={{ "--x": `${((Math.floor(n / 2) + 0.5) / n) * 100}%` } as CSSProperties}>{semanas[Math.floor(n / 2)].corta}</span>
        <span data-borde="fin">Esta</span>
      </div>

      <p className={s.lectura} aria-live="polite">
        <b>
          {semana.larga}: {semana.totalTexto}
        </b>
        {diferencia == null || mediaTexto == null
          ? semana.total > 0
            ? "Aún no hay semanas anteriores con las que comparar."
            : "Sin entrenos registrados."
          : Math.abs(diferencia) < 300
            ? `Como tu media, ${mediaTexto}.`
            : `${diferencia > 0 ? "Por encima" : "Por debajo"} de tu media, ${mediaTexto}.`}
      </p>

      <table className="sr-only">
        <caption>Horas por semana y deporte</caption>
        <thead>
          <tr>
            <th scope="col">Semana</th>
            {deportes.map((d) => (
              <th key={d.deporte} scope="col">
                {d.nombre}
              </th>
            ))}
            <th scope="col">Total</th>
          </tr>
        </thead>
        <tbody>
          {semanas.map((x, i) => (
            <tr key={i}>
              <th scope="row">{x.larga}</th>
              {deportes.map((d) => (
                <td key={d.deporte}>{x.tramos.find((t) => t.deporte === d.deporte)!.texto}</td>
              ))}
              <td>{x.totalTexto}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
