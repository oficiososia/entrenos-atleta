"use client";

/**
 * «Mandar a mi reloj» — el atleta manda a su intervals.icu (y de ahí a su
 * reloj) los entrenos de un día o de una semana. Solo a mano: nunca se manda
 * solo (decisión del entrenador, 24-oct).
 *
 * Lo pintan el día (`app/(app)/calendario/dia/[date]/page.tsx`) y la semana de
 * «Hoy» (`components/hoy/hoy-screen.tsx`). El envío, en la server action
 * `lib/intervals-icu/mandar-a-mi-reloj-actions.ts`; los textos, en
 * `lib/intervals-icu/mandar-a-mi-reloj.ts`. Sin reloj enlazado el entreno
 * sigue en la app, como siempre: esto solo añade el camino al reloj.
 */

import { useState, useTransition } from "react";
import Link from "next/link";
import { Watch } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { avisoDe, type AvisoMandar } from "@/lib/intervals-icu/mandar-a-mi-reloj";
import { mandarAMiReloj } from "@/lib/intervals-icu/mandar-a-mi-reloj-actions";

const TONO: Record<AvisoMandar["tono"], string> = {
  ok: "text-[color:var(--color-success-text)]",
  info: "text-[color:var(--color-fg-muted)]",
  error: "text-[color:var(--color-danger-text)]",
};

export function BotonMandarAMiReloj({
  desde,
  hasta,
  className,
  ariaLabel,
}: {
  /** `YYYY-MM-DD`; un día es `desde === hasta`. */
  desde: string;
  hasta: string;
  className?: string;
  /** Nombre accesible cuando hay dos en la misma pantalla (el día y la semana de «Hoy»). */
  ariaLabel?: string;
}) {
  const [pendiente, empezar] = useTransition();
  const [aviso, setAviso] = useState<AvisoMandar | null>(null);

  function mandar() {
    setAviso(null);
    empezar(async () => {
      const r = await mandarAMiReloj(desde, hasta).catch(() => ({ resultado: "error" as const }));
      setAviso(avisoDe(r));
    });
  }

  return (
    <div className={cn("flex flex-col items-start gap-1.5", className)}>
      <Button type="button" variant="outline" size="lg" loading={pendiente} onClick={mandar} disabled={pendiente} aria-label={ariaLabel}>
        {!pendiente && <Watch className="size-4" aria-hidden />}
        Mandar a mi reloj
      </Button>
      <p role="status" aria-live="polite" className={cn("text-sm", aviso && TONO[aviso.tono])}>
        {aviso?.texto}
        {aviso?.enlace && (
          <>
            {" "}
            <Link href={aviso.enlace.href} className="font-medium underline underline-offset-2">
              {aviso.enlace.texto}
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
