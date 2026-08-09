import Link from "next/link";
import {
  Activity,
  Check,
  ExternalLink,
  RotateCcw,
  SkipForward,
} from "lucide-react";

import type {
  AthleteAssignment,
  ComplianceKind,
  StravaActivityLite,
} from "@/lib/athlete/queries";
import { Button } from "@/components/ui/button";
import { SportIcon } from "@/components/icons/sport";
import { disciplineColor, type DisciplineCode } from "@/lib/design/tokens";
import { sportToDiscipline } from "@/lib/strava/discipline";
import { updateAssignmentStatus } from "@/app/(app)/actions";

import { AssignmentActionForm } from "./assignment-action-form";
import styles from "./agenda.module.css";

/* ────────────────────────────────────────────────────────  labels & tones */
export const COMPLIANCE_LABEL: Record<ComplianceKind, string> = {
  ok: "Cumplido",
  partial: "Parcial",
  off: "Fuera de rango",
  missed: "No realizado",
  pending: "Pendiente",
  unplanned: "Realizado",
};

export const COMPLIANCE_TONE: Record<
  ComplianceKind,
  "success" | "warning" | "danger" | "info" | "neutral"
> = {
  ok: "success",
  partial: "warning",
  off: "warning",
  missed: "danger",
  pending: "neutral",
  unplanned: "info",
};

const STATUS_LABEL: Record<AthleteAssignment["status"], string> = {
  planned: "Pendiente",
  completed: "Hecho",
  skipped: "Omitido",
};
const STATUS_TONE: Record<
  AthleteAssignment["status"],
  "neutral" | "success" | "warning"
> = {
  planned: "neutral",
  completed: "success",
  skipped: "warning",
};

export function statusBadge(
  status: AthleteAssignment["status"],
  compliance: AthleteAssignment["compliance"],
): { label: string; tone: "neutral" | "success" | "warning" | "danger" } {
  if (status === "planned" && compliance.kind === "missed") {
    return { label: "Atrasado", tone: "danger" };
  }
  return { label: STATUS_LABEL[status], tone: STATUS_TONE[status] };
}

/* ─────────────────────────────────────────────────  discipline glow color */
/**
 * Color de disciplina para el gradient de la cabecera del hero (custom prop
 * `--disc`, que `agenda.module.css` mete en un `color-mix`).
 *
 * Antes eran tres hex sueltos sin variante oscura, y la bici compartía el
 * naranja con la marca y con Z6. Ahora son referencias a
 * `--discipline-*`: el `color-mix` recibe la variable y el modo oscuro lo
 * resuelve el CSS.
 */
export const DISCIPLINE_GLOW: Record<DisciplineCode, string> = {
  natacion: disciplineColor("natacion"),
  ciclismo: disciplineColor("ciclismo"),
  carrera: disciplineColor("carrera"),
};

export const DISCIPLINE_LABEL: Record<string, string> = {
  natacion: "Natación",
  ciclismo: "Ciclismo",
  carrera: "Carrera",
};

/* ──────────────────────────────────────────────────────────  StravaLink */
export function StravaLink({ match }: { match: StravaActivityLite }) {
  const disc = sportToDiscipline(match.sport_type);
  return (
    <Link href={`/strava/actividad/${match.id}`} className={styles.strava}>
      <SportIcon discipline={disc} className="size-3.5" aria-hidden />
      <span style={{ fontWeight: 600 }}>Strava</span>
      {/* Separador decorativo. Iba en `--color-fg-subtle` y sobre el tinte de
          `--color-brand-soft` medía 4.48:1 en claro — por debajo de AA por dos
          centésimas. Sube un nivel de la jerarquía y se marca `aria-hidden`
          para que el lector de pantalla no lea un punto suelto. */}
      <span aria-hidden style={{ color: "var(--color-fg-muted)" }}>
        ·
      </span>
      <span className={styles.stravaName}>{match.name ?? "Actividad"}</span>
      <ExternalLink className="size-3" aria-hidden />
    </Link>
  );
}

/* ──────────────────────────────────────────────────────  FeedbackTags */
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

export function FeedbackTags({ a }: { a: AthleteAssignment }) {
  if (
    a.athlete_rpe == null &&
    !a.athlete_feeling &&
    !a.athlete_feedback
  ) {
    return null;
  }
  return (
    <div className={styles.fbTags}>
      <div className={styles.fbTagsRow}>
        {a.athlete_rpe != null && (
          <span className={`${styles.chip} tabular-nums`}>
            RPE {a.athlete_rpe}/10
          </span>
        )}
        {a.athlete_feeling && (
          <span className={styles.chip}>
            <span aria-hidden>{FEELING_EMOJI[a.athlete_feeling]}</span>
            {FEELING_LABEL[a.athlete_feeling]}
          </span>
        )}
      </div>
      {a.athlete_feedback && (
        <p className={styles.fbTagsNote}>{a.athlete_feedback}</p>
      )}
    </div>
  );
}

/* ──────────────────────────────────────────────────────  StatusActions */
/**
 * Formulario único con 3 submit buttons. Variant "compact" muestra labels
 * pequeños; "hero" muestra los botones grandes del CTA principal.
 *
 * Sin `successMessage`: al acertar, el propio badge de estado cambia en la
 * tarjeta tras revalidar. Esa es la confirmación; un toast encima sobraría.
 * El fallo sí avisa — lo pinta `AssignmentActionForm`.
 */
export function StatusActions({
  a,
  variant = "compact",
}: {
  a: AthleteAssignment;
  variant?: "compact" | "hero";
}) {
  const size = variant === "hero" ? "lg" : "sm";
  return (
    <AssignmentActionForm
      action={updateAssignmentStatus}
      className={styles.statusActions}
    >
      <input type="hidden" name="id" value={a.id} />
      {a.status !== "completed" && (
        <Button
          type="submit"
          name="status"
          value="completed"
          variant={variant === "hero" ? "brand" : "success"}
          size={size}
          formAware
        >
          <Check className="size-4" aria-hidden />
          {variant === "hero" ? "Marcar como hecho" : "Marcar hecho"}
        </Button>
      )}
      {a.status !== "skipped" && (
        <Button
          type="submit"
          name="status"
          value="skipped"
          variant="outline"
          size={size}
          formAware
        >
          <SkipForward className="size-4" aria-hidden />
          Saltar
        </Button>
      )}
      {a.status !== "planned" && (
        <Button
          type="submit"
          name="status"
          value="planned"
          variant="ghost"
          size={size}
          formAware
        >
          <RotateCcw className="size-4" aria-hidden />
          Reabrir
        </Button>
      )}
    </AssignmentActionForm>
  );
}

/* ──────────────────────────────────────────────────────  SportTile (chip) */
export function SportTile({
  discipline,
  size = 34,
  radius = 10,
}: {
  discipline: AthleteAssignment["discipline_code"];
  size?: number;
  radius?: number;
}) {
  // `disciplineColor` ya resuelve el caso sin disciplina (neutro del sistema),
  // así que no hace falta un gris suelto de reserva.
  const color = disciplineColor(discipline);
  return (
    <span
      className={styles.cardSport}
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        background: `color-mix(in srgb, ${color} 14%, transparent)`,
        color,
      }}
    >
      {discipline ? (
        <SportIcon discipline={discipline} style={{ width: size * 0.52, height: size * 0.52 }} />
      ) : (
        <Activity style={{ width: size * 0.52, height: size * 0.52 }} />
      )}
    </span>
  );
}
