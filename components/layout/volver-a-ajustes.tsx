import Link from "next/link";
import { VOLVER } from "@/components/layout/transiciones";
import { Icon } from "@/components/ui/icon";

/**
 * «‹ Ajustes» — la vuelta de las pantallas que cuelgan de Ajustes en el móvil
 * (Objetivos, Dónde entrenar y las de `components/cuenta/cabecera-de-ajustes.tsx`).
 *
 * Se llamaba `VolverAlPerfil` y llevaba a `/perfil` hasta el 28-oct-2026, cuando
 * Perfil y Ajustes se unieron en una sola pantalla. Estas pantallas se abren
 * desde su lista, como las subpantallas de los Ajustes de iOS; sin esta línea
 * la única vuelta era volver a tocar la pestaña, que no se adivina. Es un
 * enlace fijo y no un `history.back()`: también se llega a estas rutas desde
 * un aviso de «Hoy», y «atrás» llevaría a sitios distintos con la misma
 * etiqueta.
 *
 * Solo por debajo de 1024px (`lg:hidden`): en escritorio Ajustes y sus
 * pantallas están siempre a la vista en la barra lateral.
 *
 * Va siempre sobre el cielo (Amanecer): la tinta es `--cielo-tx`, la única
 * que da AA sobre el oro del degradado (el gris de antes no llegaba).
 *
 * Lo usan las propias páginas, encima de su `<h1>`. Los `-mt-3`/`-ml-2`
 * compensan el relleno del enlace para que la flecha caiga alineada con el
 * título y la diana siga siendo de 44px.
 */
export function VolverAAjustes() {
  return (
    <Link
      href="/ajustes"
      transitionTypes={VOLVER}
      className="-mt-3 -ml-2 mb-1 inline-flex min-h-11 items-center gap-0.5 rounded-[var(--radio-pildora)] pr-3 pl-1 text-[length:var(--fs-4)] font-medium text-[color:var(--cielo-tx)] pulsable lg:hidden"
    >
      <Icon name="atras" className="size-5" aria-hidden />
      Ajustes
    </Link>
  );
}
