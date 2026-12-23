import Link from "next/link";
import { VOLVER } from "@/components/layout/transiciones";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

import s from "@/components/cuenta/ajustes.module.css";

/**
 * «‹ Ajustes» — la vuelta de las pantallas que cuelgan de Ajustes en el móvil.
 * Va en la barra de arriba de `components/cuenta/cabecera-de-ajustes.tsx`, como
 * el botón de atrás de iOS: en la tinta del acento, 17, con diana de 44.
 *
 * Se llamaba `VolverAlPerfil` y llevaba a `/perfil` hasta el 28-oct-2026, cuando
 * Perfil y Ajustes se unieron en una sola pantalla. Es un enlace fijo y no un
 * `history.back()`: también se llega a estas rutas desde un aviso de «Hoy», y
 * «atrás» llevaría a sitios distintos con la misma etiqueta.
 *
 * Solo por debajo de 1024px (`lg:hidden`): en escritorio Ajustes y sus
 * pantallas están siempre a la vista en la barra lateral.
 *
 * `href` y `children`, para la vuelta de una pantalla de segundo nivel
 * («‹ Mis rutas» desde el mapa).
 */
export function VolverAAjustes({
  href = "/ajustes",
  children = "Ajustes",
  className,
}: {
  href?: string;
  children?: string;
  className?: string;
} = {}) {
  return (
    <Link href={href} transitionTypes={VOLVER} className={cn(s.atras, "pulsable lg:hidden", className)}>
      <Icon name="atras" aria-hidden />
      {children}
    </Link>
  );
}
