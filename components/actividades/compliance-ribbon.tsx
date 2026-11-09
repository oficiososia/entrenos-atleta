"use client";

/**
 * Compliance ribbon: tira horizontal de 12px que segmenta la actividad por
 * cumplimiento del plan (verde dentro de banda, ámbar ±10%, rojo fuera).
 *
 * Calcula contra los streams reales muestreados a 30s, comparando cada bucket
 * con la `OverlaySpan` que lo cubre. Sin banda numérica (targetMin/Max null)
 * no podemos evaluar — esa porción queda neutra (gris claro).
 */

import { useMemo } from "react";

import type { OverlaySpan } from "@/lib/actividades/overlay";
import type { CompactStreams } from "@/components/actividades/streams-chart";
import type { DisciplineCode } from "@/lib/workouts/stringify";

type Severity = "ok" | "warn" | "off" | "neutral";

interface RibbonSegment {
  startS: number;
  endS: number;
  severity: Severity;
  zone: string | null;
  /** % de tiempo dentro de banda en este segmento (0..100). */
  inBandPct: number;
  /** Etiqueta del span original. */
  label?: string;
}

function metricKeyFor(
  discipline: DisciplineCode | null | undefined,
): keyof Pick<CompactStreams, "heartrate" | "watts"> | null {
  if (discipline === "ciclismo") return "watts";
  if (discipline === "carrera" || discipline === "natacion") return "heartrate";
  return null;
}

function classify(
  v: number,
  min: number,
  max: number,
): Exclude<Severity, "neutral"> {
  if (v >= min && v <= max) return "ok";
  const margin = (max - min) * 0.1 || max * 0.1;
  if (v >= min - margin && v <= max + margin) return "warn";
  return "off";
}

function severityColor(s: Severity): string {
  switch (s) {
    case "ok":
      return "var(--color-success)";
    case "warn":
      return "var(--color-warning)";
    case "off":
      return "var(--color-danger)";
    case "neutral":
      return "var(--color-surface-2)";
  }
}

export function ComplianceRibbon({
  overlay,
  streams,
  discipline,
}: {
  overlay: OverlaySpan[];
  streams: CompactStreams;
  discipline: DisciplineCode | null | undefined;
}) {
  const segments = useMemo<RibbonSegment[]>(() => {
    const metricKey = metricKeyFor(discipline);
    if (!metricKey) return [];
    const values = streams[metricKey];
    const times = streams.sampled_at_s;
    if (!values || !times || values.length === 0) return [];
    const t0 = times[0];

    const out: RibbonSegment[] = [];
    for (const span of overlay) {
      if (span.kind === "rest") {
        // Descansos: los marcamos neutros (no medimos cumplimiento del rest).
        out.push({
          startS: span.startS,
          endS: span.endS,
          severity: "neutral",
          zone: span.zone,
          inBandPct: 0,
          label: span.label,
        });
        continue;
      }
      const { targetMin, targetMax } = span;
      if (targetMin == null || targetMax == null) {
        out.push({
          startS: span.startS,
          endS: span.endS,
          severity: "neutral",
          zone: span.zone,
          inBandPct: 0,
          label: span.label,
        });
        continue;
      }

      // Muestreamos values en [startS, endS] (tiempos absolutos = t0 + offset)
      const counts: Record<Exclude<Severity, "neutral">, number> = {
        ok: 0,
        warn: 0,
        off: 0,
      };
      let total = 0;
      const start = t0 + span.startS;
      const end = t0 + span.endS;
      for (let i = 0; i < times.length; i++) {
        const t = times[i];
        if (t < start) continue;
        if (t > end) break;
        const v = values[i];
        if (typeof v !== "number" || Number.isNaN(v)) continue;
        counts[classify(v, targetMin, targetMax)] += 1;
        total += 1;
      }
      let severity: Severity = "neutral";
      let inBandPct = 0;
      if (total > 0) {
        inBandPct = (counts.ok / total) * 100;
        // Severidad agregada del segmento (mayoría simple, sesgada a peor).
        if (counts.off > total * 0.4) severity = "off";
        else if (counts.warn + counts.off > total * 0.4) severity = "warn";
        else severity = "ok";
      }
      out.push({
        startS: span.startS,
        endS: span.endS,
        severity,
        zone: span.zone,
        inBandPct,
        label: span.label,
      });
    }
    return out;
  }, [overlay, streams, discipline]);

  if (segments.length === 0) return null;
  const totalS = segments[segments.length - 1].endS - segments[0].startS;
  if (totalS <= 0) return null;

  return (
    <div className="mt-3">
      <div
        className="flex h-3 w-full overflow-hidden rounded-full bg-[color:var(--color-surface-2)]"
        role="img"
        aria-label="Cumplimiento del plan"
      >
        {segments.map((seg, i) => {
          const w = ((seg.endS - seg.startS) / totalS) * 100;
          if (w <= 0) return null;
          const pct = Math.round(seg.inBandPct);
          const title =
            seg.severity === "neutral"
              ? `${seg.label ?? "—"}`
              : `${seg.label ?? "—"} · ${pct}% en zona`;
          return (
            <span
              key={i}
              style={{ width: `${w}%`, backgroundColor: severityColor(seg.severity) }}
              title={title}
            />
          );
        })}
      </div>
      <div className="mt-1.5 flex items-center gap-3 text-[0.75rem] text-[color:var(--color-fg-muted)]">
        <span className="inline-flex items-center gap-1">
          <span
            className="inline-block size-2 rounded-sm"
            style={{ backgroundColor: "var(--color-success)" }}
            aria-hidden
          />
          En zona
        </span>
        <span className="inline-flex items-center gap-1">
          <span
            className="inline-block size-2 rounded-sm"
            style={{ backgroundColor: "var(--color-warning)" }}
            aria-hidden
          />
          ±10%
        </span>
        <span className="inline-flex items-center gap-1">
          <span
            className="inline-block size-2 rounded-sm"
            style={{ backgroundColor: "var(--color-danger)" }}
            aria-hidden
          />
          Fuera
        </span>
      </div>
    </div>
  );
}
