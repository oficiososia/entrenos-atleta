
import { Page } from "@/components/layout/layouts";
import { Cielo } from "@/components/layout/cielo";
import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import { VueltaDeAjustes } from "@/components/cuenta/vuelta-de-ajustes";
import { requireAthlete, type Athlete } from "@/lib/auth";
import { leerPertenenciaAGrupo, mandaElGrupo } from "@/lib/athlete/dias-horas-del-grupo";
import { createClient } from "@/lib/supabase/server";

import { FormularioMiSemana, type ValoresIniciales } from "./formulario";
import { Pantalla } from "@/components/layout/transiciones";

export const metadata = { title: "Disponibilidad" };

/**
 * «Disponibilidad» (antes «Mi semana», sección propia; desde el 25-oct cuelga
 * de Ajustes y `/mi-semana` redirige aquí) — la disponibilidad del atleta, que es lo que el motor de
 * periodización necesita y hasta hoy no tenía forma de preguntarle.
 *
 * Vive en la app del ATLETA y no en el `/perfil` del repo del entrenador, que
 * la propia documentación del proyecto declara superficie residual porque el
 * atleta real no entra ahí. Y hay una razón más dura: la RPC sobre la que se
 * apoya ese perfil (`upsert_athlete_field_atomic`) resultó ser SECURITY
 * INVOKER, y como el atleta no tenía permiso de escritura sobre `athletes`,
 * esa pantalla estaba rota para él.
 */

/**
 * Lee una columna de `athletes` con su valor por defecto. `campo` es una clave
 * real de la fila: si alguien escribe mal el nombre, no compila.
 */
function leer<T>(athlete: Athlete, campo: keyof Athlete, porDefecto: T): T {
  const valor: unknown = athlete[campo];
  return (valor ?? porDefecto) as T;
}

function diasDe(equipo: Record<string, unknown> | null, clave: string): number[] {
  const dias = equipo?.[clave];
  return Array.isArray(dias) ? dias.filter((d): d is number => typeof d === "number") : [];
}

/** Solo los booleanos: el resto de `equipment_profile` son días y medidas. */
function materialDe(equipo: Record<string, unknown> | null): Record<string, boolean> {
  const salida: Record<string, boolean> = {};
  for (const [clave, valor] of Object.entries(equipo ?? {})) {
    if (typeof valor === "boolean") salida[clave] = valor;
  }
  return salida;
}

function vasoDe(equipo: Record<string, unknown> | null): 25 | 33 | 50 | null {
  const largo = equipo?.pool_length_m;
  return largo === 25 || largo === 33 || largo === 50 ? largo : null;
}

export default async function MiSemanaPage({ searchParams }: { searchParams: Promise<{ desde?: string | string[] }> }) {
  // Desde «Para hacer» de Avisos (`?desde=avisos`), la vuelta es a Avisos.
  const { desde } = await searchParams;
  const athlete = await requireAthlete();

  const equipo = leer<Record<string, unknown> | null>(athlete, "equipment_profile", null);
  // De grupo (sin excepción): sus días y horas los marca el grupo; aquí no se piden.
  const pertenencia = await leerPertenenciaAGrupo(await createClient(), athlete.id);
  const grupoQueManda = mandaElGrupo(pertenencia) ? pertenencia.grupo : null;

  const iniciales: ValoresIniciales = {
    // La base trae `{1..7}` por defecto, que es justamente el «no me lo han
    // dicho» que esta pantalla viene a arreglar.
    diasDisponibles: leer<number[]>(athlete, "available_days", [1, 2, 3, 4, 5, 6, 7]),
    horasObjetivo: leer<number | null>(athlete, "weekly_hours_target", null),
    horasMinimo: leer<number | null>(athlete, "min_weekly_hours", null),
    horasMaximo: leer<number | null>(athlete, "max_weekly_hours", null),
    haceGimnasio: leer<boolean>(athlete, "includes_gym", false),
    diasGimnasio: diasDe(equipo, "gym_dias"),
    diasPiscina: diasDe(equipo, "pool_days"),
    largoVaso: vasoDe(equipo),
    pesoKg: leer<number | null>(athlete, "body_weight_kg", null),
    material: materialDe(equipo),
  };

  return (
    <Pantalla>
      <Cielo alto="corto">
        <Page>
          <CabeceraDeAjustes vuelta={<VueltaDeAjustes desde={desde} />} titulo="Disponibilidad" descripcion="Cuánto y cuándo puedes entrenar." />

          {/* Listas agrupadas del kit de Ajustes (23-dic-2026): el formulario
              trae sus grupos y su tope de ancho. El porqué, en `formulario.tsx`. */}
          <FormularioMiSemana iniciales={iniciales} grupoQueManda={grupoQueManda} />
        </Page>
      </Cielo>
    </Pantalla>
  );
}
