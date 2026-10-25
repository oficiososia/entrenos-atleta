import Link from "next/link";
import { Compass } from "lucide-react";

/**
 * 404 de toda la app: tanto las URLs que no casan con ninguna ruta como los
 * `notFound()` que suben hasta la raíz. Sin esto, una ruta caducada cae en el
 * 404 por defecto de Next: en inglés, en blanco y sin nada de la app.
 *
 * Las clases de botón viven en `components/ui/button.tsx`, pero ese módulo es
 * `"use client"` y esta pantalla es un Server Component: sus exportaciones
 * llegan aquí como referencias de cliente, así que llamar a `buttonClassName()`
 * durante el render de servidor reventaría. Es un único enlace, así que se
 * escribe aquí con las MISMAS reglas.
 *
 * REVISADO EN EL REDISEÑO POR ANCHOS, porque «le falta el `sm:h-9`» es lo
 * primero que parece al leerlo — y es falso. Esta copia reproduce el tamaño
 * `lg` (`h-11 px-6 text-base`), y `lg` es justo el ÚNICO de los cuatro que NO
 * lleva `sm:h-9`: los 44px se quedan a todos los anchos a propósito, porque es
 * la llamada principal de una pantalla que no tiene ninguna otra. Añadírselo
 * aquí sería separar la copia del original, no acercarla.
 *
 * Lo que sí se ha corregido es el `min-w-11`, que iba sin variante y por tanto
 * también en escritorio; el botón de verdad lo pone con `max-sm:`, porque ese
 * mínimo existe para que una etiqueta cortísima no acabe siendo una diana de
 * 30px en un dedo, y con ratón no hace falta.
 */
const backLinkClasses =
  "inline-flex h-11 max-lg:min-w-11 cursor-pointer items-center justify-center gap-2 rounded-md bg-[color:var(--color-brand-solid)] px-6 text-base font-medium text-[color:var(--color-brand-fg)] transition-colors duration-150 hover:bg-[color:var(--color-brand-hover)]";

export default function NotFound() {
  return (
    // `flex-1` y no `min-h-svh`. El `<body>` del layout raíz ya es
    // `min-h-full flex flex-col` sobre un `<html class="h-full">`, o sea que la
    // altura de la ventana YA está pedida una vez; volver a pedirla aquí con
    // `min-h-svh` es pedirla dos veces, y las dos medidas no son la misma —
    // `svh` es el viewport PEQUEÑO (con la barra de direcciones a la vista) y
    // el `%` se resuelve contra el grande—, así que en un móvil la suma da una
    // página con scroll para un 404 de cuatro líneas. Siendo hijo de un flex en
    // columna, `flex-1` dice exactamente lo que se quiere: ocupa el alto que
    // sobre, ni más ni menos, y el centrado vertical de esta caja sigue siendo
    // respecto a la ventana entera.
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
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
