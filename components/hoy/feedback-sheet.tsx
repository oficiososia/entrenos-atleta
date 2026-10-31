"use client";

import { useActionState, useEffect, useState } from "react";
import { IconoDeSensacion } from "@/components/hoy/icono-de-sensacion";
import { CircleAlert } from "lucide-react";

import { saveAssignmentFeedback, type AssignmentActionResult } from "@/app/(app)/actions";
import { CampoDolor } from "@/components/lesiones/campo-dolor";
import type { LesionParaElDolor } from "@/lib/lesiones/dolor-del-atleta";
import type { AthleteFeeling } from "@/lib/athlete/queries";
import { cn } from "@/lib/utils";

import styles from "./hoy.module.css";

/**
 * Hoja «Cómo fue el entreno» — el formulario del diseño, ya conectado.
 *
 * Tres cosas que no se negocian:
 *
 *  1. **Es una `<form>` NATIVA con un submit de verdad.** El prototipo tenía
 *     dos `<button type="button">` que no enviaban nada. Los campos se llaman
 *     `id`, `rpe`, `feeling` y `feedback`: exactamente el `FormData` que lee
 *     `saveAssignmentFeedback`.
 *  2. **El error SE PINTA.** La action devuelve `{ok:false, error}` desde
 *     aa9be89; tragárselo aquí sería volver al fallo mudo que costó ese commit.
 *  3. **No hay RPE por defecto.** Preseleccionar un 5 le inventaría al coach un
 *     dato del atleta indistinguible de uno real. Lo único que viene marcado es
 *     lo que el atleta YA guardó alguna vez.
 */

export interface FeedbackTarget {
  id: string;
  title: string;
  when: string;
  rpe: number | null;
  feeling: AthleteFeeling | null;
  feedback: string | null;
}

const FEELINGS = [
  ["very_bad", "Muy mal"],
  ["bad", "Mal"],
  ["normal", "Normal"],
  ["good", "Bien"],
  ["very_good", "Muy bien"],
] as const;

const RPE_HINT = [
  "Sin esfuerzo",
  "Muy muy suave",
  "Muy suave",
  "Suave",
  "Moderado",
  "Algo duro",
  "Duro",
  "Muy duro",
  "Muy muy duro",
  "Casi máximo",
  "Máximo esfuerzo",
];

/**
 * Se define FUERA del componente para que su identidad no cambie entre
 * renders. El `try/catch` cubre el caso que la action no puede cubrir: que la
 * llamada ni siquiera llegue (red caída, server action que revienta).
 */
async function submitFeedback(
  _prev: AssignmentActionResult | null,
  formData: FormData,
): Promise<AssignmentActionResult> {
  try {
    return await saveAssignmentFeedback(formData);
  } catch (e) {
    console.error("[FeedbackSheet]", e);
    return {
      ok: false,
      error: "No se ha podido guardar. Comprueba tu conexión e inténtalo otra vez.",
    };
  }
}

export function FeedbackSheet({
  target,
  dolor,
  lesionesDelDolor,
  onCancel,
  onSaved,
}: {
  target: FeedbackTarget;
  /** Con lesión abierta, el dolor ya apuntado (o `null`); `undefined` = no se pide. */
  dolor?: number | null;
  /** Con más de una lesión abierta, entre cuáles elige a cuál va el dolor. */
  lesionesDelDolor?: readonly LesionParaElDolor[];
  onCancel: () => void;
  /** Solo se llama si la escritura fue BIEN. */
  onSaved: () => void;
}) {
  const [rpe, setRpe] = useState<number | null>(target.rpe);
  const [feeling, setFeeling] = useState<AthleteFeeling | null>(target.feeling);
  const [state, formAction, pending] = useActionState(submitFeedback, null);

  useEffect(() => {
    if (state?.ok) onSaved();
  }, [state, onSaved]);

  return (
    <form action={formAction}>
      <div className={styles.sheetHead}>
        <span style={{ minWidth: 0 }}>
          <span className={styles.sheetTitle}>{target.title}</span>
          <span className={styles.sheetWhen}>{target.when}</span>
        </span>
      </div>

      <input type="hidden" name="id" value={target.id} />

      <span className={styles.fieldLabel} id="rpe-label">
        Esfuerzo percibido (RPE)
      </span>
      <div className={styles.rpeGrid} role="radiogroup" aria-labelledby="rpe-label">
        {Array.from({ length: 11 }, (_, i) => (
          <label key={i} className={styles.rpeCell}>
            <input
              type="radio"
              name="rpe"
              value={i}
              className={styles.rpeInput}
              aria-label={`${i} · ${RPE_HINT[i]}`}
              checked={rpe === i}
              onChange={() => setRpe(i)}
            />
            <span className={`pulsable ${styles.rpe}`} aria-hidden>
              {i}
            </span>
          </label>
        ))}
      </div>
      <span className={styles.rpeHint} aria-live="polite">
        {rpe == null ? "Toca un número del 0 al 10" : `${rpe} · ${RPE_HINT[rpe]}`}
      </span>

      <span className={styles.fieldLabel} id="feeling-label">
        Cómo te ha ido
      </span>
      <div className={styles.feelings} role="radiogroup" aria-labelledby="feeling-label">
        {FEELINGS.map(([code, label]) => (
          <label key={code} className={styles.feelingCell}>
            <input
              type="radio"
              name="feeling"
              value={code}
              className={cn(styles.rpeInput, styles.feelingInput)}
              checked={feeling === code}
              onChange={() => setFeeling(code)}
            />
            <span className={`pulsable ${styles.feeling}`}>
              <IconoDeSensacion sensacion={code} className={styles.feelingEmoji} strokeWidth={1.75} />
              <span className={styles.feelingLabel}>{label}</span>
            </span>
          </label>
        ))}
      </div>

      {dolor !== undefined && <CampoDolor id={target.id} guardado={dolor} lesiones={lesionesDelDolor} />}

      <label className={styles.fieldLabel} htmlFor="fb-note">
        Nota para tu entrenador
      </label>
      <textarea
        id="fb-note"
        name="feedback"
        rows={2}
        defaultValue={target.feedback ?? ""}
        className={styles.note}
        placeholder="Cuenta cómo fue: sensaciones, condiciones, si tuviste que cambiar algo…"
      />

      {state && !state.ok && (
        <p className={styles.formError} role="alert">
          <CircleAlert className="size-4 shrink-0" aria-hidden />
          {state.error}
        </p>
      )}

      <div className={styles.sheetActions}>
        <button type="button" className={`pulsable ${styles.sheetCancel}`} onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className={`pulsable ${styles.sheetSave}`} disabled={pending}>
          {pending ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </form>
  );
}
