import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { FichaDeSesionSinHacer } from "@/components/actividades/ficha/sin-hacer";
import { hrefDia, hrefSemanaDeLaAgenda } from "@/components/calendario/agenda-url";
import { Pantalla } from "@/components/layout/transiciones";
import { todayIso } from "@/lib/athlete/agenda";
import { fetchMyAssignments } from "@/lib/athlete/queries";
import { tituloDelDia } from "@/lib/athlete/vista-del-calendario";
import { rangosDeZonaPorDeporte } from "@/lib/athlete/zones-queries";
import { requireAthlete } from "@/lib/auth";
import { hrefDeLaFicha, origenDeLaFicha, volverAHoy } from "@/lib/detalle-sesion/enlace";
import { createClient } from "@/lib/supabase/server";

/**
 * LA SESIÓN QUE NO SE HIZO (estado «fallo» de la ficha, 23-dic-2026): una
 * sesión del plan cuyo día ya pasó y que no tiene actividad. No hay actividad
 * que abrir, así que la ruta va por el día y la sesión.
 *
 * Lee lo mismo que la ficha de la sesión (`fetchMyAssignments` de ESE día y
 * los rangos de sus zonas) y nada más. Si la sesión sí tiene actividad, se va
 * a su ficha; si está hecha, omitida o su día no ha pasado, a la ficha de la
 * sesión: esta pantalla es solo para lo que no consta.
 *
 * La vuelta sigue la convención de la ficha de la sesión
 * (`lib/detalle-sesion/enlace.ts`): «Hoy» si se vino de allí (`?desde=hoy`);
 * si no, el Calendario, con su día elegido.
 */
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function SesionSinHacerPage({
  params,
  searchParams,
}: {
  params: Promise<{ fecha: string; asignacion: string }>;
  searchParams: Promise<{ desde?: string | string[] }>;
}) {
  const { fecha, asignacion } = await params;
  const { desde } = await searchParams;
  if (!FECHA.test(fecha) || !UUID.test(asignacion)) notFound();

  const athlete = await requireAthlete();
  const supabase = await createClient();
  // Cada zona en su ritmo o sus vatios, a la vez que la sesión. Un fallo solo
  // quita los rangos: los pasos dicen entonces su zona.
  const [asignaciones, rangosDeZona] = await Promise.all([
    fetchMyAssignments({ from: fecha, to: fecha }),
    rangosDeZonaPorDeporte(supabase, athlete.id, athlete.body_weight_kg ?? null).catch(() => ({})),
  ]);
  const sesion = asignaciones.find((a) => a.id === asignacion && a.scheduled_date === fecha);
  if (!sesion) notFound();

  const origen = origenDeLaFicha(desde);
  const laFicha = hrefDeLaFicha(fecha, { sesion: sesion.id, desde: origen });
  const hecha = sesion.actividades_emparejadas[0]?.activity.id;
  if (hecha) redirect(`/actividades/${hecha}${origen ? `?desde=${origen}` : ""}`);
  const hoy = todayIso();
  if (sesion.status !== "planned" || fecha >= hoy) redirect(laFicha);

  const rangos: Partial<Record<string, Record<string, string>>> = rangosDeZona;

  return (
    <Pantalla>
      <FichaDeSesionSinHacer
        sesion={sesion}
        fecha={tituloDelDia(fecha, hoy)}
        rangos={sesion.discipline_code ? rangos[sesion.discipline_code] : undefined}
        volver={
          origen === "hoy"
            ? { href: volverAHoy(fecha, hoy), etiqueta: "Hoy" }
            : { href: origen === "semana" ? hrefSemanaDeLaAgenda(fecha) : hrefDia(fecha), etiqueta: "Calendario" }
        }
        opciones={[
          { etiqueta: "Subir el archivo .FIT", href: "/actividades" },
          { etiqueta: "Ver el día en el calendario", href: laFicha },
          { etiqueta: "Escribir a tu entrenador", href: "/coach" },
        ]}
        alMarcar={laFicha}
      />
    </Pantalla>
  );
}

export const metadata: Metadata = { title: "Sesión sin hacer" };
