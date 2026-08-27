"use client";

import { useEffect } from "react";
import { RotateCcw, TriangleAlert } from "lucide-react";

import { buttonClassName } from "@/components/ui/button";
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
      {/* EL `min-h-svh` SE QUEDA, y conviene dejarlo escrito porque parece el
          mismo defecto que se acaba de corregir en `app/not-found.tsx` y en
          `app/sin-vincular/page.tsx` y NO lo es. Allí el `min-h-svh` iba en un
          `<div>` DENTRO del `<body className="min-h-full flex flex-col">` del
          layout raíz, o sea que la altura de la ventana se pedía dos veces y
          las dos medidas se sumaban. Aquí no hay layout raíz —`global-error` lo
          sustituye, de ahí el `<html>` y el `<body>` propios— y este ES el
          body: sin `min-h-svh` no habría nada que llenara la ventana y el aviso
          quedaría pegado al borde de arriba. Es la única de las tres pantallas
          donde la regla es correcta. */}
      <body
        className="flex min-h-svh items-center justify-center bg-[color:var(--color-bg)] px-6 py-16 text-[color:var(--color-fg)]"
        // La fuente de la app la inyecta `next/font` desde el layout raíz, que
        // aquí no existe: sin esto `var(--font-geist-sans)` queda sin definir,
        // la regla de `body` se invalida entera y la pantalla saldría en serif.
        style={{ fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif" }}
      >
        {/* `global-error` no admite `metadata`; React 19 sube este title al head. */}
        <title>Algo ha fallado · Entrenos</title>

        <div className="flex w-full max-w-md flex-col items-center gap-4 text-center">
          <div className="flex size-14 items-center justify-center rounded-full bg-[color:var(--color-danger)]/10 text-[color:var(--color-danger)]">
            <TriangleAlert className="size-7" aria-hidden />
          </div>
          <h1 className="text-xl font-semibold">La app no ha podido arrancar</h1>
          <p className="text-sm text-[color:var(--color-fg-muted)]">
            Ha fallado algo por debajo de toda la app, no solo de esta pantalla.
            Reinténtalo; si sigue igual, ciérrala y vuelve a abrirla.
          </p>
          {error.digest && (
            <p className="text-xs text-[color:var(--color-fg-subtle)]">
              Referencia del fallo: {error.digest}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => unstable_retry()}
              className={buttonClassName({ variant: "brand", size: "lg" })}
            >
              <RotateCcw className="size-4" aria-hidden />
              Reintentar
            </button>
            {/* `<a>` y no `<Link>` a propósito: si el layout raíz ha petado,
                una navegación de cliente volvería al mismo árbol roto. Esto
                pide un documento nuevo, que es lo que de verdad recupera. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" className={buttonClassName({ variant: "outline", size: "lg" })}>
              Ir a mis entrenos
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
