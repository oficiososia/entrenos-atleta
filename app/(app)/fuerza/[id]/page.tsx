import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { FuerzaGuiada } from "@/components/fuerza-guiada/fuerza-guiada";
import { Pantalla } from "@/components/layout/transiciones";
import { requireAthlete } from "@/lib/auth";
import { leerSesionDeFuerza } from "@/lib/fuerza-guiada/queries";

export const metadata: Metadata = { title: "Fuerza guiada" };

/** La sesión de fuerza del día, paso a paso: `/fuerza/[id de la asignación]`. */
export default async function FuerzaGuiadaPage({ params }: PageProps<"/fuerza/[id]">) {
  await requireAthlete();
  const { id } = await params;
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
      />
    </Pantalla>
  );
}
