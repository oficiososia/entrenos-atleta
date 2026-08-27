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
          {/* 60ch. Este aviso son ~145 caracteres: sin tope se leía de un
              tirón de borde a borde del monitor. Ver la nota larga del cuerpo
              del banner, más abajo. */}
          <span className="sm:max-w-[var(--layout-measure-desc)]">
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
        {/* ── LA ÚNICA VARIANTE POR ANCHO DE ESTE BANNER ───────────────────
            El banner no tenía ninguna, y la página que lo monta acotaba a
            `max-w-2xl` (672px), así que el problema no se veía. Con `<Page>` el
            lienzo llega a 1136px a 1440 de ventana y a 975px a 1023, y la frase
            de abajo —«Actual: 248W (+7%). Calculado con tus mejores esfuerzos
            de 2–20 min de los últimos 90 días.»— pasa de envolver en tres
            renglones a soltarse en uno solo.

            El tope va sobre CADA TEXTO y no sobre esta columna, que es lo que
            parecería más limpio y sería falso: `--layout-measure-desc` está en
            `ch`, y el `ch` se resuelve contra el tamaño de letra del elemento
            que LLEVA el tope. Puesto aquí, con los 16px que hereda del cuerpo,
            saldrían ~624px que a un párrafo de 12px le caben ~106 caracteres —
            por encima del techo de 90. Puesto sobre el párrafo, los mismos
            60ch valen ~468px y siguen siendo ~60 caracteres. La medida en `ch`
            solo se corrige sola si vive donde vive el texto. Medido: el
            `<Prose>` que esta página pone alrededor mide 708px reales por
            exactamente el mismo motivo. */}
        <div className="flex-1">
          <p className="text-sm font-medium text-[color:var(--color-fg)]">
            Tu curva de potencia sugiere FTP = {modeledFtp}W
          </p>
          <p className="mt-0.5 text-xs text-[color:var(--color-fg-muted)] sm:max-w-[var(--layout-measure-desc)]">
            Actual: {currentFtp}W{" "}
            {/* DEFECTO CONOCIDO, DELIBERADAMENTE SIN TOCAR: esto es paleta
                cruda («emerald-700 dark:emerald-400» / «amber-700
                dark:amber-400») donde la casa usa tokens, el mismo defecto que
                la auditoría le encontró a `objetivos/event-form.tsx`. Lo
                correcto sería `--color-success-text` y `--color-warning-text`.
                Se probó y se revirtió: cambiarlo mueve 214 píxeles de la
                captura de 390px contra la línea base, y la invariante del
                rediseño es que POR DEBAJO DE 640px NO SE MUEVE NADA. Un
                arreglo de color es otro eje de trabajo, con su propia revisión
                de contraste sobre `--color-brand-soft`; colarlo aquí dejaría
                al siguiente que compare capturas persiguiendo un fantasma.
                Mismo caso en `max-hr-banner.tsx` con «red-700 dark:red-400». */}
            <span
              className={
                driftPct > 0
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-amber-700 dark:text-amber-400"
              }
            >
              ({driftPct > 0 ? "+" : ""}
              {driftPct}%)
            </span>
            . Calculado con tus mejores esfuerzos de 2–20 min de los últimos 90
            días.
          </p>

          {result?.ok === false && (
            /* El color se queda como estaba, por lo mismo que el porcentaje de
               arriba: la paleta es otro eje. Lo que sí entra es el tope de
               medida, que solo actúa de 640 para arriba. */
            <p className="mt-2 flex items-center gap-1.5 text-xs text-red-700 sm:max-w-[var(--layout-measure-desc)] dark:text-red-400">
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
