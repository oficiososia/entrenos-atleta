"use client";

import { useState } from "react";
import { SPORT_COLOR, SportIcon } from "@/components/icons/sport";
import { SelectorSegmentado } from "@/components/ui/selector-segmentado";
import { DISCIPLINE_META } from "@/lib/actividades/discipline";
import {
  PERIOD_LABELS,
  TOTALS_PERIODS,
  disciplineShowsElevation,
  formatTotalCount,
  formatTotalDistance,
  formatTotalDuration,
  formatTotalElevation,
  type TotalsPeriod,
} from "@/lib/actividades/totales";
import type { AthleteTotalsResult } from "@/lib/actividades/cached-queries";
import { cn } from "@/lib/utils";

/**
 * Los totales del atleta por deporte: UN periodo a la vista (4 semanas · Este
 * año · Siempre) y una tabla con una fila por deporte y columnas alineadas
 * —Tiempo · Distancia · Sesiones, y el desnivel desde 640 px—, con el total al
 * pie. Los vacíos, en una línea gris.
 *
 * 28-oct-2026: antes cada fila apilaba la distancia grande sobre «tiempo ·
 * sesiones» en pequeño, y las cifras de filas vecinas no caían unas bajo otras.
 *
 * 26-oct-2026: antes eran tres tarjetas dentro de una tarjeta con las tres
 * columnas de periodo a la vez; con el histórico corto las tres repetían los
 * mismos números, y en el móvil era una pared de cifras. Lo usa la página de
 * Analítica (`TotalsSection`).
 */

function fechaLarga(dia: string): string {
  return new Date(`${dia}T12:00:00Z`).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * Relleno de cada celda: 16 px a los lados de la tabla y, entre columnas, 8 en
 * el móvil y 12 desde 640.
 *
 * 31-oct (fase 6): con 12 la tabla medía 336 px en una caja de 326 a 360 de
 * ventana (con «Siempre» las cifras se alargan), y como la caja recortaba,
 * se perdía el borde de «Sesiones». Con 8 son 12 px menos. Y si con otras
 * cifras aun así no cabe, la caja SCROLLEA ella sola —nunca la página— con la
 * disciplina fija a la izquierda (`FIJA`), para no perder de qué fila es cada
 * cifra.
 */
const CELDA = "py-3 pl-2 first:pl-4 last:pr-4 sm:pl-3";

/** La primera columna, fija al scrollear la tabla de lado (con fondo, que tape). */
const FIJA = "sticky left-0 z-[1] bg-[color:var(--color-surface)]";

export function TotalsByDiscipline({ result }: { result: AthleteTotalsResult }) {
  const [periodo, setPeriodo] = useState<TotalsPeriod>("recent");

  if (result.state === "unavailable") {
    return (
      <p role="alert" className="text-sm text-[color:var(--color-fg-muted)]">
        No hemos podido leer tus totales. Prueba a recargar.
      </p>
    );
  }

  if (result.state === "empty") {
    return <p className="text-sm text-[color:var(--color-fg-muted)]">Sin actividades todavía.</p>;
  }

  const { totals } = result;
  const filas = totals.disciplines.map((d) => ({ d, t: d[periodo] }));
  const tiempo = filas.reduce((s, f) => s + (f.t.movingTimeS ?? 0), 0);
  const numero = filas.reduce((s, f) => s + f.t.count, 0);

  return (
    <div className="flex flex-col gap-3 lg:max-w-[calc((100%-16px)*2/3)]">
      <SelectorSegmentado
        etiqueta="Periodo"
        idPanel="totales"
        opciones={TOTALS_PERIODS.map((p) => ({ id: p, etiqueta: PERIOD_LABELS[p] }))}
        valor={periodo}
        onCambio={setPeriodo}
      />

      <div
        key={periodo}
        id={`totales-${periodo}`}
        role="tabpanel"
        aria-labelledby={`totales-tab-${periodo}`}
        className="aparecer overflow-x-auto overscroll-x-contain rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)]"
      >
        <table className="w-full border-collapse text-[length:var(--fs-4)]">
          <caption className="sr-only">Totales por disciplina</caption>
          <thead>
            <tr className="text-[length:var(--fs-3)] text-[color:var(--color-fg-subtle)]">
              <th scope="col" className={cn(CELDA, FIJA, "text-left font-normal")}>
                <span className="sr-only">Disciplina</span>
              </th>
              <th scope="col" className={cn(CELDA, "text-right font-normal")}>Tiempo</th>
              <th scope="col" className={cn(CELDA, "text-right font-normal")}>Distancia</th>
              <th scope="col" className={cn(CELDA, "text-right font-normal max-sm:pr-4")}>Sesiones</th>
              <th scope="col" className={cn(CELDA, "text-right font-normal max-sm:hidden")}>Desnivel</th>
            </tr>
          </thead>
          <tbody>
            {filas.map(({ d, t }) => (
              <tr key={d.discipline} className="border-t border-[color:var(--color-border-subtle)]">
                <th scope="row" className={cn(CELDA, FIJA, "text-left font-medium text-[color:var(--color-fg)]")}>
                  <span className="flex items-center gap-2">
                    <SportIcon
                      discipline={d.discipline}
                      className={cn("size-[18px] shrink-0", SPORT_COLOR[d.discipline])}
                      aria-hidden
                    />
                    {DISCIPLINE_META[d.discipline].label}
                  </span>
                </th>
                <td className={cn(CELDA, "text-right whitespace-nowrap text-[color:var(--color-fg)]")}>
                  {formatTotalDuration(t.movingTimeS)}
                </td>
                <td className={cn(CELDA, "text-right whitespace-nowrap font-semibold text-[color:var(--color-fg)]")}>
                  {formatTotalDistance(t.distanceM)}
                </td>
                <td className={cn(CELDA, "text-right text-[color:var(--color-fg)] max-sm:pr-4")}>
                  {formatTotalCount(t.count)}
                </td>
                <td className={cn(CELDA, "text-right whitespace-nowrap text-[color:var(--color-fg-muted)] max-sm:hidden")}>
                  {disciplineShowsElevation(d.discipline) && t.elevationGainM != null && t.elevationGainM > 0
                    ? formatTotalElevation(t.elevationGainM)
                    : ""}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-[color:var(--color-border)] font-semibold text-[color:var(--color-fg)]">
              <th scope="row" className={cn(CELDA, FIJA, "text-left font-semibold")}>Total</th>
              <td className={cn(CELDA, "text-right whitespace-nowrap")}>{formatTotalDuration(tiempo)}</td>
              <td className={CELDA} />
              <td className={cn(CELDA, "text-right max-sm:pr-4")}>{formatTotalCount(numero)}</td>
              <td className={cn(CELDA, "max-sm:hidden")} />
            </tr>
          </tfoot>
        </table>
      </div>

      {periodo === "all" && (
        <p className="px-1 text-xs text-[color:var(--color-fg-subtle)]">Desde el {fechaLarga(totals.desde)}.</p>
      )}
    </div>
  );
}
