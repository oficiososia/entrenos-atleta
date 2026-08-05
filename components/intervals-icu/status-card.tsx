import type { ReactNode } from "react";
import { AlertCircle, CheckCircle2, ExternalLink, Send, Watch } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

/**
 * Tarjeta de estado "Entrenos en tu reloj" — explica cómo llegan los
 * entrenos que asigna el entrenador hasta el reloj del atleta (Garmin,
 * COROS, Wahoo, Suunto) vía intervals.icu.
 *
 * Puramente presentacional: la página (`app/(app)/ajustes/page.tsx`) resuelve
 * `configured` con `lib/intervals-icu/status.ts` y lo pasa por prop — mismo
 * reparto fetch-en-la-página que `app/(app)/strava/page.tsx`.
 */
export function IntervalsIcuStatusCard({ configured }: { configured: boolean }) {
  return (
    <Card>
      <CardHeader className="flex-row items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[color:var(--color-brand-soft)]">
          <Watch className="size-5 text-[color:var(--color-brand)]" aria-hidden />
        </span>
        <div className="flex flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>Entrenos en tu reloj</CardTitle>
            <Badge tone={configured ? "success" : "warning"}>
              {configured ? "Conectado" : "Pendiente"}
            </Badge>
          </div>
          <CardDescription>
            Así es como los entrenos que te asigna tu entrenador llegan a tu
            Garmin, COROS, Wahoo o Suunto.
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent>
        {configured ? <ConfiguredState /> : <PendingState />}
      </CardContent>
    </Card>
  );
}

function ConfiguredState() {
  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-center gap-2 rounded-md border border-[color:var(--color-success)]/30 bg-[color:var(--color-success)]/10 px-3 py-2 text-sm text-[color:var(--color-success-text)]">
        <CheckCircle2 className="size-4 shrink-0" aria-hidden />
        Tu entrenador ya puede publicarte la semana en intervals.icu.
      </p>
      <p className="flex items-start gap-2 rounded-md border border-[color:var(--color-warning)]/30 bg-[color:var(--color-warning)]/10 px-3 py-2 text-xs text-[color:var(--color-warning-text)]">
        <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span>
          Si algún entreno no te baja al reloj, revisa que en intervals.icu
          tengas activado <strong>«Upload planned workouts»</strong> y tu
          reloj enlazado ahí — es el paso que más se olvida.
        </span>
      </p>
    </div>
  );
}

function PendingState() {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-[color:var(--color-fg-muted)]">
        Sigue estos pasos para que tu entrenador pueda enviarte los entrenos
        directamente a tu reloj:
      </p>

      <ol className="flex flex-col gap-4">
        <StepItem n={1} title="Crea una cuenta gratuita en intervals.icu">
          <p>
            Entra en{" "}
            <a
              href="https://intervals.icu"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[color:var(--color-brand)] underline underline-offset-2 hover:no-underline"
            >
              intervals.icu
              <ExternalLink className="size-3.5" aria-hidden />
            </a>{" "}
            y crea una cuenta. Es gratis y tarda un minuto.
          </p>
        </StepItem>

        <StepItem n={2} title='Acepta a tu entrenador como "coach", no "follow"'>
          <p>
            Cuando te llegue su solicitud dentro de intervals.icu verás dos
            tipos de relación: <strong>«follow»</strong> solo le deja ver tus
            datos; <strong>«coach»</strong> le permite escribir los entrenos
            en tu calendario. Acepta como coach — si no, no podrá publicarte
            nada.
          </p>
        </StepItem>

        <StepItem n={3} title='Activa «Upload planned workouts» y enlaza tu reloj'>
          <p>
            En los ajustes de intervals.icu, activa esa opción y conecta ahí
            tu Garmin, COROS, Wahoo o Suunto.
          </p>
          <p className="flex items-start gap-1.5 rounded-md border border-[color:var(--color-warning)]/30 bg-[color:var(--color-warning)]/10 px-2.5 py-1.5 text-xs text-[color:var(--color-warning-text)]">
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>
              Es el paso que más se olvida: sin él, el entreno llega a tu
              calendario de intervals.icu pero no baja al reloj.
            </span>
          </p>
        </StepItem>
      </ol>

      <p className="flex items-start gap-2 rounded-md border border-[color:var(--color-info)]/30 bg-[color:var(--color-info)]/10 px-3 py-2 text-sm text-[color:var(--color-info-text)]">
        <Send className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          Por último, pásale a tu entrenador tu ID de intervals.icu — lo ves
          en tu perfil, dentro de los ajustes de intervals.icu. Sin ese dato
          no puede enlazar tu cuenta a la suya.
        </span>
      </p>
    </div>
  );
}

function StepItem({
  n,
  title,
  children,
}: {
  n: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <li className="flex gap-3">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[color:var(--color-brand-soft)] text-xs font-semibold text-[color:var(--color-brand)]">
        {n}
      </span>
      <div className="flex flex-1 flex-col gap-1.5 pt-0.5">
        <p className="text-sm font-medium text-[color:var(--color-fg)]">
          {title}
        </p>
        <div className="flex flex-col gap-1.5 text-sm text-[color:var(--color-fg-muted)]">
          {children}
        </div>
      </div>
    </li>
  );
}
