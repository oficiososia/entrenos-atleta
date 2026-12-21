import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { requireAthlete } from "@/lib/auth";
import { ATRIBUCION_OPEN_METEO_ENLACE } from "@/lib/meteo/open-meteo";
import { dentroDeLaPrevision, enMadrid } from "@/lib/meteo/prevision-del-dia";
import { leerLaVistaDelTiempo } from "@/lib/meteo/vista-del-tiempo";
import { Page } from "@/components/layout/layouts";
import { Pantalla, VOLVER } from "@/components/layout/transiciones";
import { Icon } from "@/components/ui/icon";
import { InvitacionAlTiempo } from "@/components/meteo/invitacion-al-tiempo";
import { TiempoCargando } from "@/components/meteo/tiempo-cargando";
import { VistaDelTiempo } from "@/components/meteo/vista-del-tiempo";

export const metadata: Metadata = { title: "El tiempo" };

/**
 * LA VISTA COMPLETA DEL TIEMPO (decisión del entrenador, 1-nov-2026): para
 * analizarlo a fondo cuando quiera decidir cuándo salir. Se llega desde el
 * tiempo de la cabecera de «Hoy» y tocando un día de «Próximos días»; sin
 * entrada en el menú.
 *
 * Con el estilo de una app del tiempo (encargo 6, 2-nov-2026): la pantalla
 * entera va sobre el cielo del día (`CieloDeFondo`, que pone ella misma su
 * `<Page>`); la carga, también (`TiempoCargando`).
 *
 * Aquí solo se lee: la vista entera del sitio de `?sitio=` (o el de siempre),
 * con los SIETE días ya masticados (`leerLaVistaDelTiempo`, UNA petición de 7
 * días). Lo demás —cambiar de día sin volver al servidor, cambiar de sitio sin
 * salir de la pantalla, guardar, principal, quitar— lo hace
 * `VistaDelTiempo` en el cliente; ver su cabecera.
 *
 * `fecha` va de hoy a hoy+6 (Madrid); fuera, a hoy. Sin sitio guardado, la
 * invitación (`InvitacionAlTiempo`); al abrir no se pide GPS.
 */
export default async function TiempoPage({
  params,
  searchParams,
}: {
  params: Promise<{ fecha: string }>;
  searchParams: Promise<{ sitio?: string | string[] }>;
}) {
  const { fecha } = await params;
  const crudo = (await searchParams).sitio;
  // Un id de sitio guardado o «buscado»; nunca coordenadas.
  const sitio = typeof crudo === "string" && /^(buscado|[0-9a-f-]{36})$/.test(crudo) ? crudo : null;
  // FUERA del Suspense: `requireAthlete` redirige si la sesión ha caducado.
  await requireAthlete();
  const hoy = enMadrid(new Date()).fecha;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !dentroDeLaPrevision(fecha, hoy)) {
    redirect(`/tiempo/${hoy}${sitio ? `?sitio=${sitio}` : ""}`);
  }

  return (
    <Pantalla>
      <Suspense fallback={<TiempoCargando />}>
        <ElTiempo fecha={fecha} sitio={sitio} />
      </Suspense>
    </Pantalla>
  );
}

async function ElTiempo({ fecha, sitio }: { fecha: string; sitio: string | null }) {
  const vista = await leerLaVistaDelTiempo(sitio);
  // Sin sitio guardado no hay cielo que pintar: la pantalla sobria de Nexo con la invitación.
  if (vista.estado === "sin-sitios") {
    return (
      <Page>
        {/* La cabecera de marca (barrido del 21-dic). Con sitios, la pantalla
            es el cielo del tiempo (`VistaDelTiempo`), que ya hace de cabecera
            como el Tiempo de iOS: esa no se toca. */}
        <header className="cabecera-marca mb-5 px-[18px] pt-5 pb-[18px]">
          <Link
            href="/"
            transitionTypes={VOLVER}
            className="-mt-3 -ml-2 mb-1 inline-flex min-h-11 items-center gap-0.5 rounded-[var(--radio-pildora)] pr-3 pl-1 text-[length:var(--fs-4)] font-medium text-[color:var(--cielo-tx)] pulsable"
          >
            <Icon name="atras" className="size-5" aria-hidden />
            Hoy
          </Link>
          <h1 className="font-[family-name:var(--font-titulos)] text-[length:var(--fs-display-xl)] leading-[1.02] font-extrabold tracking-[-0.02em]">
            El tiempo
          </h1>
        </header>
        <InvitacionAlTiempo />
      </Page>
    );
  }
  return <VistaDelTiempo inicial={vista} fechaInicial={fecha} atribucion={ATRIBUCION_OPEN_METEO_ENLACE} />;
}
