"use client";

import { useActionState } from "react";
import { CheckCircle2, AlertCircle, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { saveAthletePhysiology, type SaveResult } from "./actions";

function formatSecondsToMmSs(secs: number | null): string {
  if (secs == null || !Number.isFinite(secs)) return "";
  const m = Math.floor(secs / 60);
  const s = Math.round(secs - m * 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export interface PhysiologyInitial {
  ftp_watts: number | null;
  threshold_hr: number | null;
  max_hr: number | null;
  threshold_pace_s_per_km: number | null;
  css_swim_s_per_100m: number | null;
}

export function PhysiologyForm({ initial }: { initial: PhysiologyInitial }) {
  const [state, formAction] = useActionState<SaveResult | null, FormData>(
    saveAthletePhysiology,
    null,
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <NumberField
        name="ftp_watts"
        label="FTP (W) — ciclismo"
        defaultValue={initial.ftp_watts != null ? String(initial.ftp_watts) : ""}
        placeholder="ej. 245"
        suffix="W"
        hint="Functional Threshold Power: potencia que puedes sostener ~1 hora."
      />
      <NumberField
        name="threshold_hr"
        label="FC umbral (lpm)"
        defaultValue={
          initial.threshold_hr != null ? String(initial.threshold_hr) : ""
        }
        placeholder="ej. 168"
        suffix="lpm"
        hint="Frecuencia cardíaca de tu umbral (LT2 / FC máx sostenible ~1h)."
      />
      <NumberField
        name="max_hr"
        label="FC máxima (lpm)"
        defaultValue={initial.max_hr != null ? String(initial.max_hr) : ""}
        placeholder="ej. 188"
        suffix="lpm"
        hint="Pico de pulsaciones que has visto en un test máximo."
      />
      <PaceField
        name="threshold_pace"
        label="Ritmo umbral — carrera"
        defaultValue={formatSecondsToMmSs(initial.threshold_pace_s_per_km)}
        suffix="/ km"
        hint="Ritmo en mm:ss/km que puedes sostener ~1h."
      />
      <PaceField
        name="css_swim"
        label="CSS — natación"
        defaultValue={formatSecondsToMmSs(initial.css_swim_s_per_100m)}
        suffix="/ 100m"
        hint="Critical Swim Speed: ritmo mm:ss/100m sostenible."
      />

      {state?.ok === true && (
        <div className="flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="size-4" aria-hidden />
          Umbrales guardados. TSS recalculado: {state.tssUpdated} actualizadas
          {state.unscored > 0 ? ` · ${state.unscored} sin base de cálculo` : ""}.
        </div>
      )}
      {state?.ok === false && (
        <div className="flex items-center gap-2 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-400">
          <AlertCircle className="size-4" aria-hidden />
          {state.error}
        </div>
      )}

      <div className="flex justify-end pt-1">
        <Button type="submit" variant="brand" size="md" formAware>
          <Save className="size-4" aria-hidden />
          Guardar y recalcular TSS
        </Button>
      </div>
    </form>
  );
}

function NumberField({
  name,
  label,
  defaultValue,
  placeholder,
  suffix,
  hint,
}: {
  name: string;
  label: string;
  defaultValue: string;
  placeholder?: string;
  suffix?: string;
  hint?: string;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
        {label}
      </span>
      <span className="flex items-stretch overflow-hidden rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] focus-within:border-[color:var(--color-brand)]">
        <input
          type="number"
          inputMode="numeric"
          step="1"
          min="0"
          name={name}
          defaultValue={defaultValue}
          placeholder={placeholder}
          className="flex-1 bg-transparent px-3 py-2 text-base text-[color:var(--color-fg)] outline-none placeholder:text-[color:var(--color-fg-subtle)]"
        />
        {suffix && (
          <span className="flex items-center bg-[color:var(--color-surface-2)] px-3 text-sm text-[color:var(--color-fg-muted)]">
            {suffix}
          </span>
        )}
      </span>
      {hint && (
        <span className="text-xs text-[color:var(--color-fg-subtle)]">
          {hint}
        </span>
      )}
    </label>
  );
}

function PaceField({
  name,
  label,
  defaultValue,
  suffix,
  hint,
}: {
  name: string;
  label: string;
  defaultValue: string;
  suffix?: string;
  hint?: string;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
        {label}
      </span>
      <span className="flex items-stretch overflow-hidden rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] focus-within:border-[color:var(--color-brand)]">
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]{1,2}:[0-9]{2}"
          name={name}
          defaultValue={defaultValue}
          placeholder="mm:ss"
          className="flex-1 bg-transparent px-3 py-2 text-base tabular-nums text-[color:var(--color-fg)] outline-none placeholder:text-[color:var(--color-fg-subtle)]"
        />
        {suffix && (
          <span className="flex items-center bg-[color:var(--color-surface-2)] px-3 text-sm text-[color:var(--color-fg-muted)]">
            {suffix}
          </span>
        )}
      </span>
      {hint && (
        <span className="text-xs text-[color:var(--color-fg-subtle)]">
          {hint}
        </span>
      )}
    </label>
  );
}
