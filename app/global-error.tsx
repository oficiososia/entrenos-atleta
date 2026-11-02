"use client";

import { useEffect } from "react";
import { RotateCcw } from "lucide-react";

import { EnlaceDeEntrada } from "@/components/entrada/enlace-de-entrada";
import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import { Button } from "@/components/ui/button";
// `global-error` SUSTITUYE al layout raíz: aquí no llega nada de lo que
// importe `app/layout.tsx`, así que los tokens de color y Tailwind hay que
// traerlos explícitamente o esta pantalla sale sin estilar.
import "./globals.css";

export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  /** Next 16.2+: reintenta re-renderizando el árbol. Sustituye a `reset()`. */
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error("[global-error]", error);
  }, [error]);

  return (
    // Al reemplazar el layout raíz, esta pantalla declara su propio documento.
    <html lang="es">
      {/* Aquí no hay layout raíz —`global-error` lo sustituye, de ahí el
          `<html>` y el `<body>` propios— y este ES el body: el `min-h-svh` y la
          columna son los que en la app pone `app/layout.tsx`, y el marco de
          entrada ocupa lo que sobra (`flex: 1`). En `app/not-found.tsx` o
          `/sin-vincular` pedirlo otra vez sumaría dos medidas; aquí es la
          única. */}
      <body
        className="flex min-h-svh flex-col bg-[color:var(--color-bg)] text-[color:var(--color-fg)]"
        // La fuente de la app la inyecta `next/font` desde el layout raíz, que
        // aquí no existe: sin esto `var(--font-nexo)` queda sin definir,
        // la regla de `body` se invalida entera y la pantalla saldría en serif.
        style={{ fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif" }}
      >
        {/* `global-error` no admite `metadata`; React 19 sube este title al head. */}
        <title>Algo ha fallado · Nexo</title>

        <MarcoDeEntrada>
          <TituloDeEntrada titulo="La app no ha podido arrancar" />
          <TarjetaDeEntrada>
            <p className="text-[length:var(--fs-5)] text-[color:var(--color-fg-muted)]">
              Reinténtalo; si sigue igual, ciérrala y vuelve a abrirla.
            </p>
            {error.digest && (
              <p className="-mt-2 text-[length:var(--fs-2)] text-[color:var(--color-fg-subtle)]">
                Referencia del fallo: {error.digest}
              </p>
            )}
            <div className="flex flex-col gap-3">
              <Button variant="oro" size="lg" className="w-full" onClick={() => unstable_retry()}>
                <RotateCcw className="size-4" aria-hidden />
                Reintentar
              </Button>
              {/* Un documento nuevo y no una navegación de cliente: si el
                  layout raíz ha petado, `<Link>` volvería al mismo árbol roto. */}
              <EnlaceDeEntrada href="/" variante="outline" documento>
                Ir a mis entrenos
              </EnlaceDeEntrada>
            </div>
          </TarjetaDeEntrada>
        </MarcoDeEntrada>
      </body>
    </html>
  );
}
