"use client";

import { ArrowUp } from "lucide-react";

import type { GraficaDelDia } from "@/lib/meteo/grafica-del-dia";
import { ICONO_DICHO } from "@/lib/meteo/resumen-del-dia";
import { VIENTO_RELEVANTE } from "@/lib/meteo/tiempo-de-la-sesion";
import {
  ChartReadout,
  type LecturaDePunto,
} from "@/components/ui/chart-readout";
import { EntradaDeGrafica } from "@/components/ui/entra-en-pantalla";
import { ENTRA } from "@/lib/ui/entrada-en-pantalla";

import { IconoDelTiempoVista } from "./icono-del-tiempo";
import styles from "./grafica-del-tiempo.module.css";

/**
 * LA GRÁFICA DEL DÍA desde 768 px (iPad y escritorio) de la vista «El tiempo»:
 * una TABLA con una columna por hora —la hora, el cielo, la temperatura, la
 * gráfica, los mm y el % de lluvia (SOLO si llueve; un día seco no tiene esas
 * filas), el viento con su flecha y
 * la racha— y, en medio, la gráfica que le da forma: la temperatura en CURVA,
 * la lluvia en BARRAS, la noche sombreada (en toda la columna), el amanecer y
 * el atardecer, el «ahora» y las bandas de la mejor hora. Hoy, lo que ya pasó,
 * atenuado. En el móvil la sustituye `horas-del-dia.tsx` (las horas a lo alto):
 * las dos pintan lo mismo de `graficaDelDia` (`lib/meteo/grafica-del-dia.ts`).
 *
 * La gráfica es SVG a mano, como las demás de la app: alto fijo y ancho
 * estirado (`preserveAspectRatio="none"` con `vector-effect`), en una celda que
 * abarca todas las columnas de las horas, así que cada punto cae en su
 * columna. `ChartReadout` da la lectura de cada hora al tocar y arrastrar.
 */

const ANCHO = 1000;
const ALTO = 120;
const CURVA_ARRIBA = 14;
const CURVA_ABAJO = 70;
const LLUVIA_ALTO = 46;

const mm = (x: number) =>
  x.toLocaleString("es-ES", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

export function GraficaDelTiempo({
  g,
  titulo,
}: {
  g: GraficaDelDia;
  titulo: string;
}) {
  const n = g.horas.length;
  const ancho = ANCHO / n;
  const xDe = (posicion: number) => (posicion / n) * ANCHO;
  const rango = g.temperatura.max - g.temperatura.min || 1;
  const yTemp = (t: number) =>
    CURVA_ARRIBA +
    (1 - (t - g.temperatura.min) / rango) * (CURVA_ABAJO - CURVA_ARRIBA);
  const pts = g.horas.map((h, i) => ({
    x: xDe(i + 0.5),
    y: yTemp(h.temperaturaC),
  }));
  const NS = { vectorEffect: "non-scaling-stroke" as const };
  const ahora = g.ahora != null ? Math.floor(g.ahora) : null;
  // Un día seco no gasta dos filas vacías: las de los mm y el %, solo si alguna hora llueve.
  const llueve = g.horas.some((h) => h.llueve);

  /** Lo que marca cada columna: la noche, lo pasado, la mejor hora y la hora en curso. */
  const marcas = (i: number) => {
    const h = g.horas[i];
    return {
      "data-noche": h.noche || undefined,
      "data-pasada": h.pasada || undefined,
      "data-banda": h.banda ?? undefined,
      "data-ahora": i === ahora || undefined,
    };
  };

  const lecturas: LecturaDePunto[] = g.horas.map((h) => ({
    titulo: `${h.horaLocal}:00`,
    valores: [
      {
        nombre: "Temperatura",
        valor: `${Math.round(h.temperaturaC)}°`,
        color: "var(--color-warning)",
      },
      {
        nombre: "Lluvia",
        valor: `${mm(h.lluviaMm ?? 0)} mm${h.probLluviaPct != null ? ` · ${Math.round(h.probLluviaPct)} %` : ""}`,
        color: "var(--color-info-text)",
      },
      {
        nombre: "Viento",
        valor: `${Math.round(h.vientoKmh)} km/h del ${h.cardinal}${h.rachaKmh != null ? `, rachas ${Math.round(h.rachaKmh)}` : ""}`,
      },
    ],
    ys: [{ y: yTemp(h.temperaturaC) / ALTO, color: "var(--color-warning)" }],
  }));

  return (
    <EntradaDeGrafica
      className={styles.grafica}
      clave={`grafica-${g.horas[0]?.clave}`}
    >
      <table
        className={styles.tabla}
        style={{ "--horas": n } as React.CSSProperties}
      >
        <caption className="sr-only">
          Hora a hora, {titulo.toLowerCase()}
        </caption>
        <colgroup>
          <col className={styles.colCabeza} />
          {g.horas.map((h) => (
            <col key={h.clave} />
          ))}
        </colgroup>
        <thead>
          <tr className={styles.filaHoras}>
            <th scope="col" className={styles.cabeza}>
              <span className="sr-only">Hora</span>
            </th>
            {g.horas.map((h, i) => (
              <th key={h.clave} scope="col" {...marcas(i)}>
                {i === ahora ? (
                  <span className={styles.ahoraEtiqueta}>Ahora</span>
                ) : (
                  String(h.horaLocal).padStart(2, "0")
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr className={styles.filaCielo}>
            <th scope="row" className={styles.cabeza}>
              <span className="sr-only">Cielo</span>
            </th>
            {g.horas.map((h, i) => (
              <td
                key={h.clave}
                {...marcas(i)}
                aria-label={h.icono ? ICONO_DICHO[h.icono] : "sin dato"}
              >
                <IconoDelTiempoVista icono={h.icono} className={styles.icono} />
              </td>
            ))}
          </tr>
          <tr className={styles.filaTemp}>
            <th scope="row" className={styles.cabeza}>
              <span className={styles.muestraTemp} aria-hidden />
              °C
            </th>
            {g.horas.map((h, i) => (
              <td
                key={h.clave}
                {...marcas(i)}
                data-extremo={
                  i === g.temperatura.iMax
                    ? "max"
                    : i === g.temperatura.iMin
                      ? "min"
                      : undefined
                }
              >
                {Math.round(h.temperaturaC)}°
              </td>
            ))}
          </tr>
          <tr className={styles.filaGrafica}>
            <th scope="row" className={styles.cabeza}>
              <span className="sr-only">Gráfica</span>
            </th>
            <td colSpan={n} className={styles.celdaGrafica}>
              <ChartReadout
                lecturas={lecturas}
                xs={g.horas.map((_, i) => (i + 0.5) / n)}
                marcoClassName={styles.marco}
              >
                <svg
                  viewBox={`0 0 ${ANCHO} ${ALTO}`}
                  preserveAspectRatio="none"
                  className={styles.svg}
                  role="img"
                  aria-label={g.descripcion}
                >
                  {g.noche.map((t) => (
                    <rect
                      key={`n${t.desde}`}
                      x={xDe(t.desde)}
                      y={0}
                      width={xDe(t.hasta) - xDe(t.desde)}
                      height={ALTO}
                      className={styles.noche}
                    />
                  ))}
                  {g.bandas.map((b) => (
                    <g
                      key={`b${b.titulo}`}
                      data-estado={b.estado}
                      className={styles.banda}
                    >
                      <rect
                        x={xDe(b.desde)}
                        y={0}
                        width={xDe(b.hasta) - xDe(b.desde)}
                        height={ALTO}
                      />
                      <line
                        x1={xDe(b.desde)}
                        x2={xDe(b.hasta)}
                        y1={1.5}
                        y2={1.5}
                        {...NS}
                      />
                    </g>
                  ))}
                  {g.ahora != null && (
                    <rect
                      x={0}
                      y={0}
                      width={xDe(g.ahora)}
                      height={ALTO}
                      className={styles.pasado}
                    />
                  )}
                  <line
                    x1={0}
                    x2={ANCHO}
                    y1={ALTO - 0.5}
                    y2={ALTO - 0.5}
                    className={styles.base}
                    {...NS}
                  />
                  <g {...ENTRA.area}>
                    {g.horas.map((h, i) => {
                      const lluvia = h.lluviaMm ?? 0;
                      if (lluvia <= 0) return null;
                      const alto = Math.max(
                        1.5,
                        (lluvia / g.lluviaTopeMm) * LLUVIA_ALTO,
                      );
                      return (
                        <rect
                          key={h.clave}
                          x={xDe(i) + ancho * 0.2}
                          y={ALTO - alto}
                          width={ancho * 0.6}
                          height={alto}
                          className={styles.lluvia}
                          data-llueve={h.llueve || undefined}
                        />
                      );
                    })}
                  </g>
                  {g.marcasDeLuz.map((m) => (
                    <line
                      key={m.tipo}
                      x1={xDe(m.posicion)}
                      x2={xDe(m.posicion)}
                      y1={0}
                      y2={ALTO}
                      className={styles.luz}
                      {...NS}
                    />
                  ))}
                  {g.ahora != null && (
                    <line
                      x1={xDe(g.ahora)}
                      x2={xDe(g.ahora)}
                      y1={0}
                      y2={ALTO}
                      className={styles.ahora}
                      {...NS}
                    />
                  )}
                  <g {...ENTRA.area}>
                    <path
                      d={pts
                        .map(
                          (p, k) =>
                            `${k === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`,
                        )
                        .join(" ")}
                      className={styles.temp}
                      {...NS}
                    />
                  </g>
                </svg>
              </ChartReadout>
            </td>
          </tr>
          {llueve && (
            <>
              <tr className={styles.filaLluvia}>
                <th scope="row" className={styles.cabeza}>
                  <span className={styles.muestraLluvia} aria-hidden />
                  mm
                </th>
                {g.horas.map((h, i) => (
                  <td
                    key={h.clave}
                    {...marcas(i)}
                    data-llueve={h.llueve || undefined}
                  >
                    {h.llueve && (h.lluviaMm ?? 0) > 0 ? (
                      mm(h.lluviaMm!)
                    ) : (
                      <span className="sr-only">{h.llueve ? "0" : "seco"}</span>
                    )}
                  </td>
                ))}
              </tr>
              <tr className={styles.filaLluvia}>
                <th scope="row" className={styles.cabeza}>
                  % lluvia
                </th>
                {g.horas.map((h, i) => (
                  <td
                    key={h.clave}
                    {...marcas(i)}
                    data-llueve={h.llueve || undefined}
                  >
                    {h.llueve && h.probLluviaPct != null
                      ? Math.round(h.probLluviaPct)
                      : null}
                  </td>
                ))}
              </tr>
            </>
          )}
          <tr className={styles.filaViento}>
            <th scope="row" className={styles.cabeza}>
              km/h
            </th>
            {g.horas.map((h, i) => (
              <td
                key={h.clave}
                {...marcas(i)}
                data-fuerte={h.vientoFuerte || undefined}
              >
                <ArrowUp
                  className={styles.flecha}
                  style={{ transform: `rotate(${h.flechaGrados}deg)` }}
                  aria-hidden
                />
                <span className="sr-only">del {h.cardinal} </span>
                {Math.round(h.vientoKmh)}
              </td>
            ))}
          </tr>
          <tr className={styles.filaRacha}>
            <th scope="row" className={styles.cabeza}>
              racha
            </th>
            {g.horas.map((h, i) => (
              <td
                key={h.clave}
                {...marcas(i)}
                data-fuerte={
                  (h.rachaKmh ?? 0) >= VIENTO_RELEVANTE.rachaKmh || undefined
                }
              >
                {h.rachaKmh != null ? Math.round(h.rachaKmh) : null}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </EntradaDeGrafica>
  );
}
