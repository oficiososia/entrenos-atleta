"use client";

/**
 * «Mandar a mi reloj» — las PIEZAS del envío a intervals.icu (y de ahí al
 * reloj) de los entrenos de un día o de una semana: el hook `useMandarAMiReloj`
 * y la línea del resultado `AvisoDeMandar`. Solo a mano: nunca se manda solo
 * (decisión del entrenador, 24-oct).
 *
 * El botón ya no vive aquí: desde el 29-oct es `EnviarAlReloj`
 * (`enviar-al-reloj.tsx`), dentro de cada tarjeta de entreno. Estas piezas
 * las usan ese botón y la hoja de «Hoy» (`components/hoy/mandar-a-mi-reloj-hoy.tsx`).
 * El envío, en la server action `lib/intervals-icu/mandar-a-mi-reloj-actions.ts`;
 * los textos, en `lib/intervals-icu/mandar-a-mi-reloj.ts`. Sin reloj enlazado
 * el entreno sigue en la app, como siempre: esto solo añade el camino al reloj.
 */

import { useState, useTransition } from "react";
import Link from "next/link";

import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { avisoDe, type AvisoMandar } from "@/lib/intervals-icu/mandar-a-mi-reloj";
import { mandarAMiReloj } from "@/lib/intervals-icu/mandar-a-mi-reloj-actions";

const TONO: Record<AvisoMandar["tono"], string> = {
  ok: "text-[color:var(--color-success-text)]",
  info: "text-[color:var(--color-fg-muted)]",
  error: "text-[color:var(--color-danger-text)]",
};

/**
 * El envío y su aviso, sin el botón: lo comparten `EnviarAlReloj` y la hoja de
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

/**
 * Lo que ha pasado al mandar, en una línea (con su enlace al asistente si hace
 * falta). Con `marca`, lo que ha ido bien lleva delante el ✓ (`EnviarAlReloj`).
 */
export function AvisoDeMandar({
  aviso,
  vivo = true,
  marca = false,
  className,
}: {
  aviso: AvisoMandar | null;
  vivo?: boolean;
  marca?: boolean;
  className?: string;
}) {
  return (
    <p
      role={vivo ? "status" : undefined}
      aria-live={vivo ? "polite" : undefined}
      className={cn("text-sm", aviso && TONO[aviso.tono], className)}
    >
      {marca && aviso?.tono === "ok" && <Icon name="hecho" className="mr-1 inline size-4 align-[-3px]" aria-hidden />}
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
