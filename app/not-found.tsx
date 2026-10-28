import Link from "next/link";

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
 * Copia el PRINCIPAL del handoff (`lg`: 48 de alto, relleno 20, 16/600,
 * radio 8, hover `-solid-hover`). El `min-w-11` va con `max-lg:` como en el
 * original: el mínimo de ancho es para el dedo, no para el ratón.
 */
const backLinkClasses =
  "inline-flex h-12 max-lg:min-w-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[color:var(--color-brand-solid)] px-5 text-base font-semibold text-[color:var(--color-brand-fg)] transition-colors duration-150 hover:bg-[color:var(--color-brand-solid-hover)]";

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
    //
    // Revisión de diseño del 28-oct: una frase y el botón. Fuera la brújula en
    // un círculo y la frase de relleno («el enlace está roto o…»).
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-5 px-6 py-16 text-center">
      <h1 className="text-[length:var(--fs-6)] font-bold tracking-[-0.015em]">No encontramos esa pantalla</h1>
      <Link href="/" className={backLinkClasses}>
        Ir a Hoy
      </Link>
    </div>
  );
}
