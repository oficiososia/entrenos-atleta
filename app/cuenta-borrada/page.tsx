import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";

import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Cuenta borrada" };

/**
 * La pantalla final de «Borrar mi cuenta»: fuera de `(app)` porque ya no hay
 * sesión ni atleta. Mismo encuadre que `/sin-vincular`.
 */
export default function CuentaBorradaPage() {
  return (
    <div className="flex flex-1 items-center justify-center bg-[color:var(--color-bg)] px-6 py-12 text-[color:var(--color-fg)]">
      <div className="w-full max-w-md">
        <EmptyState
          icon={<CheckCircle2 className="size-6" aria-hidden />}
          title="Cuenta borrada"
          description="Tus datos ya no están en Nexo."
          action={
            <Link
              href="/login"
              className="inline-flex h-11 cursor-pointer items-center justify-center rounded-md border border-[color:var(--color-border)] bg-transparent px-4 text-sm font-medium text-[color:var(--color-fg)] pulsable hover:bg-[color:var(--color-surface-2)] lg:h-9"
            >
              Ir al inicio
            </Link>
          }
        />
      </div>
    </div>
  );
}
