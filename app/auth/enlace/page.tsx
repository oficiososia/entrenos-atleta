import type { Metadata } from "next";
import { Suspense } from "react";

import { EnlaceDeEntrada } from "@/components/entrada/enlace-de-entrada";
import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import { Button } from "@/components/ui/button";
import { leerEnlace } from "@/lib/supabase/enlace-de-correo";

import { entrarConElEnlaceAction } from "./actions";

/**
 * `/auth/enlace?token_hash=…&type=invite|recovery` — el ENLACE DE ACCESO que
 * el entrenador copia en su app y le manda al atleta (WhatsApp), sin correo
 * (Edge Function `acceso-atleta` de entrenos-online). Un botón y nada más:
 * el token se gasta AL PULSAR (`./actions.ts`), no al abrir, porque WhatsApp
 * y los escáneres abren el enlace para la vista previa y lo gastarían antes
 * que el atleta (por eso no va a `/auth/confirm`, que verifica al abrir).
 * Luego sigue a `/poner-contrasena`. Fuera de `(auth)` y de `(app)`, con el
 * marco de entrada (cielo, titular y el botón en oro sobre vidrio).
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
    <MarcoDeEntrada>
      <Suspense fallback={<div aria-busy="true" />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </MarcoDeEntrada>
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
      <>
        <TituloDeEntrada titulo="Este enlace no vale." />
        <TarjetaDeEntrada>
          <p className="text-[length:var(--fs-5)] text-[color:var(--color-fg-muted)]">Pídele otro a tu entrenador.</p>
          <EnlaceDeEntrada href="/login" variante="outline">
            Ya tengo contraseña
          </EnlaceDeEntrada>
        </TarjetaDeEntrada>
      </>
    );
  }

  return (
    <>
      <TituloDeEntrada titulo="Tu acceso a Nexo" />
      <TarjetaDeEntrada>
        <form action={entrarConElEnlaceAction}>
          <input type="hidden" name="token_hash" value={enlace.tokenHash} />
          <input type="hidden" name="type" value={enlace.tipo} />
          <Button type="submit" variant="oro" size="lg" formAware className="w-full">
            Poner mi contraseña
          </Button>
        </form>
      </TarjetaDeEntrada>
    </>
  );
}
