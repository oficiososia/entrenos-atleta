"use client";

import { LIMITE_RITMO } from "@/lib/athlete/limites";
import { useActionState, useState, useTransition } from "react";
import { CheckCircle2, AlertCircle, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { inputClassName } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { CLASE_LISTA, CLASE_ROTULO } from "@/components/cuenta/lista-de-ajustes";
import { RANGOS } from "@/lib/athlete/rangos-fisiologicos";
import { retirarPropuestaDeUmbral, saveAthletePhysiology, type SaveResult } from "./actions";

function formatSecondsToMmSs(secs: number | null): string {
  if (secs == null || !Number.isFinite(secs)) return "";
  const m = Math.floor(secs / 60);
  const s = Math.round(secs - m * 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Lo que el formulario enseña al abrirse. FTP, ritmo y CSS son el umbral
 * VIGENTE —el que le prescribe su entrenador, el de sus zonas—; la FC es la
 * suya, de `athlete_physiology`.
 */
export interface PhysiologyInitial {
  ftp_watts: number | null;
  threshold_hr: number | null;
  max_hr: number | null;
  threshold_pace_s_per_km: number | null;
  css_swim_s_per_100m: number | null;
}

/** Una propuesta de umbral que el entrenador aún no ha resuelto. */
export interface PropuestaPendiente {
  disciplineId: number;
  paceSeconds: number | null;
  cyclingDecimal: number | null;
  proposedAt: string;
}

const NOMBRE_PROPUESTA: Record<string, string> = {
  natacion: "CSS",
  carrera: "ritmo umbral",
  ciclismo: "FTP",
};

/** "FTP 193 W (2,66 W/kg)" · "ritmo umbral 3:40 /km" · "CSS 1:10 /100m". */
function describirPendiente(
  p: PropuestaPendiente,
  bodyWeightKg: number | null,
): string | null {
  switch (p.disciplineId) {
    case 1:
      return p.paceSeconds != null ? `CSS ${formatSecondsToMmSs(p.paceSeconds)} /100m` : null;
    case 3:
      return p.paceSeconds != null ? `ritmo umbral ${formatSecondsToMmSs(p.paceSeconds)} /km` : null;
    case 2: {
      if (p.cyclingDecimal == null) return null;
      const wkg = p.cyclingDecimal.toLocaleString("es-ES", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
      return bodyWeightKg != null
        ? `FTP ${Math.round(p.cyclingDecimal * bodyWeightKg)} W (${wkg} W/kg)`
        : `FTP ${wkg} W/kg`;
    }
    default:
      return null;
  }
}

export function PhysiologyForm({
  initial,
  pendientes,
  bodyWeightKg,
}: {
  initial: PhysiologyInitial;
  /** `null` = no se han podido leer. */
  pendientes: PropuestaPendiente[] | null;
  bodyWeightKg: number | null;
}) {
  const [state, formAction] = useActionState<SaveResult | null, FormData>(
    saveAthletePhysiology,
    null,
  );
  const [retirando, retirar] = useTransition();
  const [errorRetirar, setErrorRetirar] = useState<string | null>(null);
  const filasPendientes = (pendientes ?? [])
    .map((p) => ({ id: p.disciplineId, texto: describirPendiente(p, bodyWeightKg) }))
    .filter((t): t is { id: number; texto: string } => t.texto != null);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {/* Dos grupos, como las listas de Ajustes: lo que fija el
          entrenador (y aquí solo se le PROPONE) y el pulso, que es del atleta.
          Cada fila: el nombre a la izquierda y un campo compacto con su unidad
          a la derecha. En vez de repetir «Lo fija tu entrenador» bajo tres
          campos, lo dice el rótulo del grupo una vez. (26-oct-2026: antes eran
          cinco cajas a todo el ancho con una frase debajo de cada una, más de
          una pantalla de móvil para cinco cifras.) */}
      <Grupo titulo="Los fija tu entrenador">
        <FilaDeUmbral
          name="ftp_watts"
          etiqueta="FTP"
          deporte="Ciclismo"
          tipo="numero"
          defaultValue={initial.ftp_watts != null ? String(initial.ftp_watts) : ""}
          placeholder="Añadir"
          unidad="W"
          rango={RANGOS.ftpWatts}
        />
        <FilaDeUmbral
          name="threshold_pace"
          etiqueta="Ritmo umbral"
          deporte="Carrera"
          tipo="ritmo"
          defaultValue={formatSecondsToMmSs(initial.threshold_pace_s_per_km)}
          unidad="/km"
        />
        <FilaDeUmbral
          name="css_swim"
          etiqueta="CSS"
          deporte="Natación"
          tipo="ritmo"
          defaultValue={formatSecondsToMmSs(initial.css_swim_s_per_100m)}
          unidad="/100 m"
        />
      </Grupo>

      <Grupo titulo="Tu pulso">
        <FilaDeUmbral
          name="threshold_hr"
          etiqueta="FC umbral"
          deporte="La que aguantas ~1 h"
          tipo="numero"
          defaultValue={initial.threshold_hr != null ? String(initial.threshold_hr) : ""}
          placeholder="Añadir"
          unidad="lpm"
          rango={RANGOS.fcUmbral}
        />
        <FilaDeUmbral
          name="max_hr"
          etiqueta="FC máxima"
          deporte="La más alta que has visto"
          tipo="numero"
          defaultValue={initial.max_hr != null ? String(initial.max_hr) : ""}
          placeholder="Añadir"
          unidad="lpm"
          rango={RANGOS.fcMaxima}
        />
      </Grupo>

      {pendientes === null && (
        <p className="text-xs text-[color:var(--color-warning-text)]">
          No hemos podido comprobar si tienes propuestas pendientes con tu
          entrenador.
        </p>
      )}
      {filasPendientes.length > 0 && (
        <div className="flex flex-col gap-1.5 text-sm text-[color:var(--color-fg-muted)] sm:max-w-[var(--layout-measure-desc)]">
          <p>Pendiente de que tu entrenador lo revise:</p>
          <ul className="flex flex-col gap-1">
            {filasPendientes.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-3">
                <span>{f.texto}</span>
                <button
                  type="button"
                  disabled={retirando}
                  onClick={() =>
                    retirar(async () => {
                      const r = await retirarPropuestaDeUmbral(f.id);
                      setErrorRetirar(r.ok ? null : r.error);
                    })
                  }
                  className="pulsable min-h-11 shrink-0 px-3 font-semibold text-[color:var(--color-fg)] underline underline-offset-4"
                >
                  Retirar
                </button>
              </li>
            ))}
          </ul>
          {errorRetirar && (
            <p role="alert" className="text-[color:var(--color-danger-text)]">
              {errorRetirar}
            </p>
          )}
        </div>
      )}

      {state?.ok === true && state.blocked === 0 && (
        <div className="flex items-center gap-2 rounded-md border border-[color:var(--color-success)]/30 bg-[color:var(--color-success)]/10 px-3 py-2 text-sm text-[color:var(--color-success-text)]">
          <CheckCircle2 className="size-4" aria-hidden />
          <span className="sm:max-w-[var(--layout-measure-desc)]">
            {resumenGuardado(state)}
          </span>
        </div>
      )}
      {state?.ok === true &&
        state.avisos.map((aviso) => (
          <div
            key={aviso}
            className="flex items-start gap-2 rounded-md border border-[color:var(--color-warning)]/30 bg-[color:var(--color-warning)]/10 px-3 py-2 text-sm text-[color:var(--color-warning-text)]"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span className="sm:max-w-[var(--layout-measure-desc)]">{aviso}</span>
          </div>
        ))}
      {/* Guardar los umbrales y recalcular el TSS son dos cosas distintas, y
          antes las dos salían en verde pasara lo que pasara. Si la escritura
          del TSS se queda a cero se dice, con su tono propio: lo primero sí
          funcionó, lo segundo no, y no es culpa de los datos del atleta. */}
      {state?.ok === true && state.blocked > 0 && (
        <div className="flex items-start gap-2 rounded-md border border-[color:var(--color-warning)]/30 bg-[color:var(--color-warning)]/10 px-3 py-2 text-sm text-[color:var(--color-warning-text)]">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {/* 60ch sobre el texto, no sobre la caja: el aviso son ~155
              caracteres y el `<Prose>` que la página pone alrededor mide 708px
              reales, donde a un `text-sm` le caben ~100 por línea. El `ch`
              solo cuenta caracteres bien si vive donde vive el texto — ver la
              nota larga de `page.tsx`. */}
          <span className="sm:max-w-[var(--layout-measure-desc)]">
            Frecuencia cardiaca guardada, pero el TSS no se pudo escribir en{" "}
            {state.blocked}{" "}
            {state.blocked === 1 ? "actividad" : "actividades"}. Es un problema
            de permisos de la aplicación, no de tus datos — avisa a tu
            entrenador.
          </span>
        </div>
      )}
      {state?.ok === false && (
        <div className="flex items-center gap-2 rounded-md border border-[color:var(--color-danger)]/30 bg-[color:var(--color-danger)]/10 px-3 py-2 text-sm text-[color:var(--color-danger-text)]">
          <AlertCircle className="size-4" aria-hidden />
          {/* El mensaje viene de la acción de servidor y puede tener el largo
              que quiera, así que se envuelve para poder acotarlo: un texto
              suelto dentro de un flex es un ítem anónimo y no admite clase.
              Envolverlo no mueve nada —un ítem anónimo ya se comporta como
              ítem de flex— y a cambio deja de poder pasarse de 90 caracteres
              cuando la acción devuelva un motivo largo. */}
          <span className="sm:max-w-[var(--layout-measure-desc)]">
            {state.error}
          </span>
        </div>
      )}

      {/* A todo el ancho en móvil (al alcance del pulgar); a la derecha desde
          640. En oro: es el gesto principal de la pantalla (Amanecer). */}
      <div className="flex pt-1 sm:justify-end">
        <Button type="submit" variant="oro" size="lg" formAware className="w-full sm:w-auto">
          <Save className="size-4" aria-hidden />
          Guardar
        </Button>
      </div>
    </form>
  );
}

/** Qué pasó en el guardado, en una frase. */
function resumenGuardado(state: Extract<SaveResult, { ok: true }>): string {
  const partes: string[] = [];
  if (state.propuestas.length > 0) {
    partes.push(
      `Enviado a tu entrenador: ${state.propuestas.map((c) => NOMBRE_PROPUESTA[c] ?? c).join(", ")}. Tus zonas cambiarán cuando lo adopte`,
    );
  }
  if (state.tssRecalculado) {
    partes.push(
      `Frecuencia cardiaca guardada y TSS recalculado: ${state.tssUpdated} actualizadas${
        state.unscored > 0 ? ` · ${state.unscored} sin base de cálculo` : ""
      }`,
    );
  }
  if (partes.length === 0) return "No había nada nuevo que guardar.";
  return `${partes.join(". ")}.`;
}

/** Un grupo de filas con su rótulo, en la tarjeta de vidrio de Ajustes (`components/cuenta/lista-de-ajustes.tsx`). */
function Grupo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className={CLASE_ROTULO}>{titulo}</legend>
      <div className={CLASE_LISTA}>{children}</div>
    </fieldset>
  );
}

/**
 * Una fila: nombre y deporte a la izquierda, el campo con su unidad a la
 * derecha. El `id` es la diana de los enlaces «Añadir mi FTP» de las tablas
 * vacías (`zones-table.tsx`), y `scroll-mt-24` deja el campo a la vista bajo la
 * cabecera al saltar a él.
 */
function FilaDeUmbral({
  name,
  etiqueta,
  deporte,
  tipo,
  defaultValue,
  placeholder,
  unidad,
  rango,
}: {
  rango?: { min: number; max: number };
  name: string;
  etiqueta: string;
  deporte: string;
  tipo: "numero" | "ritmo";
  defaultValue: string;
  placeholder?: string;
  unidad: string;
}) {
  return (
    <label className="flex min-h-14 items-center gap-3 px-4 py-2.5">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[length:var(--fs-4)] font-semibold text-[color:var(--color-fg)]">{etiqueta}</span>
        {/* Dos líneas: «La más alta que has visto» son ~150 px y a 360 de
            ventana quedan ~146 al lado del campo; cortada no se entiende. */}
        <span className="line-clamp-2 text-[length:var(--fs-2)] text-[color:var(--color-fg-muted)]">{deporte}</span>
      </span>
      {/* El campo del handoff (`inputClassName`), con la unidad dentro a la
          derecha. Vacío, enseña «Añadir» y esconde la unidad: «— lpm» en gris
          parecía un valor. */}
      <span className="relative w-[8.5rem] shrink-0">
        <input
          id={name}
          name={name}
          defaultValue={defaultValue}
          {...(tipo === "numero"
            ? { type: "number", inputMode: "numeric" as const, step: "1", min: String(rango?.min ?? 0), ...(rango ? { max: String(rango.max) } : {}), placeholder }
            : { type: "text", inputMode: "numeric" as const, pattern: "[0-9]{1,2}:[0-9]{2}", placeholder: "mm:ss", maxLength: LIMITE_RITMO })}
          style={{ "--hueco-unidad": `calc(${unidad.length * 0.75}ch + 22px)` } as React.CSSProperties}
          className={cn(
            inputClassName,
            "peer scroll-mt-24 pr-[var(--hueco-unidad)] text-right font-medium placeholder:font-normal",
            tipo === "numero" && "placeholder-shown:pr-3.5",
            "[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
          )}
        />
        <span
          className={cn(
            "pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[length:var(--fs-2)] text-[color:var(--color-fg-muted)]",
            tipo === "numero" && "peer-placeholder-shown:hidden",
          )}
        >
          {unidad}
        </span>
      </span>
    </label>
  );
}
