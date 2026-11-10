"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { MouseEvent } from "react";

import { Icon } from "@/components/ui/icon";

/**
 * «‹ Volver» de las páginas legales (`/privacidad`, `/terminos`, `/aviso-legal`). Se llega a
 * ellas desde sitios distintos —el alta, el acceso, Ajustes, el otro texto
 * legal o un enlace de fuera—, así que vuelve a donde estaba si venía de esta
 * misma app y, si no (enlace directo, pestaña nueva), lleva a la entrada.
 * Es un enlace de verdad a `/`: sin JavaScript también funciona.
 */
export function VolverDeLegal() {
  const router = useRouter();

  function volver(e: MouseEvent<HTMLAnchorElement>) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    let mismaApp = false;
    try {
      mismaApp = document.referrer !== "" && new URL(document.referrer).origin === window.location.origin;
    } catch {
      mismaApp = false;
    }
    if (mismaApp && window.history.length > 1) {
      e.preventDefault();
      router.back();
    }
  }

  return (
    <Link
      href="/"
      onClick={volver}
      className="-mt-3 -ml-2 mb-1 inline-flex min-h-11 items-center gap-0.5 self-start rounded-[var(--radio-pildora)] pr-3 pl-1 text-[length:var(--fs-4)] font-medium text-[color:var(--cielo-tx)] pulsable"
    >
      <Icon name="atras" className="size-5" aria-hidden />
      Volver
    </Link>
  );
}
