import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";

import { hrefSemanaDeLaAgenda } from "@/components/calendario/agenda-url";
import { ContenidoDeLaSemana, PantallaDeLaSemana, SemanaSinLeer } from "@/components/semana/pantalla";
import { Pantalla } from "@/components/layout/transiciones";
import { cargaDiaria } from "@/lib/actividades/metrics";
import { leerCargaDelAtleta } from "@/lib/actividades/metrics-sql";
import { todayIso } from "@/lib/athlete/agenda";
import { SEMANAS_ANTERIORES } from "@/lib/athlete/lo-hecho";
import { fetchVentanaOrThrow } from "@/lib/athlete/queries";
import { diasDelCalendario, resumenSemanal } from "@/lib/athlete/resumen-semanal";
import { lunesDeLaDireccion } from "@/lib/athlete/semana-url";
import { sumarDias } from "@/lib/athlete/vista-del-calendario";
import { requireAthlete } from "@/lib/auth";
import { VUELTA_A_CALENDARIO, VUELTA_A_SEMANA, vueltaDesde } from "@/lib/avisos/destinos";
import { createClient } from "@/lib/supabase/server";

/**
 * UNA SEMANA: LO PREVISTO Y LO HECHO (27-dic-2026). Se llega desde «Tu semana»
 * en «Hoy»; `?lunes=` dice cuál y las flechas pasan a las anteriores.
 *
 * LECTURAS: las sesiones de la semana y de la de antes, las actividades (de cuatro semanas
 * antes, para comparar a quien no tiene plan, a tres días después, porque una
 * sesión se puede casar a mano con una actividad de hasta tres días más tarde)
 * y la carga, que es la del PMC.
 *
 * Todo se espera aquí, sin un `<Suspense>` dentro: al pasar de semana la que
 * se ve se queda quieta hasta que llega la otra, y se funden
 * (`CambioDeContenido`). Al entrar, el esqueleto es `loading.tsx`.
 */
export const metadata: Metadata = { title: "Tu semana" };

/** Emparejar a mano llega a tres días de la sesión. */
const DIAS_DE_EMPAREJADO = 3;

export default async function SemanaPage({
  searchParams,
}: {
  searchParams: Promise<{ lunes?: string | string[]; desde?: string | string[] }>;
}) {
  const [params, athlete] = await Promise.all([searchParams, requireAthlete()]);
  const hoy = todayIso();
  const lunes = lunesDeLaDireccion(params.lunes, hoy);
  const vuelta = vueltaDesde(params.desde);

  return (
    <Pantalla>
      <PantallaDeLaSemana
        lunes={lunes}
        hoy={hoy}
        // Desde la Semana del Calendario se vuelve a la que se está mirando, como en la ficha del día.
        volver={vuelta === VUELTA_A_SEMANA ? { ...vuelta, href: hrefSemanaDeLaAgenda(lunes) } : (vuelta ?? VUELTA_A_CALENDARIO)}
        desde={vuelta && typeof params.desde === "string" ? params.desde : null}
      >
        {await contenido(athlete.id, lunes, hoy)}
      </PantallaDeLaSemana>
    </Pantalla>
  );
}

async function contenido(athleteId: string, lunes: string, hoy: string) {
  const domingo = sumarDias(lunes, 6);
  const supabase = await createClient();
  try {
    const [ventana, carga] = await Promise.all([
      fetchVentanaOrThrow({
        athleteId,
        // Con la de antes: un silencio que viene de ella puede ser descanso del plan.
        from: sumarDias(lunes, -7),
        to: domingo,
        actividadesDesde: sumarDias(lunes, -7 * SEMANAS_ANTERIORES),
        actividadesHasta: sumarDias(domingo, DIAS_DE_EMPAREJADO),
      }),
      // Sin la carga, la semana se enseña igual: su cifra no sale.
      leerCargaDelAtleta(supabase, athleteId, lunes).catch((e: unknown) => {
        console.error("[semana] carga", e);
        return null;
      }),
    ]);
    const resumen = resumenSemanal({
      lunes,
      hoy,
      porFecha: diasDelCalendario(ventana.asignaciones, ventana.sueltas),
      actividades: ventana.actividades ?? [],
      tramo: ventana.tramo,
      carga: carga && cargaDiaria(carga.actividades, carga.correcciones),
    });
    return <ContenidoDeLaSemana resumen={resumen} hoy={hoy} sinLeer={ventana.actividades === null} />;
  } catch (e) {
    unstable_rethrow(e);
    console.error("[semana] carga fallida", e);
    return <SemanaSinLeer />;
  }
}
