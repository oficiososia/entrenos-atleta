/**
 * Helpers de formato para métricas de Strava. Sin dependencias.
 * No tienen "server-only": valen para server y cliente.
 */

import type { DisciplineCode } from "@/lib/workouts/stringify";

/* Distancia */
export function formatDistance(m: number | null | undefined): string {
  if (m == null) return "—";
  if (m >= 10000) return `${(m / 1000).toFixed(1)} km`;
  if (m >= 1000) return `${(m / 1000).toFixed(2)} km`;
  return `${Math.round(m)} m`;
}

/* Duración: "1h 23min" / "45 min" / "30 s" */
export function formatDuration(s: number | null | undefined): string {
  if (s == null) return "—";
  const total = Math.round(s);
  if (total < 60) return `${total}s`;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  if (h > 0) return `${h}h ${m}min`;
  return `${m} min`;
}

/* Pace running: min:ss/km a partir de speed (m/s) */
export function formatPace(speed_ms: number | null | undefined): string {
  if (!speed_ms || speed_ms <= 0) return "—";
  const secPerKm = 1000 / speed_ms;
  const min = Math.floor(secPerKm / 60);
  const sec = Math.round(secPerKm % 60);
  return `${min}:${String(sec).padStart(2, "0")}/km`;
}

/* Pace natación: min:ss/100m */
export function formatSwimPace(speed_ms: number | null | undefined): string {
  if (!speed_ms || speed_ms <= 0) return "—";
  const secPer100 = 100 / speed_ms;
  const min = Math.floor(secPer100 / 60);
  const sec = Math.round(secPer100 % 60);
  return `${min}:${String(sec).padStart(2, "0")}/100m`;
}

/* Velocidad ciclismo: km/h */
export function formatSpeed(speed_ms: number | null | undefined): string {
  if (!speed_ms || speed_ms <= 0) return "—";
  const kmh = speed_ms * 3.6;
  return `${kmh.toFixed(1)} km/h`;
}

/**
 * Devuelve la métrica de "ritmo/velocidad" adecuada para la disciplina dada.
 */
export function formatIntensity(
  speed_ms: number | null | undefined,
  discipline: DisciplineCode | null,
): string {
  switch (discipline) {
    case "carrera":
      return formatPace(speed_ms);
    case "natacion":
      return formatSwimPace(speed_ms);
    case "ciclismo":
      return formatSpeed(speed_ms);
    default:
      return formatSpeed(speed_ms);
  }
}

export function intensityLabel(discipline: DisciplineCode | null): string {
  switch (discipline) {
    case "carrera":
      return "Ritmo";
    case "natacion":
      return "Ritmo";
    case "ciclismo":
      return "Velocidad";
    default:
      return "Vel.";
  }
}

export function formatHR(bpm: number | null | undefined): string {
  if (!bpm) return "—";
  return `${Math.round(bpm)} bpm`;
}

export function formatPower(w: number | null | undefined): string {
  if (!w) return "—";
  return `${Math.round(w)} W`;
}

export function formatElevation(m: number | null | undefined): string {
  if (m == null) return "—";
  return `${Math.round(m)} m`;
}

export function formatCalories(c: number | null | undefined): string {
  if (!c) return "—";
  return `${Math.round(c)} kcal`;
}

/**
 * Formato de cadencia según deporte. Strava devuelve para Run la cadencia
 * de un solo pie (strides/min) — multiplicamos por 2 para mostrarla en ppm.
 */
export function formatCadence(
  value: number | null | undefined,
  kind: "ppm" | "rpm" | "strokes" | null,
): string {
  if (value == null || !kind) return "—";
  switch (kind) {
    case "ppm":
      return `${Math.round(value * 2)} ppm`;
    case "rpm":
      return `${Math.round(value)} rpm`;
    case "strokes":
      return `${Math.round(value)} br/min`;
  }
}

export function cadenceLabel(
  kind: "ppm" | "rpm" | "strokes" | null,
): string {
  switch (kind) {
    case "ppm":
      return "Cadencia";
    case "rpm":
      return "Cadencia";
    case "strokes":
      return "Brazadas";
    default:
      return "Cadencia";
  }
}

export function formatDateShort(iso: string): string {
  // "lun 1 jun"
  const d = new Date(iso);
  return d.toLocaleDateString("es-ES", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export function formatDateLong(iso: string): string {
  return new Date(iso).toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function formatTimeShort(iso: string): string {
  return new Date(iso).toLocaleTimeString("es-ES", {
    hour: "2-digit",
    minute: "2-digit",
  });
}
