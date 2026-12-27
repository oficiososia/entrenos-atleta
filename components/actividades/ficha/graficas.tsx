"use client";

import { Clock } from "lucide-react";
import { useCallback, useId, useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";

import { PUNTO_CON_LUPA, ValorBajoElDedo } from "@/components/ui/valor-bajo-el-dedo";
import { useLupa } from "@/components/ui/usar-lupa";
import { formatPace, formatSpeed, formatSwimPace, formatTimePrecise } from "@/lib/actividades/format";
import { SIN_DATO_EN_LA_FICHA, type SeriesDeLaFicha } from "@/lib/actividades/ficha";

import { useIndiceDelCursor, useInicioDelCursor, usePonerCursor } from "./cursor";
import s from "./ficha.module.css";

/**
 * LAS GRÁFICAS DE LA FICHA: potencia (o ritmo), pulso y altitud, una debajo
 * de otra, con UN cursor y UNA lectura arriba. Nunca dos ejes en la misma
 * gráfica: cada medida tiene la suya y comparten el eje del tiempo.
 *
 *  · El cursor está siempre puesto: arranca en el momento más fuerte
 *    (`indiceInicialDelCursor`) y la lectura dice el minuto y cada valor.
 *  · Se arrastra con el dedo en horizontal (`touch-action: pan-y`: en
 *    vertical la página sigue desplazándose) o se pasa el ratón.
 *  · Bajo el dedo, el punto de cada serie crece y lleva al lado su valor
 *    (`components/ui/usar-lupa.ts`); al soltar vuelve a su tamaño y el cursor
 *    se queda donde estaba.
 *  · Con el teclado: es un `slider`; ← → mueven un punto, con Mayús diez,
 *    Inicio y Fin van a los extremos y Escape lo devuelve a su sitio.
 *  · El mismo cursor mueve el punto del mapa (`cursor.tsx`).
 *  · El marco de foco solo sale con el teclado: tras tocar o pulsar con el
 *    ratón no se pinta (`data-puntero`), aunque el navegador dé el foco por
 *    visible.
 *  · Debajo de cada línea, un degradado tenue que se apaga hacia la base (el
 *    mismo trato que la gráfica de forma): la línea manda y el relleno solo
 *    dice hacia dónde queda el cero.
 *
 * El color solo identifica la serie en su raya de la lectura; cada gráfica
 * lleva además su nombre escrito, y los valores van en la tinta del texto.
 * Colores validados con el validador de `dataviz` en claro y en oscuro
 * (`ficha.module.css`, `--g-*`); la altitud es gris a propósito: es contexto.
 */

type Clave = "potencia" | "velocidad" | "pulso" | "altitud";

interface Grafica {
  clave: Clave;
  nombre: string;
  valores: (number | null)[];
  min: number;
  max: number;
  media: number | null;
  tope: number | null;
  texto: (v: number | null) => string;
  /** La unidad, escrita a la derecha del nombre de la gráfica. */
  unidad: string;
  /** Trazo de la línea y del área, en una caja de 360 × 64. */
  linea: string;
  area: string;
}

const ANCHO = 360;
const ALTO = 64;
const AIRE = 5;

function construir(clave: Clave, nombre: string, valores: (number | null)[], desdeCero: boolean, texto: (v: number | null) => string, unidad: string): Grafica | null {
  const con = valores.filter((v): v is number => v != null);
  if (con.length < 2) return null;
  let min = Math.min(...con);
  let max = Math.max(...con);
  // Una altitud que no se mueve (el rodillo, la pista) no es un perfil: no se pinta.
  if (clave === "altitud" && max - min < 3) return null;
  if (desdeCero) min = 0;
  if (max - min < 1) max = min + 1;
  const n = valores.length;
  const x = (i: number) => (i / (n - 1)) * ANCHO;
  const y = (v: number) => AIRE + (1 - (v - min) / (max - min)) * (ALTO - AIRE * 2);
  let linea = "";
  let area = "";
  let abierto = false;
  let inicio = 0;
  let ultimo = 0;
  for (let i = 0; i < n; i++) {
    const v = valores[i];
    if (v == null) {
      if (abierto) area += `L${x(ultimo).toFixed(1)},${ALTO}L${x(inicio).toFixed(1)},${ALTO}Z`;
      abierto = false;
      continue;
    }
    const p = `${x(i).toFixed(1)},${y(v).toFixed(1)}`;
    if (!abierto) {
      linea += `M${p}`;
      area += `M${p}`;
      inicio = i;
      abierto = true;
    } else {
      linea += `L${p}`;
      area += `L${p}`;
    }
    ultimo = i;
  }
  if (abierto) area += `L${x(ultimo).toFixed(1)},${ALTO}L${x(inicio).toFixed(1)},${ALTO}Z`;
  const media = con.reduce((a, b) => a + b, 0) / con.length;
  return { clave, nombre, valores, min, max, media, tope: Math.max(...con), texto, unidad, linea, area };
}

/** Donde el cursor cae en un hueco de la serie. */
const SIN = SIN_DATO_EN_LA_FICHA;

const entero = (unidad: string) => (v: number | null) => (v == null ? SIN : `${Math.round(v)} ${unidad}`);

function textoDeVelocidad(disciplina: string | null): (v: number | null) => string {
  if (disciplina === "carrera") return (v) => (v == null || v <= 0.3 ? SIN : formatPace(v));
  if (disciplina === "natacion") return (v) => (v == null || v <= 0.1 ? SIN : formatSwimPace(v));
  return (v) => (v == null || v <= 0 ? SIN : formatSpeed(v));
}

function unidadDeVelocidad(disciplina: string | null): string {
  return disciplina === "carrera" ? "min/km" : disciplina === "natacion" ? "min/100 m" : "km/h";
}

/** «324 W» → ["324", "W"]; «4:12/km» → ["4:12", "/km"]: el valor va en negrita y la unidad no. */
function partir(texto: string): [string, string] {
  if (texto === SIN) return ["", SIN];
  const m = /^(.*?)(\s[^\d\s]+|\/.+)$/.exec(texto);
  return m ? [m[1], m[2].trim()] : [texto, ""];
}

export function GraficasDeLaFicha({ series, disciplina, conPotencia }: { series: SeriesDeLaFicha; disciplina: string | null; conPotencia: boolean }) {
  const indice = useIndiceDelCursor();
  const inicio = useInicioDelCursor();
  const poner = usePonerCursor();
  const lienzo = useLupa();
  const id = useId();
  // ¿Lo último fue un dedo o el ratón? Entonces el foco no lleva marco.
  const [conPuntero, setConPuntero] = useState(false);
  const n = series.t.length;

  const graficas = useMemo(() => {
    const g: (Grafica | null)[] = [];
    if (conPotencia && series.potencia) g.push(construir("potencia", "Potencia", series.potencia, true, entero("W"), "W"));
    else if (series.velocidad) g.push(construir("velocidad", disciplina === "ciclismo" ? "Velocidad" : "Ritmo", series.velocidad, false, textoDeVelocidad(disciplina), unidadDeVelocidad(disciplina)));
    if (series.pulso) g.push(construir("pulso", "Pulso", series.pulso, false, entero("ppm"), "ppm"));
    if (series.altitud) g.push(construir("altitud", "Altitud", series.altitud, false, entero("m"), "m"));
    return g.filter((x): x is Grafica => x != null);
  }, [series, disciplina, conPotencia]);

  const indiceEn = useCallback(
    (clientX: number, el: HTMLElement) => {
      const caja = el.getBoundingClientRect();
      if (caja.width <= 0) return null;
      const r = Math.min(1, Math.max(0, (clientX - caja.left) / caja.width));
      return Math.round(r * (n - 1));
    },
    [n],
  );

  const alMover = (e: PointerEvent<HTMLDivElement>) => {
    // Con el ratón basta pasar por encima; con el dedo, mientras toca.
    if (e.pointerType !== "mouse" && e.buttons === 0 && e.type !== "pointerdown") return;
    poner(indiceEn(e.clientX, e.currentTarget));
  };

  const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
    setConPuntero(false);
    const paso = e.shiftKey ? 10 : 1;
    const ahora = indice ?? 0;
    let nuevo: number | null | undefined;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") nuevo = indice == null ? 0 : Math.min(n - 1, ahora + paso);
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") nuevo = indice == null ? 0 : Math.max(0, ahora - paso);
    else if (e.key === "Home") nuevo = 0;
    else if (e.key === "End") nuevo = n - 1;
    else if (e.key === "Escape") nuevo = inicio;
    if (nuevo === undefined) return;
    e.preventDefault();
    poner(nuevo);
  };

  if (graficas.length === 0) return null;

  const total = series.t[n - 1];
  const xPct = indice != null ? (indice / (n - 1)) * 100 : null;
  const lecturaHablada =
    indice == null
      ? "Sin cursor. Usa las flechas para recorrer la actividad."
      : `Minuto ${formatTimePrecise(series.t[indice])}. ${graficas.map((g) => `${g.nombre} ${g.texto(g.valores[indice])}`).join(", ")}.`;

  return (
    <div className={s.graficas}>
      {/* La lectura: una sola para todas las series. Su caja no cambia de
          tamaño al mover el cursor (rejilla fija, cifras tabulares). */}
      <div className={s.lectura} aria-hidden>
        <span className={s.tiempoDeLectura}>
          <Clock aria-hidden />
          <b>{indice == null ? "Media" : formatTimePrecise(series.t[indice])}</b>
        </span>
        {graficas.map((g) => {
          const [valor, unidad] = partir(g.texto(indice == null ? g.media : g.valores[indice]));
          return (
            <span key={g.clave} className={s.valorDeLectura}>
              <i className={s.raya} data-serie={g.clave} />
              <span>{g.nombre}</span>
              {valor ? <b>{valor}</b> : null}
              {unidad ? <span>{unidad}</span> : null}
            </span>
          );
        })}
      </div>

      <div
        ref={lienzo}
        className={s.lienzoDeGraficas}
        role="slider"
        tabIndex={0}
        aria-label="Cursor de las gráficas"
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={Math.round(total)}
        aria-valuenow={Math.round(indice == null ? 0 : series.t[indice])}
        aria-valuetext={lecturaHablada}
        onPointerDown={(e) => {
          setConPuntero(true);
          alMover(e);
        }}
        onPointerMove={alMover}
        onKeyDown={alTeclear}
        onBlur={() => setConPuntero(false)}
        data-puntero={conPuntero || undefined}
        data-graficas-enlazadas
      >
        {graficas.map((g) => {
          const v = indice != null ? g.valores[indice] : null;
          const yPct = v != null ? ((AIRE + (1 - (v - g.min) / (g.max - g.min)) * (ALTO - AIRE * 2)) / ALTO) * 100 : null;
          return (
            <div key={g.clave} className={s.grafica} data-serie={g.clave}>
              <div className={s.rotuloDeGrafica}>
                <span>{g.nombre}</span>
                <span>{g.unidad}</span>
              </div>
              <div className={s.trazo}>
                <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} preserveAspectRatio="none" aria-hidden focusable="false">
                  <defs>
                    <linearGradient id={`${id}-${g.clave}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" className={s.rellenoArriba} />
                      <stop offset="100%" className={s.rellenoAbajo} />
                    </linearGradient>
                  </defs>
                  {/* `data-trazo`: lo cuenta `tests/e2e/graficas-en-reposo.spec.ts`. El dato va dibujado
                      por defecto: estas gráficas no tienen entrada animada que pueda dejarlo oculto. */}
                  <path d={g.area} className={s.area} fill={`url(#${id}-${g.clave})`} data-trazo="area" />
                  <path d={g.linea} className={s.linea} data-trazo="linea" />
                </svg>
                {xPct != null && yPct != null ? (
                  <>
                    <i className={`${s.punto} ${PUNTO_CON_LUPA}`} style={{ left: `${xPct}%`, top: `${yPct}%` }} />
                    <ValorBajoElDedo x={xPct / 100} y={yPct / 100} filas={[{ texto: g.texto(v) }]} />
                  </>
                ) : null}
              </div>
            </div>
          );
        })}
        {xPct != null ? <i className={s.cursor} style={{ left: `${xPct}%` }} /> : null}
      </div>

      <div className={s.ejeDelTiempo} aria-hidden>
        {[0, 0.5, 1].map((f) => (
          <span key={f}>{f === 0 ? "0:00" : formatTimePrecise(Math.round(total * f))}</span>
        ))}
      </div>

      {/* Lo mismo en tabla, para quien no ve la gráfica. */}
      <table className="sr-only">
        <caption>Resumen de las series de la actividad</caption>
        <thead>
          <tr>
            <th scope="col">Serie</th>
            <th scope="col">Media</th>
            <th scope="col">Máximo</th>
          </tr>
        </thead>
        <tbody>
          {graficas.map((g) => (
            <tr key={g.clave}>
              <th scope="row">{g.nombre}</th>
              <td>{g.texto(g.media)}</td>
              <td>{g.texto(g.tope)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
