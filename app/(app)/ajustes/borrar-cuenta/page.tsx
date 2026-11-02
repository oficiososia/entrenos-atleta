import type { Metadata } from "next";

import { BorrarCuenta } from "@/components/cuenta/borrar-cuenta";
import { Page, Prose } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import { VolverAAjustes } from "@/components/layout/volver-a-ajustes";
import { requireAthlete } from "@/lib/auth";

export const metadata: Metadata = { title: "Borrar mi cuenta" };

/**
 * «Borrar mi cuenta» (RGPD art. 17) — se llega desde Ajustes. Doble paso: la
 * fila de Ajustes trae aquí, y aquí hay que escribir BORRAR. El borrado es el
 * completo (ficha, entrenos, chat, fotos y acceso) y no tiene vuelta atrás; por
 * eso, al lado, la descarga de sus datos.
 */
export default async function BorrarCuentaPage() {
  await requireAthlete();

  return (
    <Pantalla>
      <Page>
        <VolverAAjustes />
        <header className="mb-8">
          <h1 className="text-[length:var(--fs-8)] font-bold leading-tight tracking-[-0.025em] text-[color:var(--color-fg)]">
            Borrar mi cuenta
          </h1>
          <p className="mt-1.5 text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)] sm:max-w-[var(--layout-measure-desc)]">
            Se borra todo: tu ficha, tus entrenos, el chat y tu acceso. No se puede deshacer.
          </p>
          {/* Descarga de fichero, no navegación: `<a download>` y no `<Link>`. */}
          <a
            href="/api/mis-datos"
            download
            className="-ml-1 mt-3 inline-flex min-h-11 items-center rounded-[var(--radius-md)] px-1 text-[length:var(--fs-4)] font-medium text-[color:var(--color-fg)] underline underline-offset-4 pulsable hover:text-[color:var(--color-fg-muted)] lg:min-h-9"
          >
            Descargar mis datos antes
          </a>
        </header>
        <Prose>
          <BorrarCuenta />
        </Prose>
      </Page>
    </Pantalla>
  );
}
