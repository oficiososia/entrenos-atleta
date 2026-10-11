import { Route } from "lucide-react";

import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchMyAssignments } from "@/lib/athlete/queries";
import { getAthleteZones } from "@/lib/athlete/zones-queries";
import { todayIso } from "@/lib/athlete/agenda";
import { exigenciaPrincipal } from "@/lib/rutas/exigencia";
import { distanciaObjetivo } from "@/lib/rutas/distancia-sesion";
import type { TipoActividad } from "@/lib/rutas/bucles";
import { LecturaFallida } from "@/components/ui/lectura-fallida";
import { EmptyState } from "@/components/ui/empty-state";
import { Page } from "@/components/layout/layouts";

import { BuscadorRutas } from "./buscador-rutas";
import { BuscadorTramos } from "./buscador-tramos";

export const metadata = { title: "Tu ruta de hoy" };

/**
 * «Tu ruta de hoy» — del entreno al terreno.
 *
 * Dos respuestas a la misma pregunta, y ese orden es deliberado:
 *
 *  1. **La ruta entera.** Un bucle que sale de donde está el atleta, mide lo
 *     que pide la sesión completa —calentamiento, series, descansos y vuelta a
 *     la calma— y termina en el mismo sitio. Es lo que resuelve el día.
 *  2. **Los tramos para las series**, cuando la sesión tiene. Es el detalle
 *     fino: dónde caben esos 6×3' sin cruces y en llano.
 *
 * Lo que NO tiene nadie es que las dos salgan del entreno del entrenador y no
 * de un número que el atleta escribe a mano.
 */

/**
 * La sección de tramos está APAGADA, y no por estar a medias.
 *
 * Funciona —encuentra Zurbano, Lagasca y Madrid Río, medidos con el desnivel
 * real del IGN—, pero depende de traerse la red viaria entera de Overpass en
 * vivo, y eso no aguanta: medido el 2026-08-14 contra tres servidores, uno
 * respondió con 10,4 MB en 35 s y los otros dos dieron 504. Adelgazar la
 * consulta no arregla nada porque el tiempo lo pone la carga del servidor y no
 * el tamaño (741 KB tardaron 27 s; 1,35 MB, 18 s).
 *
 * Una función que falla la mitad de las veces y tarda medio minuto la otra
 * mitad es peor que no tenerla.
 *
 * Se enciende sola en cuanto los tramos estén PRECALCULADOS por zona de atleta
 * en Supabase: el pipeline de `lib/rutas/osm/` no cambia, solo cambia quién lo
 * ejecuta y cuándo. Poner esto a `true` es todo lo que hará falta.
 */
const TRAMOS_ACTIVOS = true;

/** Solo carrera y bici salen a la calle. La natación tiene su propia pantalla. */
const ACTIVIDAD: Partial<Record<string, TipoActividad>> = {
  carrera: "running",
  ciclismo: "riding",
};

export default async function RutaDeHoyPage() {
  const athlete = await requireAthlete();
  const hoy = todayIso();

  const [asignaciones, supabase] = await Promise.all([
    fetchMyAssignments({ from: hoy, to: hoy }),
    createClient(),
  ]);

  const sesion = asignaciones.find(
    (a) => a.discipline_code != null && ACTIVIDAD[a.discipline_code] != null,
  );

  if (!sesion?.discipline_code) {
    return (
      <Marco>
        <EmptyState
          icon={<Route className="size-6" aria-hidden />}
          title="Hoy no toca calle"
          description="Esta pantalla traza la ruta de las sesiones de carrera o de bici. Hoy no tienes ninguna asignada."
        />
      </Marco>
    );
  }

  const esCarrera = sesion.discipline_code === "carrera";
  const tipo = ACTIVIDAD[sesion.discipline_code]!;

  /**
   * Solo se pasan zonas de RITMO. Las de ciclismo vienen en W/kg y la potencia
   * no da velocidad sin conocer pendiente, viento y posición, así que en bici
   * se pide con la lista vacía: eso deja pasar lo prescrito en metros —que sí
   * se sabe— y descarta lo que viene en minutos, en vez de inventar un ritmo.
   */
  const zonasDeRitmo = esCarrera ? await zonasDeCarrera(supabase, athlete.id) : [];

  // Si la lectura de umbrales falla, NO se puede decir «falta tu ritmo de
  // umbral»: quizá lo tiene y simplemente no ha llegado.
  if (zonasDeRitmo === null) {
    return (
      <Marco>
        <LecturaFallida titulo="No hemos podido cargar tus zonas" />
      </Marco>
    );
  }

  const objetivo = distanciaObjetivo(sesion.structure, zonasDeRitmo);
  const exigencia = exigenciaPrincipal(sesion.structure, zonasDeRitmo);

  return (
    <Marco>
      <div className="flex flex-col gap-8">
        {objetivo ? (
          <BuscadorRutas objetivo={objetivo} tipo={tipo} />
        ) : (
          <EmptyState
            icon={<Route className="size-6" aria-hidden />}
            title="No se puede medir esta sesión"
            description={
              esCarrera
                ? "Falta tu ritmo de umbral para saber cuántos kilómetros ocupa. Pídeselo a tu entrenador."
                : "En bici las series vienen en minutos y tus zonas están en vatios, así que todavía no se pueden traducir a kilómetros."
            }
          />
        )}

        {TRAMOS_ACTIVOS && exigencia && (
          <section className="flex flex-col gap-4">
            <div>
              <h2 className="text-base font-semibold text-[color:var(--color-fg)]">
                Y para las series
              </h2>
              <p className="text-sm text-[color:var(--color-fg-muted)]">
                Tramos concretos donde caben, sin cruces y con la pendiente que pide.
              </p>
            </div>
            <BuscadorTramos exigencia={exigencia} />
          </section>
        )}
      </div>
    </Marco>
  );
}

async function zonasDeCarrera(
  supabase: Awaited<ReturnType<typeof createClient>>,
  athleteId: string,
) {
  const { data: fisiologia, error } = await supabase
    .from("athlete_physiology")
    .select("ftp_watts, threshold_pace_s_per_km, css_swim_s_per_100m")
    .eq("athlete_id", athleteId)
    .maybeSingle();
  if (error) {
    console.error("[tramos] athlete_physiology", error);
    return null;
  }

  const disciplinas = await getAthleteZones(supabase, {
    cssSwimSPer100m: fisiologia?.css_swim_s_per_100m ?? null,
    thresholdPaceSPerKm: fisiologia?.threshold_pace_s_per_km ?? null,
    ftpWatts: fisiologia?.ftp_watts ?? null,
    bodyWeightKg: null,
  });

  return disciplinas.find((d) => d.disciplineKind === "carrera")?.zones ?? [];
}

/**
 * El lienzo de la ruta. Era un `mx-auto w-full max-w-2xl px-4 py-6` escrito a
 * mano —el mismo string que otras dieciséis veces en la app, y con dos anchos
 * distintos según quién lo hubiera copiado— y ahora es `<Page>`.
 *
 * A 390px no se mueve un píxel: `<Page>` pinta exactamente ese `px-4 py-6`, y
 * un tope de 672px nunca llegaba a morder en un teléfono. Lo que cambia es de
 * 640 para arriba, donde ese `max-w-2xl` dejaba 336px de canalón muerto POR
 * LADO a 1440 — y donde las fichas de ruta, que son tarjetas con mapa todas
 * iguales, son justo lo que un `<Deck>` sabe repartir.
 */
function Marco({ children }: { children: React.ReactNode }) {
  return (
    <Page>
      <header className="mb-6 flex items-center gap-3">
        <div className="flex size-10 items-center justify-center rounded-lg bg-[color:var(--color-brand-soft)]">
          <Route className="size-5 text-[color:var(--color-brand)]" aria-hidden />
        </div>
        <div>
          <h1 className="text-lg font-semibold text-[color:var(--color-fg)]">
            Tu ruta de hoy
          </h1>
          <p className="text-sm text-[color:var(--color-fg-muted)]">
            Trazada a la medida de tu sesión.
          </p>
        </div>
      </header>
      {children}
    </Page>
  );
}
