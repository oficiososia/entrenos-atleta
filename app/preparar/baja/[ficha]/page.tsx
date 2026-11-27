import type { Metadata } from "next";

import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import { bajaEnUnToque, exigirPaginaPublica, FICHA } from "@/lib/preparacion-carrera/pagina-publica";
import { createClient } from "@/lib/supabase/server";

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
      <TituloDeEntrada titulo={`Hecho: ya no recibirás correos comerciales de ${c.responsable}.`} />
      <TarjetaDeEntrada>
        <p className="text-[length:var(--fs-5)] leading-snug">
          Si tienes un informe pendiente, ese sigue llegando. ¿Te has equivocado? Vuelve a marcar la casilla la próxima vez que pidas un informe: te pediremos confirmarlo por correo.
        </p>
      </TarjetaDeEntrada>
    </MarcoDeEntrada>
  );
}
