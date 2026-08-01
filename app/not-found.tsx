import Link from "next/link";
import { Compass } from "lucide-react";

/**
 * 404 de toda la app: tanto las URLs que no casan con ninguna ruta como los
 * `notFound()` que suben hasta la raíz. Sin esto, una ruta caducada cae en el
 * 404 por defecto de Next: en inglés, en blanco y sin nada de la app.
 *
 * Las clases de botón viven en `components/ui/button.tsx`, pero ese módulo es
 * `"use client"` y esta pantalla es un Server Component: importar de allí una
 * función y llamarla aquí reventaría en servidor. Es un único enlace, así que
 * se escribe aquí con las MISMAS reglas: 44px de alto y de ancho mínimo, que
 * es el suelo táctil de Apple HIG / WCAG 2.5.5.
 */
const backLinkClasses =
  "inline-flex h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-md bg-[color:var(--color-brand)] px-6 text-base font-medium text-white transition-colors duration-150 hover:bg-[color:var(--color-brand-hover)]";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-svh w-full max-w-md flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <div className="flex size-14 items-center justify-center rounded-full bg-[color:var(--color-surface-2)] text-[color:var(--color-fg-muted)]">
        <Compass className="size-7" aria-hidden />
      </div>
      <h1 className="text-xl font-semibold">Esta pantalla no existe</h1>
      <p className="text-sm text-[color:var(--color-fg-muted)]">
        El enlace está roto o lo que buscabas ha cambiado de sitio. Desde tus
        entrenos llegas al resto de la app.
      </p>
      <Link href="/" className={backLinkClasses}>
        Ir a mis entrenos
      </Link>
    </div>
  );
}
