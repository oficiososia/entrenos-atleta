import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { FuerzaGuiada } from "@/components/fuerza-guiada/fuerza-guiada";
import { Pantalla } from "@/components/layout/transiciones";
import { requireAthlete } from "@/lib/auth";
import { hrefDeLaFicha, origenDeLaFicha } from "@/lib/detalle-sesion/enlace";
import { leerSesionDeFuerza } from "@/lib/fuerza-guiada/queries";

export const metadata: Metadata = { title: "Fuerza guiada" };

/** La sesión de fuerza del día, paso a paso: `/fuerza/[id de la asignación]`. */
export default async function FuerzaGuiadaPage({ params, searchParams }: PageProps<"/fuerza/[id]">) {
  await requireAthlete();
  const { id } = await params;
  // `?empezar=1`: se viene de pulsar «Empezar» en la ficha de la sesión.
  // `?desde=hoy`: la ficha a la que se vuelve sigue sabiendo de dónde se vino.
  const { empezar, desde } = await searchParams;
  const datos = await leerSesionDeFuerza(id);
  if (!datos) notFound();
  const { sesion, ultimas, seriesDisponibles } = datos;
  return (
    <Pantalla>
      <FuerzaGuiada
        assignmentId={sesion.id}
        titulo={sesion.title}
        items={sesion.strength}
        ultimas={[...ultimas]}
        seriesDisponibles={seriesDisponibles}
        yaHecha={sesion.status === "completed"}
        // Se cierra hacia la ficha de la sesión, de donde se viene.
        volver={{
          href: hrefDeLaFicha(sesion.scheduled_date, { sesion: sesion.id, desde: origenDeLaFicha(desde) }),
          texto: "Sesión",
        }}
        directo={empezar === "1" && sesion.status !== "completed"}
      />
    </Pantalla>
  );
}
