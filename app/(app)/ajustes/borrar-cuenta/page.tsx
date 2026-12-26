import type { Metadata } from "next";
import { Download } from "lucide-react";

import { BorrarCuenta } from "@/components/cuenta/borrar-cuenta";
import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import { CLASE_FILA, ContenidoDeFila, GrupoDeAjustes, GruposDeAjustes, piezasDeFila as f } from "@/components/cuenta/lista-de-ajustes";
import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import { requireAthlete } from "@/lib/auth";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Borrar mi cuenta" };

/**
 * «Borrar mi cuenta» (RGPD art. 17) — se llega desde Ajustes. Doble paso: la
 * fila de Ajustes trae aquí, y aquí hay que escribir BORRAR. El borrado es el
 * completo (ficha, entrenos, chat, fotos y acceso) y no tiene vuelta atrás; por
 * eso, al lado, la descarga de sus datos. El botón va en el token de peligro,
 * nunca en el oro de Amanecer: no es el gesto que se celebra.
 *
 * Con la base de iPhone (23-dic-2026): dos grupos de filas, «Antes de borrar»
 * (la descarga, como la de la raíz de Ajustes) y «Confirmación» (el campo
 * como fila), y el botón de peligro al pie (`components/cuenta/borrar-cuenta.tsx`).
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
          />
          <GruposDeAjustes>
            <GrupoDeAjustes id="borrar-antes" titulo="Antes de borrar" pie="Un fichero con todo lo tuyo. Después de borrar ya no se puede sacar.">
              {/* Descarga de fichero, no navegación: `<a download>` y no `<Link>`. */}
              <a href="/api/mis-datos" download className={CLASE_FILA}>
                <ContenidoDeFila
                  titulo="Descargar mis datos antes"
                  chevron={false}
                  derecha={<Download className={cn(f.accion, "size-5")} aria-hidden />}
                />
              </a>
            </GrupoDeAjustes>
            <BorrarCuenta />
          </GruposDeAjustes>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
