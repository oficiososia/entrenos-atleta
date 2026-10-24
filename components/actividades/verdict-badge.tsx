// ESPEJO de entrenos-online/components/strava/verdict-badge.tsx — adaptado: mismo gráfico y mismos datos, con los tokens visuales de esta app (allí, los de shadcn). Un arreglo aquí debe llevarse allí (y al revés).
import { Check, CircleDot, Minus, TriangleAlert, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { VERDICT_STYLE, type Verdict, type VerdictKind } from "@/lib/actividades/match";

const VERDICT_ICON: Record<VerdictKind, LucideIcon> = {
  ok: Check,
  partial: Minus,
  off: X,
  mismatch: TriangleAlert,
  "no-data": CircleDot,
};

export function VerdictBadge({ verdict, compact }: { verdict: Verdict; compact?: boolean }) {
  const style = VERDICT_STYLE[verdict.kind];
  const Icon = VERDICT_ICON[verdict.kind];
  return (
    <span
      title={verdict.reasons.join(" ")}
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${style.bg} ${style.fg} ${style.ring}`}
    >
      <Icon className="size-3" aria-hidden />
      {compact ? null : verdict.label}
    </span>
  );
}
