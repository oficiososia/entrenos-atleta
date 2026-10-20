import type { Metadata } from "next";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { irAlCodigo } from "./actions";
import { MarcoDelAlta } from "./marco";

/**
 * `/alta` — para quien tiene el CÓDIGO y no el enlace: lo teclea y va a
 * `/alta/<código>`. Pública, sin sesión.
 */

export const metadata: Metadata = { title: "Alta", robots: { index: false, follow: false } };

export default function AltaPage() {
  return (
    <MarcoDelAlta>
      <form action={irAlCodigo} className="flex flex-col gap-4 pt-8">
        <h1 className="text-2xl font-semibold tracking-tight">Alta</h1>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Código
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
        <Button type="submit" variant="brand" size="lg" formAware>
          Seguir
        </Button>
      </form>
    </MarcoDelAlta>
  );
}
