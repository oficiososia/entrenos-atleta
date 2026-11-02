"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { buttonClassName } from "@/components/ui/button";

/**
 * Un enlace con forma de botón en las pantallas de entrada: «oro» es la acción
 * principal (entrar, ir a Hoy), «outline» la otra. Es de cliente porque
 * `buttonClassName` vive en un módulo `"use client"` y no se puede llamar en el
 * render de servidor: así el 404, `/sin-vincular`, `/cuenta-borrada`, el alta y
 * `/poner-contrasena` dejan de copiarse a mano las clases del botón.
 *
 * `documento`: un `<a>` y no `<Link>`, para pedir un documento nuevo (el error
 * global, donde una navegación de cliente volvería al mismo árbol roto).
 */
export function EnlaceDeEntrada({
  href,
  variante = "oro",
  documento = false,
  className,
  children,
}: {
  href: string;
  variante?: "oro" | "outline";
  documento?: boolean;
  className?: string;
  children: ReactNode;
}) {
  // Las dos en la píldora `grande`: la principal y la otra casan.
  const clases = buttonClassName({ variant: variante, size: "grande", className });
  if (documento) {
    return (
      <a href={href} className={clases}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={clases}>
      {children}
    </Link>
  );
}
