import type { Metadata } from "next";

import { BorrarCuenta } from "@/components/cuenta/borrar-cuenta";
import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import { Cielo } from "@/components/layout/cielo";
import { Page, Prose } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import { requireAthlete } from "@/lib/auth";

export const metadata: Metadata = { title: "Borrar mi cuenta" };

/**
 * «Borrar mi cuenta» (RGPD art. 17) — se llega desde Ajustes. Doble paso: la
 * fila de Ajustes trae aquí, y aquí hay que escribir BORRAR. El borrado es el
 * completo (ficha, entrenos, chat, fotos y acceso) y no tiene vuelta atrás; por
 * eso, al lado, la descarga de sus datos. El botón va en el token de peligro,
 * nunca en el oro de Amanecer: no es el gesto que se celebra.
 */
export default async function BorrarCuentaPage() {
  await requireAthlete();

  return (
    <Pantalla>
      <Cielo alto="corto">
        <Page>
          <CabeceraDeAjustes
            volver
            titulo="Borrar mi cuenta"
            descripcion="Se borra todo: tu ficha, tus entrenos, el chat y tu acceso. No se puede deshacer."
            extra={
              /* Descarga de fichero, no navegación: `<a download>` y no `<Link>`. */
              <a
                href="/api/mis-datos"
                download
                className="-ml-1 mt-2 inline-flex min-h-11 items-center rounded-[var(--radio-control)] px-1 text-[length:var(--fs-4)] font-semibold underline underline-offset-4 pulsable"
              >
                Descargar mis datos antes
              </a>
            }
          />
          <Prose>
            <div className="vidrio p-4 sm:p-5">
              <BorrarCuenta />
            </div>
          </Prose>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
