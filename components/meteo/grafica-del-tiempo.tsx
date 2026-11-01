"use client";

import { ArrowUp, Sunrise, Sunset } from "lucide-react";

import type { GraficaDelDia } from "@/lib/meteo/grafica-del-dia";
import { ChartReadout, type LecturaDePunto } from "@/components/ui/chart-readout";
import { EntradaDeGrafica } from "@/components/ui/entra-en-pantalla";
import { ENTRA } from "@/lib/ui/entrada-en-pantalla";

import { IconoDelTiempoVista } from "./icono-del-tiempo";
import styles from "./grafica-del-tiempo.module.css";

/**
 * LA GRÁFICA DEL DÍA de la vista completa del tiempo (`/tiempo/[fecha]`): la
 * temperatura en CURVA, la lluvia en BARRAS (mm; el % en la lectura), el
 * viento con su FLECHA de dirección y sus rachas, la noche sombreada con el
 * amanecer y el atardecer, el «ahora» y las bandas de la mejor hora.
 *
 * SVG a mano, como las demás gráficas de la app (`grafica-de-picos.tsx`): alto
 * fijo y ancho estirado (`preserveAspectRatio="none"` con
 * `vector-effect="non-scaling-stroke"`), y lo que no puede deformarse —cifras,
 * iconos, flechas— en HTML encima, colocado en porcentaje. `ChartReadout` da
 * la lectura exacta de cada hora al pasar el ratón o al tocar y arrastrar
 * (iPad). Las 24 columnas caben a 390 px sin desplazarse.
 *
 * Todo llega hecho de `graficaDelDia` (`lib/meteo/grafica-del-dia.ts`); aquí no
 * se calcula nada del tiempo, solo dónde va cada cosa.
 */

const ANCHO = 1000;
const ALTO = 150;
/** La curva vive arriba; las barras de lluvia, abajo, hasta este alto. */
const CURVA_ARRIBA = 18;
const CURVA_ABAJO = 92;
const LLUVIA_ALTO = 56;
/** Cada cuántas horas se escriben la hora, el icono y el viento. */
const CADA = 3;

export function GraficaDelTiempo({ g, clave }: { g: GraficaDelDia; clave: string }) {
  const n = g.horas.length;
  const ancho = ANCHO / n;
  const xDe = (posicion: number) => (posicion / n) * ANCHO;
  const pct = (posicion: number) => `${(posicion / n) * 100}%`;
  const rango = g.temperatura.max - g.temperatura.min || 1;
  const yTemp = (t: number) => CURVA_ARRIBA + (1 - (t - g.temperatura.min) / rango) * (CURVA_ABAJO - CURVA_ARRIBA);
  const pts = g.horas.map((h, i) => ({ x: xDe(i + 0.5), y: yTemp(h.temperaturaC) }));
  const NS = { vectorEffect: "non-scaling-stroke" as const };
  const marcadas = g.horas.map((h, i) => ({ h, i })).filter(({ h }) => h.horaLocal % CADA === 0);

  const lecturas: LecturaDePunto[] = g.horas.map((h) => ({
    titulo: `${h.horaLocal}:00`,
    valores: [
      { nombre: "Temperatura", valor: `${Math.round(h.temperaturaC)}°`, color: "var(--color-warning)" },
      {
        nombre: "Lluvia",
        valor: `${(h.lluviaMm ?? 0).toLocaleString("es-ES", { maximumFractionDigits: 1 })} mm${h.probLluviaPct != null ? ` · ${Math.round(h.probLluviaPct)} %` : ""}`,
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
    <EntradaDeGrafica className={styles.grafica} clave={clave}>
      <p className={styles.leyenda} aria-hidden>
        <span className={styles.leyendaItem}>
          <span className={styles.leyendaTemp} /> Temperatura
        </span>
        <span className={styles.leyendaItem}>
          <span className={styles.leyendaLluvia} /> Lluvia (mm)
        </span>
        <span className={styles.leyendaItem}>
          <ArrowUp className={styles.leyendaIcono} /> Viento (rachas)
        </span>
        <span className={styles.leyendaItem}>
          <span className={styles.leyendaNoche} /> Noche
        </span>
        {g.bandas.some((b) => b.estado === "buena") && (
          <span className={styles.leyendaItem}>
            <span className={styles.leyendaBanda} /> Mejor hora
          </span>
        )}
        {g.bandas.some((b) => b.estado === "menos-mala") && (
          <span className={styles.leyendaItem}>
            <span className={styles.leyendaBanda} data-estado="menos-mala" /> Menos mala
          </span>
        )}
      </p>

      {/* Iconos cada tres horas. */}
      <div className={styles.filaIconos} aria-hidden>
        {marcadas.map(({ h, i }) => (
          <span key={h.clave} className={styles.colocado} style={{ left: pct(i + 0.5) }}>
            <IconoDelTiempoVista icono={h.icono} className={styles.icono} />
          </span>
        ))}
      </div>

      <ChartReadout lecturas={lecturas} xs={g.horas.map((_, i) => (i + 0.5) / n)} marcoClassName={styles.marco}>
        <svg
          viewBox={`0 0 ${ANCHO} ${ALTO}`}
          preserveAspectRatio="none"
          className={styles.svg}
          role="img"
          aria-label={g.descripcion}
        >
          {g.noche.map((t) => (
            <rect key={`n${t.desde}`} x={xDe(t.desde)} y={0} width={xDe(t.hasta) - xDe(t.desde)} height={ALTO} className={styles.noche} />
          ))}
          {g.bandas.map((b) => (
            <g key={`b${b.titulo}`} data-estado={b.estado} className={styles.banda}>
              <rect x={xDe(b.desde)} y={0} width={xDe(b.hasta) - xDe(b.desde)} height={ALTO} />
              <line x1={xDe(b.desde)} x2={xDe(b.hasta)} y1={1.5} y2={1.5} {...NS} />
            </g>
          ))}
          <line x1={0} x2={ANCHO} y1={ALTO - 0.5} y2={ALTO - 0.5} className={styles.base} {...NS} />
          <g {...ENTRA.area}>
            {g.horas.map((h, i) => {
              const mm = h.lluviaMm ?? 0;
              if (mm <= 0) return null;
              const alto = Math.max(1.5, (mm / g.lluviaTopeMm) * LLUVIA_ALTO);
              return (
                <rect
                  key={h.clave}
                  x={xDe(i) + ancho * 0.18}
                  y={ALTO - alto}
                  width={ancho * 0.64}
                  height={alto}
                  className={styles.lluvia}
                  data-llueve={h.llueve || undefined}
                />
              );
            })}
          </g>
          {g.marcasDeLuz.map((m) => (
            <line key={m.tipo} x1={xDe(m.posicion)} x2={xDe(m.posicion)} y1={0} y2={ALTO} className={styles.luz} {...NS} />
          ))}
          {g.ahora != null && (
            <line x1={xDe(g.ahora)} x2={xDe(g.ahora)} y1={0} y2={ALTO} className={styles.ahora} {...NS} />
          )}
          <g {...ENTRA.area}>
            <path
              d={pts.map((p, k) => `${k === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")}
              className={styles.temp}
              {...NS}
            />
          </g>
        </svg>
        {/* La máxima y la mínima, escritas junto a la curva. */}
        {[
          { i: g.temperatura.iMax, t: g.temperatura.max, arriba: true },
          ...(g.temperatura.iMin !== g.temperatura.iMax ? [{ i: g.temperatura.iMin, t: g.temperatura.min, arriba: false }] : []),
        ].map((e) => (
          <span
            key={e.arriba ? "max" : "min"}
            className={styles.cifra}
            data-arriba={e.arriba || undefined}
            style={{ left: pct(e.i + 0.5), top: `${(yTemp(e.t) / ALTO) * 100}%` }}
            aria-hidden
          >
            {Math.round(e.t)}°
          </span>
        ))}
      </ChartReadout>

      {/* El eje: la hora cada tres, y el amanecer y el atardecer con su hora. */}
      <div className={styles.filaHoras} aria-hidden>
        {marcadas.map(({ h, i }) => (
          <span key={h.clave} className={styles.colocado} style={{ left: pct(i + 0.5) }}>
            {h.horaLocal}
          </span>
        ))}
      </div>
      <div className={styles.filaLuz} aria-hidden>
        {g.marcasDeLuz.map((m) => {
          const Icono = m.tipo === "amanecer" ? Sunrise : Sunset;
          return (
            <span key={m.tipo} className={styles.colocado} style={{ left: pct(m.posicion) }}>
              <Icono className={styles.luzIcono} />
              {m.hora}
            </span>
          );
        })}
      </div>

      {/* El viento cada tres horas: la flecha hacia donde va, la media y, debajo, la racha. */}
      <div className={styles.filaViento} aria-hidden>
        {marcadas.map(({ h, i }) => (
          <span key={h.clave} className={styles.colocado} style={{ left: pct(i + 0.5) }}>
            <ArrowUp className={styles.flecha} style={{ transform: `rotate(${h.flechaGrados}deg)` }} />
            <span className={styles.vientoMedia}>{Math.round(h.vientoKmh)}</span>
            {h.rachaKmh != null && <span className={styles.vientoRacha}>{Math.round(h.rachaKmh)}</span>}
          </span>
        ))}
      </div>
    </EntradaDeGrafica>
  );
}
