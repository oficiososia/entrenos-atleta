"use client";

/**
 * UNA CURVA DE ESFUERZOS (potencia o ritmo), una idea por gráfica: lo mejor
 * que has sostenido en cada duración o distancia. La leyenda de arriba nombra
 * cada línea CON su cifra en el punto elegido (toque, arrastre o flechas); sin
 * tocar nada se lee el punto por defecto (5 min, 5 km).
 *
 * Las dos líneas no se distinguen solo por el color: la de contexto va a rayas
 * y en gris, y la leyenda repite ese trazo. Los datos enteros, en una tabla
 * para el lector de pantalla.
 */
import { useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";

import { EntradaDeTrazos } from "@/components/forma/entrada-de-trazos";
import { useLupa } from "@/components/ui/usar-lupa";
import { PUNTO_CON_LUPA, ValorBajoElDedo } from "@/components/ui/valor-bajo-el-dedo";

import { dibujarCurva } from "./curvas";
import { fmtTiempo } from "./formatos";
import s from "./analitica.module.css";

export interface PuntoPintado {
  x: number;
  y: number;
  /** «5 min» · «5 km». */
  enX: string;
  /** «312 W» · «4:21/km». */
  valor: string;
}

export function GraficaDeCurva({
  puntos,
  contexto,
  nombre,
  nombreDeContexto,
  color,
  queEsX,
  porDefecto,
  marcas,
  invertir = false,
  unidad,
}: {
  puntos: readonly PuntoPintado[];
  contexto?: readonly PuntoPintado[] | null;
  /** «Últimos 90 días». */
  nombre: string;
  /** «Mejor histórico». */
  nombreDeContexto?: string;
  /** El color de la línea principal (un token). */
  color: string;
  /** «Duración» · «Distancia»: el nombre del eje, para el lector. */
  queEsX: string;
  /** La x que se lee sin tocar nada. */
  porDefecto: number;
  /** Las marcas del eje X, con su rótulo. */
  marcas: readonly { x: number; texto: string }[];
  invertir?: boolean;
  /** Cómo se escriben las guías horizontales: «300 W» o «4:30». */
  unidad: "vatios" | "ritmo";
}) {
  const g = useMemo(
    () => dibujarCurva(puntos, contexto ?? null, { invertir, marcas: marcas.map((m) => m.x) }),
    [puntos, contexto, invertir, marcas],
  );
  const inicial = Math.max(0, puntos.findIndex((p) => p.x === porDefecto));
  const [elegido, setElegido] = useState(inicial);
  // El plano: la gráfica sin el margen de los rótulos del eje.
  const plano = useRef<HTMLDivElement>(null);
  // Bajo el dedo, los puntos crecen y su valor se lee al lado.
  const lienzo = useLupa();
  if (!g) return null;

  const n = puntos.length;
  const i = Math.min(elegido, n - 1);
  const p = puntos[i];
  const deContexto = contexto?.find((c) => c.x === p.x) ?? null;

  const elegirEn = (e: PointerEvent<HTMLDivElement>) => {
    const caja = plano.current?.getBoundingClientRect();
    if (!caja || caja.width === 0) return;
    const x = ((e.clientX - caja.left) / caja.width) * g.ancho;
    let mejor = 0;
    for (let k = 1; k < g.puntos.length; k++) if (Math.abs(g.puntos[k].px - x) < Math.abs(g.puntos[mejor].px - x)) mejor = k;
    setElegido(mejor);
  };
  const tecla = (e: KeyboardEvent<HTMLDivElement>) => {
    const a: Record<string, number> = {
      ArrowLeft: i - 1,
      ArrowDown: i - 1,
      ArrowRight: i + 1,
      ArrowUp: i + 1,
      Home: 0,
      End: n - 1,
    };
    if (!(e.key in a)) return;
    e.preventDefault();
    setElegido(Math.min(n - 1, Math.max(0, a[e.key])));
  };
  // El eje va en cifras; la unidad la dicen la leyenda y la tira de abajo.
  const textoDeGuia = (valor: number) => (unidad === "vatios" ? String(valor) : fmtTiempo(valor));
  const yCtx = g.contextoEn[p.x];

  return (
    <div style={{ "--c": color } as CSSProperties}>
      <ul className={s.leyenda} data-filas="2">
        <li>
          <i data-linea="continua" />
          {nombre}, {p.enX} <b>{p.valor}</b>
        </li>
        {contexto && nombreDeContexto ? (
          <li style={{ "--c": "var(--pmc-contexto)" } as CSSProperties}>
            <i data-linea="rayas" />
            {nombreDeContexto} <b>{deContexto?.valor ?? "sin dato"}</b>
          </li>
        ) : null}
      </ul>

      <div
        ref={lienzo}
        className={`${s.lienzo} ${s.conEje}`}
        role="slider"
        tabIndex={0}
        aria-label={queEsX}
        aria-valuemin={1}
        aria-valuemax={n}
        aria-valuenow={i + 1}
        aria-valuetext={`${p.enX}: ${p.valor}${deContexto && nombreDeContexto ? `. ${nombreDeContexto}: ${deContexto.valor}` : ""}`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          elegirEn(e);
        }}
        onPointerMove={(e) => {
          if (e.buttons > 0 || e.pointerType === "touch") elegirEn(e);
        }}
        onKeyDown={tecla}
      >
        <div className={s.rotulosY} aria-hidden>
          {g.guias.map((x) => (
            <span key={x.valor} style={{ "--y": `${(x.py / g.alto) * 100}%` } as CSSProperties}>
              {textoDeGuia(x.valor)}
            </span>
          ))}
        </div>
        <div ref={plano} className={s.plano}>
          <svg className={s.grafica} viewBox={`0 0 ${g.ancho} ${g.alto}`} preserveAspectRatio="none" aria-hidden>
            {g.guias.map((x) => (
              <line key={x.valor} x1="0" x2={g.ancho} y1={x.py} y2={x.py} className={s.guia} vectorEffect="non-scaling-stroke" />
            ))}
            <EntradaDeTrazos>
              {g.contexto ? (
                <path d={g.contexto} className={s.lineaContexto} vectorEffect="non-scaling-stroke" data-trazo="rayas" data-entrada="rayas" />
              ) : null}
              <path d={g.linea} className={s.linea} vectorEffect="non-scaling-stroke" data-trazo="linea" data-entrada="linea" />
            </EntradaDeTrazos>
          </svg>
          <div className={s.cursor} style={{ "--x": `${(g.puntos[i].px / g.ancho) * 100}%` } as CSSProperties} aria-hidden>
            {yCtx != null ? <i className={PUNTO_CON_LUPA} style={{ "--y": `${(yCtx / g.alto) * 100}%`, "--c": "var(--pmc-contexto)" } as CSSProperties} /> : null}
            <i className={PUNTO_CON_LUPA} style={{ "--y": `${(g.puntos[i].py / g.alto) * 100}%` } as CSSProperties} />
          </div>
          <ValorBajoElDedo
            x={g.puntos[i].px / g.ancho}
            y={g.puntos[i].py / g.alto}
            filas={[{ texto: p.valor, color }, ...(deContexto ? [{ texto: deContexto.valor, color: "var(--pmc-contexto)", rayas: true }] : [])]}
          />
        </div>
      </div>
      <div className={`${s.ejeX} ${s.conEje}`} aria-hidden>
        {g.marcas.map((m, k) => (
          <span
            key={m.x}
            data-borde={k === 0 && m.px < 12 ? "inicio" : m.px > g.ancho - 12 ? "fin" : undefined}
            style={{ "--x": `${(m.px / g.ancho) * 100}%` } as CSSProperties}
          >
            {marcas.find((x) => x.x === m.x)!.texto}
          </span>
        ))}
      </div>

      <table className="sr-only">
        <caption>
          {nombre}
          {contexto && nombreDeContexto ? ` y ${nombreDeContexto.toLowerCase()}` : ""}
        </caption>
        <thead>
          <tr>
            <th scope="col">{queEsX}</th>
            <th scope="col">{nombre}</th>
            {contexto && nombreDeContexto ? <th scope="col">{nombreDeContexto}</th> : null}
          </tr>
        </thead>
        <tbody>
          {puntos.map((x) => (
            <tr key={x.x}>
              <th scope="row">{x.enX}</th>
              <td>{x.valor}</td>
              {contexto && nombreDeContexto ? <td>{contexto.find((c) => c.x === x.x)?.valor ?? "sin dato"}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
