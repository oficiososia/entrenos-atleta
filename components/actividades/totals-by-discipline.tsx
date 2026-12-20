"use client";

import { useState } from "react";
import { SPORT_COLOR, SportIcon } from "@/components/icons/sport";
import { DesplazableHorizontal } from "@/components/ui/desplazable-horizontal";
import { SelectorSegmentado } from "@/components/ui/selector-segmentado";
import { CambioDeContenido } from "@/components/layout/transiciones";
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
 * Relleno de cada celda: entre columnas, 8 en el móvil y 12 desde 640; a los
 * lados, nada, porque la tabla ya va dentro de la tarjeta de vidrio de
 * Analítica, que pone el suyo.
 *
 * 31-oct (fase 6): con 12 entre columnas la tabla medía 336 px en una caja de
 * 326 (360 de ventana, con «Siempre» las cifras se alargan). 2-nov (Amanecer):
 * sin los 16 px de cada lado de la caja que tenía, cabe con holgura (medido:
 * 294 de 294 a 360 de ventana, en los tres periodos). Si con otras cifras aun
 * así no cupiera, la caja SCROLLEA ella sola, nunca la página. La columna de
 * la disciplina ya no va fija: sobre el vidrio no hay un fondo opaco con que
 * tapar lo que pase por debajo.
 */
// Bajo 360, 6 px entre columnas (y sin el icono de la fila): a 320 la tabla
// cabe entera (B-15) y la fila deslizable queda solo de red de seguridad.
const CELDA = "py-3 pl-1.5 first:pl-0 last:pr-0 min-[360px]:pl-2 sm:pl-3";

/** Una cabecera que se abrevia bajo 360 px de ventana. */
function Corta({ corta, larga }: { corta: string; larga: string }) {
  return (
    <>
      <span aria-hidden className="min-[360px]:hidden">
        {corta}
      </span>
      <span className="max-[359px]:sr-only">{larga}</span>
    </>
  );
}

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
    <div className="flex flex-col gap-3">
      <SelectorSegmentado
        etiqueta="Periodo"
        idPanel="totales"
        opciones={TOTALS_PERIODS.map((p) => ({ id: p, etiqueta: PERIOD_LABELS[p] }))}
        valor={periodo}
        onCambio={setPeriodo}
      />

      {/* Estilo iPhone (20-dic-2026): fundido cruzado al cambiar de segmento. */}
      <CambioDeContenido clave={periodo} nombre="totales-panel">
      <div
        id={`totales-${periodo}`}
        role="tabpanel"
        aria-labelledby={`totales-tab-${periodo}`}
      >
        {/* Si aun así no cabe (cifras de «Siempre», texto grande), se desliza
            con su flecha y su desvanecido: nunca una columna cortada sin
            aviso (B-15). A 320 cabe: el icono de la fila se va bajo 360. */}
        <DesplazableHorizontal etiqueta="Totales" anteriores="Ver columnas anteriores" siguientes="Ver más columnas">
        <table className="w-full border-collapse text-[length:var(--fs-4)]">
          <caption className="sr-only">Totales por disciplina</caption>
          <thead>
            <tr className="text-[length:var(--fs-3)] text-[color:var(--color-fg-subtle)]">
              <th scope="col" className={cn(CELDA, "text-left font-normal")}>
                <span className="sr-only">Disciplina</span>
              </th>
              <th scope="col" className={cn(CELDA, "text-right font-normal")}>Tiempo</th>
              {/* Bajo 360 la cabecera, abreviada (el lector oye la palabra
                  entera): «Distancia» y «Sesiones» eran más anchas que sus
                  cifras y empujaban la tabla fuera de la tarjeta (B-15). */}
              <th scope="col" className={cn(CELDA, "text-right font-normal")}>
                <Corta corta="Dist." larga="Distancia" />
              </th>
              <th scope="col" className={cn(CELDA, "text-right font-normal max-sm:pr-0")}>
                <Corta corta="Ses." larga="Sesiones" />
              </th>
              <th scope="col" className={cn(CELDA, "text-right font-normal max-sm:hidden")}>Desnivel</th>
            </tr>
          </thead>
          <tbody>
            {filas.map(({ d, t }) => (
              <tr key={d.discipline} className="border-t border-[color:var(--color-border-subtle)]">
                <th scope="row" className={cn(CELDA, "text-left font-medium text-[color:var(--color-fg)]")}>
                  <span className="flex items-center gap-2">
                    <SportIcon
                      discipline={d.discipline}
                      className={cn("size-5 shrink-0 max-[359px]:hidden", SPORT_COLOR[d.discipline])}
                      aria-hidden
                    />
                    {DISCIPLINE_META[d.discipline].label}
                  </span>
                </th>
                <td className={cn(CELDA, "text-right whitespace-nowrap text-[color:var(--color-fg)]")}>
                  {formatTotalDuration(t.movingTimeS)}
                </td>
                <td className={cn(CELDA, "text-right whitespace-nowrap text-[color:var(--color-fg)]")}>
                  {formatTotalDistance(t.distanceM)}
                </td>
                <td className={cn(CELDA, "text-right text-[color:var(--color-fg)] max-sm:pr-0")}>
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
              <th scope="row" className={cn(CELDA, "text-left font-semibold")}>Total</th>
              <td className={cn(CELDA, "text-right whitespace-nowrap")}>{formatTotalDuration(tiempo)}</td>
              {/* Nado + bici + carrera en km no suman nada: se dice «—», no un hueco (B-18). */}
              <td className={cn(CELDA, "text-right font-normal text-[color:var(--color-fg-subtle)]")}>
                <span aria-hidden>—</span>
                <span className="sr-only">Sin total de distancia</span>
              </td>
              <td className={cn(CELDA, "text-right max-sm:pr-0")}>{formatTotalCount(numero)}</td>
              <td className={cn(CELDA, "max-sm:hidden")} />
            </tr>
          </tfoot>
        </table>
        </DesplazableHorizontal>
      </div>
      </CambioDeContenido>

      {periodo === "all" && (
        <p className="px-1 text-xs text-[color:var(--color-fg-subtle)]">Desde el {fechaLarga(totals.desde)}.</p>
      )}
    </div>
  );
}
