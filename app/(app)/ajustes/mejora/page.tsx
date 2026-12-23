import type { Metadata } from "next";

import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import { CLASE_ROTULO, GruposDeAjustes } from "@/components/cuenta/lista-de-ajustes";
import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import { FormularioDeMejora } from "@/components/sugerencias/formulario-de-mejora";
import { MisMejoras } from "@/components/sugerencias/mis-mejoras";
import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { pantallaDeRuta, rutaInterna } from "@/lib/sugerencias/sugerencias";
import { leerMisSugerencias } from "@/lib/sugerencias/sugerencias-queries";

export const metadata: Metadata = { title: "Mandar una mejora" };

/**
 * TEMPORAL — «Mandar una mejora» (QUITAR-SUGERENCIAS.md). Se llega desde
 * Ajustes y desde la pantalla de error (`?tipo=fallo&desde=/ruta`, que
 * rellena la pantalla sola). Arriba el formulario; debajo, las que ya mandó.
 * Con la base de iPhone (23-dic-2026): grupos de filas, sin tarjeta de vidrio
 * alrededor del formulario. Mientras se leen las suyas, `loading.tsx`.
 */
export default async function MejoraPage({
  searchParams,
}: {
  searchParams: Promise<{ tipo?: string; desde?: string }>;
}) {
  const athlete = await requireAthlete();
  const sp = await searchParams;
  const desde = rutaInterna(sp.desde);
  const supabase = await createClient();
  const mejoras = await leerMisSugerencias(supabase, athlete.id);

  return (
    <Pantalla>
      <Cielo alto="corto">
        <Page>
          <CabeceraDeAjustes volver titulo="Mandar una mejora" descripcion="¿Algo falla o se te ocurre algo? Cuéntalo." />
          <GruposDeAjustes>
            <FormularioDeMejora
              tipoInicial={sp.tipo === "idea" ? "idea" : "fallo"}
              pantallaInicial={pantallaDeRuta(desde)}
              desde={desde}
            />
            <section aria-labelledby="mejora-enviadas" className="min-w-0 pt-2">
              <h2 id="mejora-enviadas" className={CLASE_ROTULO}>
                Las que has mandado
              </h2>
              <MisMejoras mejoras={mejoras} hoy={new Date()} />
            </section>
          </GruposDeAjustes>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
