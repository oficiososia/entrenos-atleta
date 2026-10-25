"use client";

/**
 * «Mandar a mi reloj» — el atleta manda a su intervals.icu (y de ahí a su
 * reloj) los entrenos de un día o de una semana. Solo a mano: nunca se manda
 * solo (decisión del entrenador, 24-oct).
 *
 * Lo pinta el día (`app/(app)/calendario/dia/[date]/page.tsx`); «Hoy» usa sus
 * piezas (`useMandarAMiReloj`, `AvisoDeMandar`) en una hoja con el día y la
 * semana (`components/hoy/mandar-a-mi-reloj-hoy.tsx`). El envío, en la server action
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

/**
 * El envío y su aviso, sin el botón: lo comparten este botón y la hoja de
 * «Hoy» (`components/hoy/mandar-a-mi-reloj-hoy.tsx`), que ofrece el día y lo
 * que queda de semana desde UNA sola entrada. Misma action, mismos textos.
 */
export function useMandarAMiReloj() {
  const [pendiente, empezar] = useTransition();
  const [aviso, setAviso] = useState<AvisoMandar | null>(null);

  function mandar(desde: string, hasta: string) {
    setAviso(null);
    empezar(async () => {
      const r = await mandarAMiReloj(desde, hasta).catch(() => ({ resultado: "error" as const }));
      setAviso(avisoDe(r));
    });
  }

  return { pendiente, aviso, mandar };
}

/** Lo que ha pasado al mandar, en una línea (con su enlace al asistente si hace falta). */
export function AvisoDeMandar({ aviso, vivo = true, className }: { aviso: AvisoMandar | null; vivo?: boolean; className?: string }) {
  return (
    <p
      role={vivo ? "status" : undefined}
      aria-live={vivo ? "polite" : undefined}
      className={cn("text-sm", aviso && TONO[aviso.tono], className)}
    >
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
  );
}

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
  /** Nombre accesible, si el texto del botón no basta para distinguirlo. */
  ariaLabel?: string;
}) {
  const { pendiente, aviso, mandar } = useMandarAMiReloj();

  return (
    <div className={cn("flex flex-col items-start gap-1.5", className)}>
      <Button type="button" variant="outline" size="lg" loading={pendiente} onClick={() => mandar(desde, hasta)} disabled={pendiente} aria-label={ariaLabel}>
        {!pendiente && <Watch className="size-4" aria-hidden />}
        Mandar a mi reloj
      </Button>
      <AvisoDeMandar aviso={aviso} />
    </div>
  );
}
