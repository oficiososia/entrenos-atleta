import Link from "next/link";
import { LineChart, TrendingUp } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import chartStyles from "@/components/actividades/actividades.module.css";
import { MmpCurveChart } from "@/components/actividades/mmp-curve-chart";
import { PowerDurationCurve } from "@/components/actividades/power-duration-curve";
import type { CurvaDePotencia, LecturaCurvaDePotencia } from "@/lib/actividades/curva-de-potencia";
import { fitPowerDurationModel } from "@/lib/actividades/power-duration";

/**
 * La curva de potencia de /analitica y su modelo, con los tres «sin curva»
 * separados, como la del entrenador (`entrenos-online/components/actividades/
 * curva-de-potencia.tsx`). Antes los tres salían como «Aún no hay datos
 * suficientes»:
 *
 *   · la lectura falló → «No se pudieron leer tus salidas.»;
 *   · no hubo salidas de ciclismo en el periodo;
 *   · las hubo, pero ninguna con potencia.
 *
 * En los tres no hay modelo ni comparación: no hay nada que modelar ni que
 * comparar. Con curva, la gráfica, su pie y, debajo, el modelo.
 *
 * La gráfica y su pie, uno al lado del otro en cuanto la tarjeta pasa de
 * 660px. En un teléfono es exactamente lo de siempre —el dibujo y debajo el
 * párrafo, con los mismos 12px de separación que daba su `mt-3`, que por eso
 * ya no está—; en un lienzo de 1136px la curva se queda en sus 720-760 buenos
 * (su texto de ejes está calibrado para ese ancho) y el pie ocupa el tercio
 * que si no sobraría. Ver `.partidoNota` en actividades.module.css.
 *
 * Lo pinta `app/(app)/analitica/page.tsx`; la lectura es `getMmpForAthlete`.
 */

const H2 =
  "flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]";

function salidas(n: number): string {
  return `${n} ${n === 1 ? "salida" : "salidas"} de ciclismo`;
}

function sinCurva(c: CurvaDePotencia, dias: number): string {
  if (c.salidas === 0) return `Sin salidas de ciclismo en los últimos ${dias} días.`;
  return `${salidas(c.salidas)} en los últimos ${dias} días, ${c.salidas === 1 ? "sin" : "ninguna con"} potencia.`;
}

export function CurvaDePotenciaYModelo({
  lectura,
  dias,
  ftpVigente,
  compare,
  compareToggleHref,
}: {
  lectura: LecturaCurvaDePotencia;
  /** Los días del periodo (los textos los dicen). */
  dias: number;
  /** El FTP vigente (el de sus zonas), con el que se compara el modelo. */
  ftpVigente: number | null;
  compare: boolean;
  compareToggleHref: string;
}) {
  const curva = lectura.ok && lectura.actual.conPotencia > 0 ? lectura.actual : null;
  const anterior = lectura.ok && compare && lectura.anterior && lectura.anterior.conPotencia > 0
    ? lectura.anterior
    : null;

  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className={H2}>
          <TrendingUp className="size-4" aria-hidden />
          Curva de potencia
        </h2>
        {curva ? (
          <Link
            href={compareToggleHref}
            scroll={false}
            className="text-[11px] font-medium text-[color:var(--color-brand)] hover:underline"
          >
            {compare ? "Ocultar comparación" : "vs. periodo anterior"}
          </Link>
        ) : null}
      </div>

      <Card>
        <CardContent className="p-4 sm:p-5">
          {!lectura.ok ? (
            <p role="alert" className="text-sm text-[color:var(--color-danger-text)]">
              No se pudieron leer tus salidas.
            </p>
          ) : !curva ? (
            <p className="text-sm text-[color:var(--color-fg-muted)]">{sinCurva(lectura.actual, dias)}</p>
          ) : (
            <div className={chartStyles.consulta}>
              <div className={chartStyles.partidoNota}>
                <MmpCurveChart current={curva.puntos} previous={anterior?.puntos} />
                <p className="text-[11px] text-[color:var(--color-fg-subtle)]">
                  Últimos {dias} días: {salidas(curva.salidas)}, {curva.conPotencia} con potencia.
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {curva ? (
        <div className="mt-6">
          <h2 className={`mb-3 ${H2}`}>
            <LineChart className="size-4" aria-hidden />
            Modelo de potencia
          </h2>
          <Card>
            <CardContent className="p-4 sm:p-5">
              <PowerDurationCurve
                mmp={curva.puntos}
                model={fitPowerDurationModel(curva.puntos)}
                currentFtp={ftpVigente}
              />
              <p className="mt-3 text-[11px] text-[color:var(--color-fg-subtle)]">
                Modelo Monod-Scherrer P(t) = CP + W&apos;/t ajustado sobre
                esfuerzos de 2–20 min.
              </p>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </>
  );
}
