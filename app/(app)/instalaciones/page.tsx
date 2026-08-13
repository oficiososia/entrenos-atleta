import { MapPin } from "lucide-react";

import { requireAthlete } from "@/lib/auth";

import { Buscador } from "./buscador";

export const metadata = {
  title: "Dónde entrenar",
};

/**
 * «Dónde entrenar»: instalaciones cerca del atleta para la sesión de hoy.
 *
 * La página es un cascarón de servidor a propósito. Toda la búsqueda ocurre
 * tras una acción explícita del atleta, porque pedir la ubicación al cargar
 * es exactamente lo que hace que la gente deniegue el permiso para siempre.
 */
export default async function InstalacionesPage() {
  await requireAthlete();

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6">
      <header className="mb-6 flex items-center gap-3">
        <div className="flex size-10 items-center justify-center rounded-lg bg-[color:var(--color-brand-soft)]">
          <MapPin className="size-5 text-[color:var(--color-brand)]" aria-hidden />
        </div>
        <div>
          <h1 className="text-lg font-semibold text-[color:var(--color-fg)]">
            Dónde entrenar
          </h1>
          <p className="text-sm text-[color:var(--color-fg-muted)]">
            Piscinas, gimnasios y pistas cerca de ti.
          </p>
        </div>
      </header>

      <Buscador />
    </div>
  );
}
