import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Button } from "@/components/ui/button";
import { leerEnlace } from "@/lib/supabase/enlace-de-correo";

import { MarcoDelAlta } from "../../alta/marco";
import { entrarConElEnlaceAction } from "./actions";

/**
 * `/auth/enlace?token_hash=…&type=invite|recovery` — el ENLACE DE ACCESO que
 * el entrenador copia en su app y le manda al atleta (WhatsApp), sin correo
 * (Edge Function `acceso-atleta` de entrenos-online). Un botón y nada más:
 * el token se gasta AL PULSAR (`./actions.ts`), no al abrir, porque WhatsApp
 * y los escáneres abren el enlace para la vista previa y lo gastarían antes
 * que el atleta (por eso no va a `/auth/confirm`, que verifica al abrir).
 * Luego sigue a `/poner-contrasena`. Fuera de `(auth)` y de `(app)`.
 */

export const metadata: Metadata = {
  title: "Tu acceso",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type Busqueda = Promise<Record<string, string | string[] | undefined>>;

export default function EnlaceDeAccesoPage({
  searchParams,
}: {
  searchParams: Busqueda;
}) {
  return (
    <MarcoDelAlta>
      <Suspense fallback={<div className="pt-10" aria-busy="true" />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </MarcoDelAlta>
  );
}

async function Contenido({ searchParams }: { searchParams: Busqueda }) {
  const sp = await searchParams;
  const q = new URLSearchParams();
  for (const k of ["token_hash", "type"]) {
    const v = sp[k];
    if (typeof v === "string") q.set(k, v);
  }
  const enlace = leerEnlace(q);

  if (enlace.forma !== "token_hash") {
    return (
      <div className="flex flex-col gap-4 pt-8">
        <h1 className="text-2xl font-semibold tracking-tight">
          Este enlace no vale.
        </h1>
        <p className="text-[color:var(--color-fg-muted)]">
          Pídele otro a tu entrenador.
        </p>
        <Link
          href="/login"
          className="inline-flex h-11 items-center justify-center rounded-md border border-[color:var(--color-border)] px-6 text-base font-medium"
        >
          Ya tengo contraseña
        </Link>
      </div>
    );
  }

  return (
    <form action={entrarConElEnlaceAction} className="flex flex-col gap-5 pt-8">
      <h1 className="text-2xl font-semibold tracking-tight">
        Tu acceso a Entrenos
      </h1>
      <input type="hidden" name="token_hash" value={enlace.tokenHash} />
      <input type="hidden" name="type" value={enlace.tipo} />
      <Button
        type="submit"
        variant="brand"
        size="lg"
        formAware
        className="w-full"
      >
        Poner mi contraseña
      </Button>
    </form>
  );
}
