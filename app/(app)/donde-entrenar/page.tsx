import Link from "next/link";

import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchMyAssignments } from "@/lib/athlete/queries";
import { getAthleteZones } from "@/lib/athlete/zones-queries";
import { todayIso } from "@/lib/athlete/agenda";
import { exigenciaPrincipal } from "@/lib/rutas/exigencia";
import { distanciaObjetivo } from "@/lib/rutas/distancia-sesion";
import { TIPOS_INSTALACION, type TipoInstalacion } from "@/lib/instalaciones/tipos";
import { Page } from "@/components/layout/layouts";
import { cn } from "@/lib/utils";

import { AlAireLibre, type LoQueSeBusca } from "./al-aire-libre";
import { BuscadorInstalaciones } from "./buscador-instalaciones";

export const metadata = { title: "Dónde entrenar" };

/**
 * El cálculo de los tramos de una zona nueva corre en segundo plano con
 * `after()` dentro de la acción de esta página, y `after` vive lo que viva la
 * función: Overpass tarda 30-80 s y las alturas otros ~10 (ver
 * `lib/rutas/osm/zonas-queries.ts`).
 */
export const maxDuration = 300;

/**
 * «Dónde entrenar» — UNA pantalla para las dos preguntas que antes vivían en
 * `/tramos` y `/instalaciones` (y que en el móvil no tenían ni un enlace):
 *
 *  · AL AIRE LIBRE: la ruta en bucle que mide la sesión entera y los tramos
 *    donde caben las series, con un buscador libre («6x1000 en llano») que
 *    viene relleno con la sesión de hoy si es de carrera o de bici.
 *  · INTERIOR: piscinas, pistas y gimnasios cerca.
 *
 * Unificada el 26-oct-2026 (decisiones del dueño: tramos en cualquier zona de
 * España, buscador con reglas y la IA de respaldo, entrada desde Perfil y desde
 * el aviso de Hoy). La pestaña viaja en `?en=`; en la URL no va nada personal.
 */

type Pestana = "aire-libre" | "interior";

function primero(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

/** Solo carrera y bici salen a la calle. */
const DEPORTE: Partial<Record<string, "carrera" | "bici">> = { carrera: "carrera", ciclismo: "bici" };

export default async function DondeEntrenarPage({
  searchParams,
}: {
  searchParams: Promise<{ en?: string | string[]; tipo?: string | string[] }>;
}) {
  const athlete = await requireAthlete();
  const params = await searchParams;
  const tipoBruto = primero(params.tipo);
  const tipoInicial = TIPOS_INSTALACION.includes(tipoBruto as TipoInstalacion)
    ? (tipoBruto as TipoInstalacion)
    : null;

  const hoy = todayIso();
  const [asignaciones, supabase] = await Promise.all([
    fetchMyAssignments({ from: hoy, to: hoy }),
    createClient(),
  ]);
  const sesionFuera = asignaciones.find(
    (a) => a.discipline_code != null && DEPORTE[a.discipline_code] != null,
  );
  const sesionDentro = asignaciones.find((a) => a.discipline_code === "natacion");

  // Sin `?en=`, la pestaña la decide el día: si hoy toca nadar (y no correr ni
  // rodar), Interior; en lo demás, Al aire libre.
  const enBruto = primero(params.en);
  const pestana: Pestana =
    enBruto === "interior" || enBruto === "aire-libre"
      ? enBruto
      : sesionDentro && !sesionFuera
        ? "interior"
        : "aire-libre";

  let inicial: LoQueSeBusca | null = null;
  let avisoDeHoy: string | null = null;
  if (pestana === "aire-libre" && sesionFuera?.discipline_code) {
    const deporte = DEPORTE[sesionFuera.discipline_code]!;
    // Solo zonas de RITMO: las de bici van en W/kg y la potencia no da
    // velocidad sin pendiente, viento y posición (ver `distancia-sesion.ts`).
    const zonas =
      deporte === "carrera"
        ? ((await getAthleteZones(supabase, athlete.id, { ftpWattsEspejo: null, bodyWeightKg: null }))?.find(
            (d) => d.disciplineKind === "carrera",
          )?.zones ?? null)
        : [];
    if (zonas === null) {
      avisoDeHoy = "No se han podido cargar tus zonas para medir la sesión de hoy.";
    } else {
      const objetivo = distanciaObjetivo(sesionFuera.structure, zonas);
      const exigencia = exigenciaPrincipal(sesionFuera.structure, zonas);
      if (objetivo || exigencia) {
        inicial = { origen: "hoy", deporte, objetivo, exigencia, entendido: null };
      } else {
        avisoDeHoy =
          deporte === "carrera"
            ? "Tu sesión de hoy no se puede medir: falta tu ritmo de umbral. Escribe abajo lo que vas a hacer."
            : "En bici tus series van en minutos y tus zonas en vatios: escribe abajo la distancia que vas a hacer.";
      }
    }
  }

  return (
    <Page>
      <header className="mb-5">
        <h1 className="text-[length:var(--fs-8)] font-semibold leading-tight tracking-[-0.025em] text-[color:var(--color-fg)]">
          Dónde entrenar
        </h1>
      </header>

      <nav className="mb-6 flex gap-2" role="tablist" aria-label="Dónde">
        <PestanaEnlace activa={pestana === "aire-libre"} href="/donde-entrenar?en=aire-libre">
          Al aire libre
        </PestanaEnlace>
        <PestanaEnlace activa={pestana === "interior"} href="/donde-entrenar?en=interior">
          Interior
        </PestanaEnlace>
      </nav>

      {pestana === "aire-libre" ? (
        <AlAireLibre inicial={inicial} avisoDeHoy={avisoDeHoy} />
      ) : (
        <BuscadorInstalaciones tipoInicial={tipoInicial ?? (sesionDentro ? "piscina" : null)} />
      )}
    </Page>
  );
}

function PestanaEnlace({
  activa,
  href,
  children,
}: {
  activa: boolean;
  href: string;
  children: React.ReactNode;
}) {
  // Las mismas píldoras que el filtro de `/actividades`: 44px táctiles hasta
  // `lg:` y 36 a partir de ahí.
  return (
    <Link
      href={href}
      scroll={false}
      role="tab"
      aria-selected={activa}
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-4 min-h-11 lg:min-h-9 text-sm font-medium transition-colors duration-150",
        activa
          ? "bg-[color:var(--color-brand-solid)] text-[color:var(--color-brand-fg)]"
          : "bg-[color:var(--color-surface-2)] text-[color:var(--color-fg-muted)] hover:text-[color:var(--color-fg)]",
      )}
    >
      {children}
    </Link>
  );
}
