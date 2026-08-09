"use client";

import { useState } from "react";
import { MessageSquare } from "lucide-react";

import type { AthleteAssignment } from "@/lib/athlete/queries";
import { Button } from "@/components/ui/button";
import { saveAssignmentFeedback } from "@/app/(app)/actions";

import { AssignmentActionForm } from "./assignment-action-form";
import styles from "./agenda.module.css";

const FEELING_EMOJI: Record<string, string> = {
  very_bad: "😖",
  bad: "😕",
  normal: "😐",
  good: "🙂",
  very_good: "😄",
};

const FEELING_LABEL: Record<string, string> = {
  very_bad: "Muy mal",
  bad: "Mal",
  normal: "Normal",
  good: "Bien",
  very_good: "Muy bien",
};

const FEELINGS = [
  "very_bad",
  "bad",
  "normal",
  "good",
  "very_good",
] as const;

/**
 * Disclosure controlado para el editor RPE/feeling/nota. Vive en el cliente
 * porque alterna entre un trigger y un formulario sin recargar la página.
 *
 * `variant` controla la apariencia del trigger:
 *   - "hero": botón con icono, usado en el Hero "EN FOCO".
 *   - "compact": enlace text-only, usado dentro de las CompactCards.
 */
export function FeedbackDisclosure({
  assignment,
  variant,
}: {
  assignment: AthleteAssignment;
  variant: "hero" | "compact";
}) {
  const [open, setOpen] = useState(false);
  const hasFeedback =
    assignment.athlete_rpe != null ||
    assignment.athlete_feeling != null ||
    !!assignment.athlete_feedback;

  if (!open) {
    if (variant === "hero") {
      return (
        <button
          type="button"
          className={styles.fbToggleHero}
          onClick={() => setOpen(true)}
        >
          <MessageSquare className="size-4" aria-hidden />
          {hasFeedback ? "Editar feedback" : "Añadir feedback"}
        </button>
      );
    }
    return (
      <button
        type="button"
        className={styles.fbDiscBtn}
        onClick={() => setOpen(true)}
      >
        {hasFeedback ? "Editar feedback" : "Añadir RPE / feeling / nota"}
      </button>
    );
  }

  return (
    // El editor se cierra SOLO si el guardado fue bien. Antes se cerraba
    // siempre: si la escritura fallaba, el atleta perdía de vista la nota que
    // acababa de escribir y encima nadie le decía que no se había guardado.
    <AssignmentActionForm
      action={saveAssignmentFeedback}
      className={styles.fbEdit}
      successMessage="Feedback guardado"
      onSuccess={() => setOpen(false)}
    >
      <input type="hidden" name="id" value={assignment.id} />
      <label className={styles.fbEditField}>
        <span>RPE (0-10)</span>
        <select
          name="rpe"
          defaultValue={
            assignment.athlete_rpe != null
              ? String(assignment.athlete_rpe)
              : ""
          }
          className={`${styles.select} tabular-nums`}
        >
          <option value="">—</option>
          {Array.from({ length: 11 }, (_, i) => (
            <option key={i} value={i}>
              {i}
            </option>
          ))}
        </select>
      </label>
      <div className={styles.fbEditField}>
        <span>Cómo te ha ido</span>
        <div className={styles.feelings}>
          {FEELINGS.map((f) => (
            <label key={f} className={styles.feeling} title={FEELING_LABEL[f]}>
              <input
                type="radio"
                name="feeling"
                value={f}
                defaultChecked={assignment.athlete_feeling === f}
              />
              <span aria-hidden>{FEELING_EMOJI[f]}</span>
            </label>
          ))}
        </div>
      </div>
      <textarea
        name="feedback"
        defaultValue={assignment.athlete_feedback ?? ""}
        rows={2}
        placeholder="Notas: cómo estuvo el entreno, sensaciones, condiciones…"
        className={styles.textarea}
      />
      <div className={styles.fbEditActions}>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setOpen(false)}
        >
          Cancelar
        </Button>
        <Button type="submit" variant="brand" size="sm" formAware>
          Guardar
        </Button>
      </div>
    </AssignmentActionForm>
  );
}
