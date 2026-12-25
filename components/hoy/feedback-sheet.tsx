"use client";

import { useActionState, useEffect, useState } from "react";

import { LIMITE_NOTA } from "@/lib/athlete/limites";
import { IconoDeSensacion } from "@/components/hoy/icono-de-sensacion";
import { CircleAlert } from "lucide-react";
import { toast } from "sonner";

import { saveAssignmentFeedback, type AssignmentActionResult } from "@/app/(app)/actions";
import { CampoDolor } from "@/components/lesiones/campo-dolor";
import { Button } from "@/components/ui/button";
import { EscalaDeDiez } from "@/components/ui/escala-de-diez";
import { SheetDescripcion, SheetTitulo } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/input";
import type { LesionParaElDolor } from "@/lib/lesiones/dolor-del-atleta";
import type { AthleteFeeling } from "@/lib/athlete/queries";

import styles from "./feedback-sheet.module.css";

/**
 * Hoja «Cómo fue el entreno» — el formulario del diseño, ya conectado. Es el
 * ÚNICO formulario de feedback de la app: «Hoy» lo abre en una hoja
 * (`hoy-screen.tsx`) y el detalle del día lo pinta EN LÍNEA, dentro de su
 * tarjeta «¿Cómo te ha ido?» (la tarjeta del día de antes del 23-dic-2026, `enLinea`:
 * sin cabecera ni «Cancelar», y al guardar avisa con un toast). Sus estilos,
 * con la dirección «Amanecer» (el valor elegido en oro), en
 * `feedback-sheet.module.css`.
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
  enLinea = false,
  onCancel,
  onSaved,
}: {
  target: FeedbackTarget;
  /** En línea dentro de una tarjeta (el detalle del día), no en una hoja. */
  enLinea?: boolean;
  /** Con lesión abierta, el dolor ya apuntado (o `null`); `undefined` = no se pide. */
  dolor?: number | null;
  /** Con más de una lesión abierta, entre cuáles elige a cuál va el dolor. */
  lesionesDelDolor?: readonly LesionParaElDolor[];
  /** Solo en la hoja: cerrarla sin guardar. */
  onCancel?: () => void;
  /** Solo se llama si la escritura fue BIEN. Sin él (en línea), un toast. */
  onSaved?: () => void;
}) {
  const [rpe, setRpe] = useState<number | null>(target.rpe);
  const [feeling, setFeeling] = useState<AthleteFeeling | null>(target.feeling);
  const [state, formAction, pending] = useActionState(submitFeedback, null);
  // Lo que ya había y el atleta ha quitado (N-05): el servidor lo borra.
  const quitaRpe = target.rpe != null && rpe == null;
  const quitaFeeling = target.feeling != null && feeling == null;
  const [notaVacia, setNotaVacia] = useState((target.feedback ?? "") === "");
  const quitaNota = !!target.feedback && notaVacia;

  useEffect(() => {
    if (!state?.ok) return;
    if (onSaved) onSaved();
    else toast.success("Guardado", { description: "Tu entrenador lo verá en la sesión." });
  }, [state, onSaved]);

  // Los `id` de los rótulos, únicos por sesión: en el detalle del día puede
  // haber varias en la misma pantalla.
  const rpeId = `rpe-${target.id}`;
  const feelingId = `feeling-${target.id}`;
  const notaId = `fb-note-${target.id}`;

  return (
    <form action={formAction} className={enLinea ? styles.enLinea : undefined}>
      {!enLinea && (
        <>
          <SheetTitulo>{target.title}</SheetTitulo>
          <SheetDescripcion>{target.when}</SheetDescripcion>
        </>
      )}

      <input type="hidden" name="id" value={target.id} />
      {quitaRpe && <input type="hidden" name="quitar_rpe" value="1" />}
      {quitaFeeling && <input type="hidden" name="quitar_feeling" value="1" />}
      {quitaNota && <input type="hidden" name="quitar_nota" value="1" />}

      <span className={styles.fieldLabel} id={rpeId}>
        Esfuerzo percibido (RPE)
      </span>
      <EscalaDeDiez
        name="rpe"
        etiquetaId={rpeId}
        nombreDe={(i) => `${i} · ${RPE_HINT[i]}`}
        valor={rpe}
        onCambio={setRpe}
        className={styles.rpeGrid}
      />
      {/* El 0, el 5 y el 10 con su palabra: los once botones ya la dicen al
          lector (`nombreDe`), así que aquí es solo para la vista. */}
      <p className={styles.rpeAnclas} aria-hidden>
        {[0, 5, 10].map((i) => (
          <span key={i}>
            <b>{i}</b> {RPE_HINT[i]}
          </span>
        ))}
      </p>
      <span className={styles.rpeHint} aria-live="polite">
        {rpe == null ? "Toca un número del 0 al 10" : `${rpe} · ${RPE_HINT[rpe]}`}
      </span>
      {rpe != null && (
        <Button type="button" variant="tertiary" size="sm" className={styles.quitar} onClick={() => setRpe(null)}>
          Quitar RPE
        </Button>
      )}

      <span className={styles.fieldLabel} id={feelingId}>
        Sensaciones
      </span>
      <div className={styles.feelings} role="radiogroup" aria-labelledby={feelingId}>
        {FEELINGS.map(([code, label]) => (
          <label key={code} className={styles.feelingCell}>
            <input
              type="radio"
              name="feeling"
              value={code}
              className={styles.feelingInput}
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

      {feeling != null && (
        <Button type="button" variant="tertiary" size="sm" className={styles.quitar} onClick={() => setFeeling(null)}>
          Quitar sensación
        </Button>
      )}

      {dolor !== undefined && <CampoDolor id={target.id} guardado={dolor} lesiones={lesionesDelDolor} />}

      <label className={styles.fieldLabel} htmlFor={notaId}>
        Nota para tu entrenador
      </label>
      <Textarea
        id={notaId}
        name="feedback"
        rows={3}
        defaultValue={target.feedback ?? ""}
        maxLength={LIMITE_NOTA}
        onChange={(e) => setNotaVacia(e.currentTarget.value.trim() === "")}
        className={styles.note}
        placeholder="Sensaciones, condiciones, si cambiaste algo…"
      />

      {state && !state.ok && (
        <p className={styles.formError} role="alert">
          <CircleAlert className="size-4 shrink-0" aria-hidden />
          {state.error}
        </p>
      )}

      <div className={styles.sheetActions}>
        {!enLinea && (
          <Button type="button" variant="outline" size="grande" onClick={onCancel}>
            Cancelar
          </Button>
        )}
        <Button
          type="submit"
          variant={enLinea ? "outline" : "oro"}
          size="grande"
          loading={pending}
        >
          {pending ? "Guardando…" : "Guardar"}
          {/* En el día van varias en la misma pantalla: el lector oye de cuál (QA 9-nov, X-09). */}
          {enLinea && target.title && <span className="sr-only">: {target.title}</span>}
        </Button>
      </div>
    </form>
  );
}
