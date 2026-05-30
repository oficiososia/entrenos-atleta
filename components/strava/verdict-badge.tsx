import { VERDICT_STYLE, type Verdict } from "@/lib/strava/match";

export function VerdictBadge({ verdict, compact }: { verdict: Verdict; compact?: boolean }) {
  const style = VERDICT_STYLE[verdict.kind];
  return (
    <span
      title={verdict.reasons.join(" ")}
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${style.bg} ${style.fg} ${style.ring}`}
    >
      <span aria-hidden>{style.icon}</span>
      {compact ? null : verdict.label}
    </span>
  );
}
