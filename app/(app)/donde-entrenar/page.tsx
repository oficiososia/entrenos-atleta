import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchMyAssignments } from "@/lib/athlete/queries";
import { getAthleteZones } from "@/lib/athlete/zones-queries";
import { todayIso } from "@/lib/athlete/agenda";
import { loQuePideLaSesion } from "@/lib/rutas/sesion-de-hoy";
import { TIPOS_INSTALACION, type TipoInstalacion } from "@/lib/instalaciones/tipos";
import { Page } from "@/components/layout/layouts";
import { SelectorSegmentadoDeEnlaces } from "@/components/ui/selector-segmentado";
import { Cielo } from "@/components/layout/cielo";
import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import { GruposDeAjustes } from "@/components/cuenta/lista-de-ajustes";
import k from "@/components/cuenta/ajustes.module.css";
import { EntradaDeTrazos } from "@/components/forma/entrada-de-trazos";

import { AlAireLibre, type LoQueSeBusca } from "./al-aire-libre";
import { BuscadorInstalaciones } from "./buscador-instalaciones";
import { DESCRIPCION_DE_DONDE_ENTRENAR } from "./textos";
import { Pantalla } from "@/components/layout/transiciones";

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
 * España, buscador con reglas y la IA de respaldo, entrada desde Ajustes y desde
 * el aviso de Hoy). La pestaña viaja en `?en=`; en la URL no va nada personal.
 *
 * Con la base de iPhone (23-dic-2026) es una subpantalla más de Ajustes: la
 * cabecera común (`<CabeceraDeAjustes>`: «‹ Ajustes», el título grande y su
 * línea), el segmentado compartido debajo y listas agrupadas del kit
 * (`components/cuenta/lista-de-ajustes.tsx`): cada buscador es un grupo y cada
 * resultado, una fila. Del 2-nov al 23-dic llevó una cabecera oscura propia y
 * tarjetas de vidrio.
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
      // El «Libre» se lee de su texto y, si la estructura no da metros, vale la
      // distancia planificada de la fila (`lib/rutas/sesion-de-hoy.ts`).
      const hoyPide = loQuePideLaSesion({
        deporte,
        estructura: sesionFuera.structure,
        descripcion: sesionFuera.description,
        distanciaPlanificadaM: sesionFuera.planned?.distance_m ?? null,
        zonasDeRitmo: zonas,
      });
      if (hoyPide.objetivo || hoyPide.exigencia) {
        inicial = {
          origen: "hoy",
          deporte,
          objetivo: hoyPide.objetivo,
          exigencia: hoyPide.exigencia,
          entendido: null,
        };
      }
      avisoDeHoy = hoyPide.aviso;
    }
  }

  return (
    <Pantalla>
      <Cielo alto="corto">
        <Page>
          <CabeceraDeAjustes
            volver
            titulo="Dónde entrenar"
            descripcion={DESCRIPCION_DE_DONDE_ENTRENAR}
          />
          <GruposDeAjustes>
            <SelectorSegmentadoDeEnlaces
              etiqueta="Dónde"
              valor={pestana}
              opciones={[
                { id: "aire-libre", etiqueta: "Al aire libre", href: "/donde-entrenar?en=aire-libre" },
                { id: "interior", etiqueta: "Interior", href: "/donde-entrenar?en=interior" },
              ]}
              className="mt-2"
            />

            {/* `key`: al cambiar de pestaña lo de debajo se monta de nuevo. Está
                dibujado por defecto; el fundido (opacidad y 4 px, que
                `prefers-reduced-motion` deja en fundido) solo se pone si va a
                correr: `.panel` del kit con `EntradaDeTrazos`. */}
            <EntradaDeTrazos como="div" key={pestana} className={`${k.panel} min-w-0`}>
              {pestana === "aire-libre" ? (
                <AlAireLibre inicial={inicial} avisoDeHoy={avisoDeHoy} />
              ) : (
                <BuscadorInstalaciones tipoInicial={tipoInicial ?? (sesionDentro ? "piscina" : null)} />
              )}
            </EntradaDeTrazos>
          </GruposDeAjustes>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
