import type { Metadata } from "next";

import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import { bajaEnUnToque, exigirPaginaPublica, FICHA } from "@/lib/preparacion-carrera/pagina-publica";
import { createClient } from "@/lib/supabase/server";

/** Bloquea a propósito: apagada tiene que ser un 404 de verdad (`exigirPaginaPublica`). */
export const instant = false;

/**
 * `/preparar/baja/<ficha>` — LA BAJA EN UN TOQUE de cada correo comercial
 * (TEXTOS §3.2, CHECKLIST C-01..C-04): abrir el enlace ya da de baja, al
 * momento, sin pedir nada más (ni sesión, ni motivo). Repetirla no hace daño:
 * es la dirección que protege a la persona. La de `List-Unsubscribe-Post` es
 * `app/api/preparar/baja/[ficha]/route.ts`.
 */

export const metadata: Metadata = { title: "Baja", robots: { index: false, follow: false } };

export default async function BajaPage({ params }: { params: Promise<{ ficha: string }> }) {
  const c = await exigirPaginaPublica();
  const { ficha } = await params;
  if (FICHA.test(ficha)) await bajaEnUnToque(await createClient(), c.secreto, ficha);
  return (
    <MarcoDeEntrada>
      {/* Sin nombre: esta ficha es la de la baja (no la del enlace personal) y el formulario ya no da el de una constante. */}
      <TituloDeEntrada titulo="Hecho: ya no recibirás avisos de Nexo." />
      <TarjetaDeEntrada>
        <p className="text-[length:var(--fs-5)] leading-snug">
          Tu plan no cambia: sigue en tu enlace personal. ¿Te has equivocado? Vuelve a marcar «Avisos de Nexo» la próxima vez que pidas un plan.
        </p>
      </TarjetaDeEntrada>
    </MarcoDeEntrada>
  );
}
