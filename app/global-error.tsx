"use client";

import { useEffect } from "react";

import {
  BotoneraDeEntrar,
  EnlaceDeTexto,
  MarcaDeEntrar,
  PantallaDeEntrar,
  TituloDeEntrar,
  botonPrincipalDeEntrar,
  estilosDeEntrar,
} from "@/components/entrar/pantalla-de-entrar";
import { Button } from "@/components/ui/button";
import { cssDeMarca, marca } from "@/marcas";
// `global-error` SUSTITUYE al layout raíz: aquí no llega nada de lo que
// importe `app/layout.tsx`, así que los tokens de color y Tailwind hay que
// traerlos explícitamente o esta pantalla sale sin estilar.
import "./globals.css";

export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  /** Vuelve a pedir y a pintar el árbol. Desde Next 16.3 se llama `retry` (en la 16.2, `unstable_retry`). */
  retry: () => void;
}) {
  useEffect(() => {
    console.error("[global-error]", error);
  }, [error]);

  return (
    // Al reemplazar el layout raíz, esta pantalla declara su propio documento
    // (`<html>` y `<body>`). La marca y su kit, como en `app/layout.tsx`: sin
    // ellos saldría con los valores de serie y no con los de la app.
    <html lang="es" data-marca={marca.id}>
      <head>
        <style id="kit-de-marca">{cssDeMarca(marca)}</style>
      </head>
      <body
        className="flex min-h-svh flex-col bg-[color:var(--color-bg)] text-[color:var(--color-fg)]"
        // La fuente de la app la inyecta `next/font` desde el layout raíz, que
        // aquí no existe: sin esto `var(--font-nexo)` queda sin definir,
        // la regla de `body` se invalida entera y la pantalla saldría en serif.
        style={{ fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif" }}
      >
        {/* `global-error` no admite `metadata`; React 19 sube este title al head. */}
        <title>Algo ha fallado · Nexo</title>

        <PantallaDeEntrar>
          <MarcaDeEntrar />
          <TituloDeEntrar titulo="La app no ha podido arrancar">
            Reinténtalo; si sigue igual, ciérrala y vuelve a abrirla.
          </TituloDeEntrar>
          {error.digest && <p className={estilosDeEntrar.referencia}>Referencia del fallo: {error.digest}</p>}
          <BotoneraDeEntrar>
            <Button variant="oro" size="lg" className={botonPrincipalDeEntrar} onClick={() => retry()}>
              Reintentar
            </Button>
            {/* Un documento nuevo y no una navegación de cliente: si el
                layout raíz ha petado, `<Link>` volvería al mismo árbol roto. */}
            <EnlaceDeTexto href="/" documento>
              Ir a mis entrenos
            </EnlaceDeTexto>
          </BotoneraDeEntrar>
        </PantallaDeEntrar>
      </body>
    </html>
  );
}
