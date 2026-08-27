import { MapPin } from "lucide-react";

import { requireAthlete } from "@/lib/auth";
import { Page } from "@/components/layout/layouts";
import { TIPOS_INSTALACION, type TipoInstalacion } from "@/lib/instalaciones/tipos";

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
/**
 * `?tipo=piscina` llega desde el banner de «Hoy», que ya sabe qué toca. Es un
 * tipo de instalación, no un dato del atleta: en la URL no viaja nada personal.
 * Si el valor no es de los tres conocidos se ignora en vez de romper.
 */
function tipoDeParams(valor: string | string[] | undefined): TipoInstalacion | null {
  const bruto = Array.isArray(valor) ? valor[0] : valor;
  return TIPOS_INSTALACION.includes(bruto as TipoInstalacion)
    ? (bruto as TipoInstalacion)
    : null;
}

export default async function InstalacionesPage({
  searchParams,
}: {
  searchParams: Promise<{ tipo?: string | string[] }>;
}) {
  await requireAthlete();
  const tipoInicial = tipoDeParams((await searchParams).tipo);

  /**
   * `<Page>` en vez del `mx-auto w-full max-w-2xl px-4 py-6` de siempre.
   *
   * A 390px pinta exactamente lo mismo —ese `px-4 py-6`, y un tope de 672px no
   * llega a morder en un teléfono—, así que el móvil no se mueve. Lo que se
   * gana es de 640 para arriba: ese `max-w-2xl` dejaba 336px de canalón muerto
   * POR LADO a 1440, con las fichas de instalación una debajo de otra en una
   * columna de 672 donde el raíl de color de la izquierda quedaba a 660px del
   * contenido de la derecha. Las fichas se reparten ahora en `<Deck>`.
   */
  return (
    <Page>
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

      <Buscador tipoInicial={tipoInicial} />
    </Page>
  );
}
