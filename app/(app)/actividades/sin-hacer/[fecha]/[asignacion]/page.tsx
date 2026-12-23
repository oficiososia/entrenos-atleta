import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { FichaDeSesionSinHacer } from "@/components/actividades/ficha/sin-hacer";
import { Pantalla } from "@/components/layout/transiciones";
import { origenDeLaFicha, partirCifra, type CifraDeFicha } from "@/lib/actividades/ficha";
import { formatDistance, formatDuration, SIN_DATO } from "@/lib/actividades/format";
import { todayIso } from "@/lib/athlete/agenda";
import { fetchMyAssignments } from "@/lib/athlete/queries";
import { tituloDelDia } from "@/lib/athlete/vista-del-calendario";
import { requireAthlete } from "@/lib/auth";
import { tituloConTipo } from "@/lib/workouts/tipo-de-entreno";

/**
 * LA SESIÓN QUE NO SE HIZO (estado «fallo» de la ficha, 23-dic-2026): una
 * sesión del plan cuyo día ya pasó y que no tiene actividad. No hay actividad
 * que abrir, así que la ruta va por el día y la sesión.
 *
 * Lee lo mismo que el detalle del día (`fetchMyAssignments` de ESE día) y
 * nada más. Si la sesión sí tiene actividad, se va a su ficha; si ya está
 * hecha o aún no ha llegado su día, al día del calendario: esta pantalla es
 * solo para lo que no consta.
 */
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function SesionSinHacerPage({ params }: { params: Promise<{ fecha: string; asignacion: string }> }) {
  const { fecha, asignacion } = await params;
  if (!FECHA.test(fecha) || !UUID.test(asignacion)) notFound();

  await requireAthlete();
  const sesion = (await fetchMyAssignments({ from: fecha, to: fecha })).find((a) => a.id === asignacion && a.scheduled_date === fecha);
  if (!sesion) notFound();

  const elDia = `/calendario/dia/${fecha}`;
  const hecha = sesion.actividades_emparejadas[0]?.activity.id;
  if (hecha) redirect(`/actividades/${hecha}`);
  const hoy = todayIso();
  if (sesion.status === "completed" || fecha > hoy) redirect(elDia);

  const cabeceras = await headers();
  const volver = origenDeLaFicha(cabeceras.get("referer"), cabeceras.get("host"));

  const cifras: CifraDeFicha[] = [];
  const distancia = sesion.planned?.distance_m ? formatDistance(sesion.planned.distance_m, sesion.discipline_code) : SIN_DATO;
  if (distancia !== SIN_DATO) cifras.push({ etiqueta: "Distancia", ...partirCifra(distancia) });
  const duracion = sesion.planned?.duration_s ? formatDuration(sesion.planned.duration_s) : SIN_DATO;
  if (duracion !== SIN_DATO) cifras.push({ etiqueta: "Duración", ...partirCifra(duracion) });
  if (sesion.planned_tss != null && sesion.planned_tss > 0) cifras.push({ etiqueta: "TSS", valor: String(Math.round(sesion.planned_tss)), unidad: "" });

  return (
    <Pantalla>
      <FichaDeSesionSinHacer
        sesion={{
          id: sesion.id,
          titulo: tituloConTipo(sesion.title, sesion.tipo),
          disciplina: sesion.discipline_code,
          fecha: tituloDelDia(fecha, hoy),
          cifras,
          bloques: sesion.bloques,
          descripcion: sesion.description?.trim() || null,
        }}
        volver={volver.href.startsWith("/actividades") ? { href: elDia, etiqueta: "Calendario" } : volver}
        opciones={[
          { etiqueta: "Subir el archivo .FIT", href: "/actividades" },
          { etiqueta: "Ver el día en el calendario", href: elDia },
          { etiqueta: "Escribir a tu entrenador", href: "/coach" },
        ]}
        alMarcar={elDia}
      />
    </Pantalla>
  );
}

export const metadata: Metadata = { title: "Sesión sin hacer" };
