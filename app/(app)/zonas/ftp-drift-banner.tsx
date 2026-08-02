"use client";

import { useState, useTransition } from "react";
import { Sparkles, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { applyModeledFtp, type SaveResult } from "./actions";

interface Props {
  modeledFtp: number;
  currentFtp: number;
  driftPct: number;
}

/**
 * Banner sugerencia mFTP — solo aparece cuando |drift| > 3%.
 *
 * Botón "Aplicar" llama a `applyModeledFtp` (server action), que actualiza
 * `athlete_physiology.ftp_watts` y recalcula TSS.
 * Botón "Mantener" oculta el banner durante la sesión actual.
 */
export function FtpDriftBanner({ modeledFtp, currentFtp, driftPct }: Props) {
  const [dismissed, setDismissed] = useState(false);
  const [result, setResult] = useState<SaveResult | null>(null);
  const [pending, startTransition] = useTransition();

  if (dismissed || result?.ok === true) {
    // El FTP se guarda por un camino y el TSS se escribe por otro. Si el
    // segundo no toca ninguna fila, decirlo — ver el mismo reparto en
    // `physiology-form.tsx`.
    if (result?.ok === true && result.blocked > 0) {
      return (
        <div className="mb-4 flex items-start gap-2 rounded-md border border-[color:var(--color-warning)]/30 bg-[color:var(--color-warning)]/10 px-3 py-2 text-sm text-[color:var(--color-warning-text)]">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            FTP actualizado a {modeledFtp}W, pero el TSS no se pudo escribir en{" "}
            {result.blocked}{" "}
            {result.blocked === 1 ? "actividad" : "actividades"}. Es un problema
            de permisos de la aplicación — avisa a tu entrenador.
          </span>
        </div>
      );
    }
    if (result?.ok === true) {
      return (
        <div className="mb-4 flex items-center gap-2 rounded-md border border-[color:var(--color-success)]/30 bg-[color:var(--color-success)]/10 px-3 py-2 text-sm text-[color:var(--color-success-text)]">
          <CheckCircle2 className="size-4" aria-hidden />
          FTP actualizado a {modeledFtp}W. TSS recalculado:{" "}
          {result.tssUpdated} actualizadas.
        </div>
      );
    }
    return null;
  }

  return (
    <div className="mb-4 rounded-lg border border-[color:var(--color-brand)]/30 bg-[color:var(--color-brand-soft)] p-4">
      <div className="flex items-start gap-3">
        <Sparkles
          className="mt-0.5 size-5 shrink-0 text-[color:var(--color-brand)]"
          aria-hidden
        />
        <div className="flex-1">
          <p className="text-sm font-medium text-[color:var(--color-fg)]">
            Tu curva de potencia sugiere FTP = {modeledFtp}W
          </p>
          <p className="mt-0.5 text-xs text-[color:var(--color-fg-muted)]">
            Actual: {currentFtp}W{" "}
            <span
              className={
                driftPct > 0 ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400"
              }
            >
              ({driftPct > 0 ? "+" : ""}
              {driftPct}%)
            </span>
            . Calculado con tus mejores esfuerzos de 2–20 min de los últimos 90
            días.
          </p>

          {result?.ok === false && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-red-700 dark:text-red-400">
              <AlertCircle className="size-3.5" aria-hidden />
              {result.error}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="brand"
              size="sm"
              disabled={pending}
              onClick={() => {
                startTransition(async () => {
                  const r = await applyModeledFtp(modeledFtp);
                  setResult(r);
                });
              }}
            >
              {pending ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
              ) : null}
              Aplicar {modeledFtp}W
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setDismissed(true)}
              disabled={pending}
            >
              Mantener {currentFtp}W
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
