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

export default function AltaPage() {
  return (
    <MarcoDeEntrada>
      <TituloDeEntrada titulo="Alta" />
      <TarjetaDeEntrada>
        <form action={irAlCodigo} className="flex flex-col gap-5">
          <label className="flex flex-col gap-1.5">
            <span className="text-[length:var(--fs-4)] font-semibold">Código</span>
            <Input
              name="codigo"
              required
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              inputMode="text"
              maxLength={40}
              className="font-mono tracking-widest"
            />
          </label>
          <Button type="submit" variant="oro" size="lg" formAware className="w-full">
            Seguir
          </Button>
        </form>
      </TarjetaDeEntrada>
    </MarcoDeEntrada>
  );
}
