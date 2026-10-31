import { Page, Prose } from "@/components/layout/layouts";
import { VolverAAjustes } from "@/components/layout/volver-a-ajustes";
import { Pantalla } from "@/components/layout/transiciones";
import { requireAthlete } from "@/lib/auth";
import { localidadGuardada } from "@/lib/meteo/localidad";

import { BuscadorDeLocalidad } from "./buscador";

export const metadata = { title: "Tu localidad para el tiempo" };

/**
 * «Tu localidad para el tiempo» — la de por defecto para el tiempo de sus
 * sesiones al aire libre en «Hoy» y en el día (`components/meteo/`). El GPS
 * la sustituye en el momento desde la propia tarjeta; aquí se guarda.
 * Solo España, como el resto de «Dónde entrenar».
 */
export default async function TiempoPage() {
  const athlete = await requireAthlete();
  const actual = localidadGuardada(athlete);

  return (
    <Pantalla>
      <Page>
        <VolverAAjustes />
        <header className="mb-8">
          <h1 className="text-[length:var(--fs-8)] font-bold leading-tight tracking-[-0.025em] text-[color:var(--color-fg)]">
            Tu localidad para el tiempo
          </h1>
        </header>
        <Prose>
          <BuscadorDeLocalidad actual={actual?.nombre ?? null} />
        </Prose>
      </Page>
    </Pantalla>
  );
}
