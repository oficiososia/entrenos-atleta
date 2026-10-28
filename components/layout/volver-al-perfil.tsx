import Link from "next/link";
import { Icon } from "@/components/ui/icon";

/**
 * «‹ Mi perfil» — la vuelta de las pantallas que cuelgan del perfil en el
 * móvil (Objetivos, Ajustes, Disponibilidad, Integraciones).
 *
 * Desde el 25-oct el perfil es la quinta pestaña y estas pantallas se abren
 * desde su lista, como las subpantallas de los Ajustes de iOS. Sin esta línea
 * la única vuelta era volver a tocar la pestaña, que no se adivina. Es un
 * enlace fijo a `/perfil` y no un `history.back()`: también se llega a estas
 * rutas desde un aviso de «Hoy» o desde Ajustes, y «atrás» llevaría a sitios
 * distintos con la misma etiqueta.
 *
 * Solo por debajo de 1024px (`lg:hidden`): en escritorio el perfil y sus
 * pantallas están siempre a la vista en la barra lateral.
 *
 * Lo usan las propias páginas, encima de su `<h1>`. Los `-mt-3`/`-ml-2`
 * compensan el relleno del enlace para que la flecha caiga alineada con el
 * título y la diana siga siendo de 44px.
 */
export function VolverAlPerfil() {
  return (
    <Link
      href="/perfil"
      className="-mt-3 -ml-2 mb-1 inline-flex min-h-11 items-center gap-0.5 rounded-[var(--radius-md)] pr-3 pl-1 text-[length:var(--fs-4)] font-medium text-[color:var(--color-fg-muted)] transition-colors hover:text-[color:var(--color-fg)] lg:hidden"
    >
      <Icon name="atras" className="size-5" aria-hidden />
      Mi perfil
    </Link>
  );
}
