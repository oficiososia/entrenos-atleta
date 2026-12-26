import { distanciaM } from "@/lib/actividades/traza";
import { formatNumber } from "@/lib/format";
import { distanciasDe, trazoDelPerfil } from "@/lib/segmentos/perfil";
import { largoCorto } from "@/lib/segmentos/resumen";
import type { PasoPorSegmento, SegmentoConForma } from "@/lib/segmentos/segmento";

import z from "./segmentos-ajustes.module.css";
import styles from "./segmentos.module.css";

/**
 * Dos dibujos de la ficha de un segmento, sin texto dentro (las
 * cifras están en la tabla «Tiempos» y en la línea de medidas):
 *
 *   · `PerfilDelSegmento`: su altitud contra la distancia (las `alturas`
 *     guardadas con su forma). Sin altitud no se pinta;
 *   · `TendenciaDeTiempos`: un punto por paso —la fecha a lo ancho y el tiempo
 *     a lo alto, con lo rápido ARRIBA—, el mejor relleno y los que no son
 *     limpios (GPS dudoso, con parada) a trazos. Con menos de tres pasos no se
 *     pinta.
 */
const ANCHO = 600;
const ALTO = 112;

export function PerfilDelSegmento({ segmento }: { segmento: Pick<SegmentoConForma, "puntos" | "alturas"> }) {
  if (!segmento.alturas) return null;
  const d = distanciasDe(segmento.puntos, distanciaM);
  const total = d[d.length - 1];
  const trazo = trazoDelPerfil(d, segmento.alturas, [0, total], ANCHO, ALTO);
  if (!trazo) return null;
  return (
    <div>
      <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} preserveAspectRatio="none" className={styles.perfil} role="img" aria-label={`Perfil: de ${trazo.min} a ${trazo.max} m de altitud en ${largoCorto(total)}`}>
        <path d={trazo.area} className={styles.perfilArea} />
        <path d={trazo.linea} className={styles.perfilLinea} vectorEffect="non-scaling-stroke" />
      </svg>
      <div className={styles.escala} aria-hidden>
        <span>
          {formatNumber(trazo.min)}–{formatNumber(trazo.max)} m
        </span>
        <span>{largoCorto(total)}</span>
      </div>
    </div>
  );
}

export function TendenciaDeTiempos({ pasos, mejorId }: { pasos: readonly PasoPorSegmento[]; mejorId: string | null }) {
  if (pasos.length < 3) return null;
  const orden = [...pasos].sort((a, b) => a.inicioAt.localeCompare(b.inicioAt));
  const t = orden.map((p) => Date.parse(p.inicioAt));
  const t0 = t[0];
  const ancho = Math.max(1, t[t.length - 1] - t0);
  const rapido = Math.min(...orden.map((p) => p.duracionS));
  const lento = Math.max(...orden.map((p) => p.duracionS));
  const alto = Math.max(1, lento - rapido);
  const x = (i: number) => ((t[i] - t0) / ancho) * 100;
  const y = (s: number) => ((s - rapido) / alto) * 100;
  return (
    <div className={z.tendencia} role="img" aria-label={`Tendencia de ${orden.length} tiempos; lo rápido, arriba`}>
      <div className={z.tendenciaLienzo}>
        <svg className={z.tendenciaLineas} aria-hidden>
          {orden.slice(1).map((p, i) => (
            <line key={p.id} x1={`${x(i)}%`} y1={`${y(orden[i].duracionS)}%`} x2={`${x(i + 1)}%`} y2={`${y(p.duracionS)}%`} />
          ))}
        </svg>
        {orden.map((p, i) => (
          <span
            key={p.id}
            className={p.id === mejorId ? z.tendenciaMejor : z.tendenciaPunto}
            data-dudoso={p.calidad !== "ok"}
            style={{ left: `${x(i)}%`, top: `${y(p.duracionS)}%` }}
          />
        ))}
      </div>
    </div>
  );
}
