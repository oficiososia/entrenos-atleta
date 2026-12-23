/**
 * Cómo escribe Analítica sus cifras (23-dic-2026). Lo que ya escribían los
 * picos («5 min», «21,1 km», «1:21:05») y lo nuevo (el ritmo por km, las fechas).
 */
import { formatNumber } from "@/lib/format";

/** «5 s», «20 min», «1 h», «1,5 h». */
export function fmtDuracion(s: number): string {
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.round(s / 60)} min`;
  return `${formatNumber(s / 3600, s % 3600 === 0 ? 0 : 1)} h`;
}

/** «400 m», «1 km», «21,1 km», «42,2 km». */
export function fmtDistancia(m: number): string {
  if (m === 21097) return "21,1 km";
  if (m === 42195) return "42,2 km";
  return m < 1000 ? `${m} m` : `${m / 1000} km`;
}

/** «3:42», «1:21:05». */
export function fmtTiempo(s: number): string {
  const t = Math.round(s);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const ss = String(t % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** El ritmo de `segundos` en `metros`, por km: «4:21». */
export function fmtRitmo(segundos: number, metros: number): string {
  return fmtTiempo(segundos / (metros / 1000));
}

/** «12,4 km» · «800 m»: la distancia hecha, con un decimal. */
export function fmtKm(metros: number): string {
  if (metros <= 0) return "";
  return metros < 1000 ? `${Math.round(metros)} m` : `${formatNumber(metros / 1000, 1)} km`;
}

const CORTA = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", timeZone: "UTC" });
const LARGA = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", timeZone: "UTC" });
const CON_ANO = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const fecha = (dia: string) => new Date(`${dia.slice(0, 10)}T00:00:00Z`);

/** `2026-11-27` → «27 nov». */
export const fechaCorta = (dia: string): string => CORTA.format(fecha(dia)).replace(".", "");
/** `2026-12-14` → «14 de diciembre». */
export const fechaLarga = (dia: string): string => LARGA.format(fecha(dia));
/** `2026-11-27` → «27 nov 2026». */
export const fechaConAno = (dia: string): string => CON_ANO.format(fecha(dia)).replace(".", "");
