import { PmcChart } from "@/components/actividades/pmc-chart";
import type { PmcConPrevision } from "@/lib/actividades/metrics-sql";
import type { PeriodoDeLesion } from "@/lib/lesiones/para-el-atleta";

/**
 * La curva PMC de /actividades con su previsión, y lo que no se pudo leer DICHO:
 * nunca una previsión vacía en silencio (como la del entrenador en su
 * análisis, `entrenos-online/app/(app)/athletes/[id]/analysis/page.tsx`).
 *
 *   · `error` sin histórico: no se pudo leer la carga. No se dibuja la curva
 *     —diría «Sin datos de carga», y no es que no los haya—: «PMC no disponible».
 *   · `error` con histórico: lo real está, lo puesto no: la curva sin
 *     previsión y «Previsión no disponible».
 *   · `sin_ancla`: no hay carga real (el histórico viene vacío): el vacío de
 *     la curva ya es verdad.
 */
export function PmcYPrevision({ pmc, lesiones }: { pmc: PmcConPrevision; lesiones?: readonly PeriodoDeLesion[] }) {
  if (pmc.estado === "error" && pmc.historical.length === 0) {
    return (
      <p role="alert" className="text-sm text-[color:var(--color-danger-text)]">
        PMC no disponible
      </p>
    );
  }
  return (
    <>
      {pmc.estado === "error" ? (
        <p role="alert" className="mb-2 text-sm text-[color:var(--color-danger-text)]">
          Previsión no disponible
        </p>
      ) : null}
      <PmcChart points={pmc.historical} forecast={pmc.forecast} variant="full" lesiones={lesiones} />
    </>
  );
}
