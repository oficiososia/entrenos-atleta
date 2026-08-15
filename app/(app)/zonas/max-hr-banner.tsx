"use client";

import { useState, useTransition } from "react";
import { HeartPulse, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DISCIPLINE_META } from "@/lib/strava/discipline";
import type { EstimacionMaxHr } from "@/lib/athlete/max-hr";
import type { UmbralHrEstimado } from "@/lib/athlete/threshold-hr";
import { applyEstimatedMaxHr, type SaveResult } from "./actions";

interface Props {
  estimacion: EstimacionMaxHr;
  maxHrActual: number | null;
  /** `null` si el atleta ya tiene un umbral guardado — no se pisa. */
  umbral: UmbralHrEstimado | null;
}

/**
 * 0.908 → «90,8 %». Con COMA: un «90.8%» se lee a inglés en una app que habla
 * español, y encima aquí va pegado a una cifra de latidos.
 */
function porcentajeEs(fraccion: number): string {
  return `${(Math.round(fraccion * 1000) / 10).toString().replace(".", ",")} %`;
}

/** «2026-06-12T18:30:00» → «12 jun». */
function diaCorto(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("es-ES", { day: "numeric", month: "short" });
}

/**
 * Ofrece el pulso máximo salido del histórico del atleta.
 *
 * El tono no es «hemos calculado esto»: es **«esto ya lo has hecho»**. El
 * número no sale de una fórmula por edad sino de sesiones suyas, con fecha, y
 * puede ir a mirarlas. Por eso el respaldo se enseña siempre y no detrás de un
 * desplegable — es lo que separa esto de un dato inventado.
 *
 * Y el umbral se presenta explícitamente como ESTIMACIÓN con su margen. Es una
 * media de 165 corredores, no una medición suya.
 */
export function MaxHrBanner({ estimacion, maxHrActual, umbral }: Props) {
  const [descartado, setDescartado] = useState(false);
  const [resultado, setResultado] = useState<SaveResult | null>(null);
  const [pendiente, startTransition] = useTransition();

  if (descartado) return null;

  if (resultado?.ok === true) {
    return (
      <div className="mb-4 flex items-start gap-2 rounded-md border border-[color:var(--color-success)]/30 bg-[color:var(--color-success)]/10 px-3 py-2 text-sm text-[color:var(--color-success-text)]">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          Guardado: pulso máximo {estimacion.lpm} ppm
          {umbral ? ` y umbral ${umbral.lpm} ppm` : ""}.{" "}
          {resultado.tssUpdated > 0
            ? `Se ha recalculado la carga de ${resultado.tssUpdated} actividades.`
            : "Sin cambios en la carga."}
        </span>
      </div>
    );
  }

  const disciplina = DISCIPLINE_META[estimacion.disciplina].label.toLowerCase();

  return (
    <div className="mb-4 rounded-lg border border-[color:var(--color-brand)]/30 bg-[color:var(--color-brand-soft)] p-4">
      <div className="flex items-start gap-3">
        <HeartPulse
          className="mt-0.5 size-5 shrink-0 text-[color:var(--color-brand)]"
          aria-hidden
        />
        <div className="flex-1">
          <p className="text-sm font-medium text-[color:var(--color-fg)]">
            Tus entrenos dicen que tu pulso máximo es {estimacion.lpm} ppm
          </p>

          <p className="mt-0.5 text-xs text-[color:var(--color-fg-muted)]">
            {maxHrActual && maxHrActual > 0
              ? `Tienes guardado ${maxHrActual} ppm. `
              : ""}
            Sale de tus sesiones de {disciplina} del último año, no de una
            fórmula por edad.
          </p>

          {/* El respaldo, siempre a la vista: son SUS sesiones, con fecha. */}
          <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[color:var(--color-fg-subtle)]">
            {estimacion.respaldo.map((r, i) => (
              <li key={`${r.fecha}-${i}`}>
                <span className="font-medium text-[color:var(--color-fg-muted)]">
                  {r.lpm}
                </span>{" "}
                el {diaCorto(r.fecha)}
              </li>
            ))}
          </ul>

          {/* Se dice que se ha descartado el pico y por qué. Esconder la
              decisión sería presentar un número más limpio de lo que es. */}
          {estimacion.saltoDescartado >= 5 && (
            <p className="mt-1.5 text-xs text-[color:var(--color-fg-subtle)]">
              Hemos dejado fuera una lectura {estimacion.saltoDescartado} ppm más
              alta: una sola medición suelta suele ser la correa, no tu corazón.
            </p>
          )}

          {umbral && (
            <div className="mt-3 rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-3">
              <p className="text-sm font-medium text-[color:var(--color-fg)]">
                Y tu pulso de umbral rondaría {umbral.lpm} ppm
                <span className="font-normal text-[color:var(--color-fg-muted)]">
                  {" "}
                  (± {umbral.margenLpm})
                </span>
              </p>
              <p className="mt-0.5 text-xs text-[color:var(--color-fg-muted)]">
                Es una <strong>estimación</strong>, no una medida: el{" "}
                {porcentajeEs(umbral.porcentajeLt2)} de tu máximo, según un
                estudio de 165 corredores populares. Tu entrenador lo afinará
                viéndote entrenar.
                {umbral.sexoUsado === "desconocido" && (
                  <>
                    {" "}
                    Y afinaría más si nos dices tu sexo: en mujeres cae más alto.
                  </>
                )}
              </p>
            </div>
          )}

          {resultado?.ok === false && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-red-700 dark:text-red-400">
              <AlertCircle className="size-3.5" aria-hidden />
              {resultado.error}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="brand"
              size="sm"
              disabled={pendiente}
              onClick={() => {
                startTransition(async () => {
                  setResultado(
                    await applyEstimatedMaxHr(
                      estimacion.lpm,
                      umbral?.lpm ?? null,
                    ),
                  );
                });
              }}
            >
              {pendiente ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
              ) : null}
              {umbral ? "Guardar los dos" : `Guardar ${estimacion.lpm} ppm`}
            </Button>

            {/* Guardar solo el máximo tiene sentido: es un dato MEDIDO. El
                umbral es una media de población y el atleta puede no quererla. */}
            {umbral && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={pendiente}
                onClick={() => {
                  startTransition(async () => {
                    setResultado(
                      await applyEstimatedMaxHr(estimacion.lpm, null),
                    );
                  });
                }}
              >
                Solo el máximo
              </Button>
            )}

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setDescartado(true)}
              disabled={pendiente}
            >
              Ahora no
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
