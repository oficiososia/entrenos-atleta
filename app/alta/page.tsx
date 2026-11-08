import type { Metadata } from "next";

import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { irAlCodigo } from "./actions";

/**
 * `/alta` — para quien tiene el CÓDIGO y no el enlace: lo teclea y va a
 * `/alta/<código>`. Pública, sin sesión.
 */

export const metadata: Metadata = { title: "Alta", robots: { index: false, follow: false } };

export default async function AltaPage({
  searchParams,
}: {
  searchParams: Promise<{ codigo?: string; error?: string }>;
}) {
  const { codigo, error } = await searchParams;
  const noExiste = error === "no_existe";
  return (
    <MarcoDeEntrada>
      <TituloDeEntrada titulo="Alta" />
      <TarjetaDeEntrada>
        <form action={irAlCodigo} className="flex flex-col gap-5">
          <label className="flex flex-col gap-1.5">
            <span className="text-[length:var(--fs-4)] font-semibold">Código</span>
            <Input
              defaultValue={noExiste ? (codigo ?? "").slice(0, 40) : undefined}
              aria-invalid={noExiste || undefined}
              aria-describedby={noExiste ? "codigo-error" : undefined}
              name="codigo"
              required
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              inputMode="text"
              maxLength={40}
              className="font-mono tracking-widest"
            />
            {noExiste ? (
              <span id="codigo-error" role="alert" className="text-[length:var(--fs-4)] text-[color:var(--color-danger-text)]">
                Ese código no existe. Revísalo con cuidado o pídele otro a tu entrenador.
              </span>
            ) : null}
          </label>
          <Button type="submit" variant="oro" size="lg" formAware className="w-full">
            Seguir
          </Button>
        </form>
      </TarjetaDeEntrada>
    </MarcoDeEntrada>
  );
}
