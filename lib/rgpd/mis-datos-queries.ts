/**
 * Lee «mis datos» con la SESIÓN del atleta: cada tabla pasa por su RLS, así que
 * solo sale lo suyo. Qué tablas y cómo se compone el fichero lo decide
 * `lib/rgpd/mis-datos.ts` (puro); esto solo lee. Lo llama
 * `app/api/mis-datos/route.ts`.
 *
 * Por páginas de `FILAS_POR_PAGINA`: PostgREST corta en 1000 filas sin avisar y
 * `.limit()` no lo levanta, así que una tabla larga (actividades, sesiones)
 * saldría recortada en silencio. Las RPC igual (aplausos, comentarios,
 * insignias): se piden con `.order()` + `.range()` en bucle hasta que llega
 * una página incompleta.
 */
import "server-only";

import type { SupabaseClient, User } from "@supabase/supabase-js";

import type { Athlete } from "@/lib/auth";
import {
  FILAS_POR_PAGINA,
  SECCIONES_DE_MIS_DATOS,
  componerMisDatos,
  type LecturaDeSeccion,
  type MisDatos,
  type SeccionDeMisDatos,
} from "@/lib/rgpd/mis-datos";

/** Tope de páginas por tabla (50.000 filas): una descarga no puede quedarse colgada. */
const PAGINAS_MAXIMAS = 50;

const motivo = (e: { code?: string; message: string }) => `No se ha podido leer (${e.code || e.message}).`;

async function leerSeccion(
  supabase: SupabaseClient,
  s: SeccionDeMisDatos,
  athleteId: string,
  fichas: () => Promise<string[]>,
): Promise<LecturaDeSeccion> {
  const nombre = s.rpc ?? s.tabla;
  const columnas = s.orden === null ? [] : typeof s.orden === "string" ? [s.orden] : [...s.orden];
  const todasLasFichas = !s.rpc && s.filtro === "athlete_ids" ? await fichas() : [];

  /** Una página nueva de la consulta (tabla o RPC), ya ordenada. */
  const consulta = () => {
    if (s.rpc) {
      let q = s.rpcArgs === "propias" ? supabase.rpc(s.rpc) : supabase.rpc(s.rpc, { p_athlete_id: athleteId });
      for (const c of columnas) q = q.order(c, { ascending: true });
      return q;
    }
    let q = supabase.from(s.tabla).select("*");
    if (s.filtro === "athlete_id") q = q.eq("athlete_id", athleteId);
    else if (s.filtro === "athlete_ids") q = q.in("athlete_id", todasLasFichas);
    for (const c of columnas) q = q.order(c, { ascending: true });
    return q;
  };

  const filas: Record<string, unknown>[] = [];
  for (let pagina = 0; pagina < PAGINAS_MAXIMAS; pagina++) {
    const desde = pagina * FILAS_POR_PAGINA;
    const { data, error } = await consulta().range(desde, desde + FILAS_POR_PAGINA - 1);
    if (error) {
      console.error("[mis-datos]", nombre, error.code, error.message);
      return { error: motivo(error) };
    }
    const lote = (Array.isArray(data) ? data : data ? [data] : []) as unknown as Record<string, unknown>[];
    filas.push(...lote);
    if (lote.length < FILAS_POR_PAGINA) return { filas };
    if (columnas.length === 0) return { filas, llena: true };
  }
  return { filas, llena: true };
}

export async function leerMisDatos(
  supabase: SupabaseClient,
  athlete: Athlete,
  user: User,
  ahora: Date,
): Promise<MisDatos> {
  // Todas sus fichas (normalmente una): la de la sesión y las que devuelve
  // `grupo_mis_ajustes`. Se pide una vez y la comparten las secciones que la usan.
  // Si la RPC falla, el error ya lo cuenta su propia sección (`grupo_ajustes`).
  let fichasPedidas: Promise<string[]> | null = null;
  const fichas = () =>
    (fichasPedidas ??= (async () => {
      const ids = new Set<string>([athlete.id]);
      const { data } = await supabase.rpc("grupo_mis_ajustes");
      for (const f of (data ?? []) as { athlete_id?: string }[]) if (f.athlete_id) ids.add(f.athlete_id);
      return [...ids];
    })());

  const [lecturas, consentimientos] = await Promise.all([
    Promise.all(
      SECCIONES_DE_MIS_DATOS.map(
        async (s) => [s.clave, await leerSeccion(supabase, s, athlete.id, fichas)] as const,
      ),
    ),
    (async (): Promise<LecturaDeSeccion> => {
      const { data, error } = await supabase.rpc("rgpd_mis_consentimientos");
      if (error) {
        console.error("[mis-datos] consentimientos", error.code, error.message);
        return { error: motivo(error) };
      }
      return { filas: (data ?? []) as Record<string, unknown>[] };
    })(),
  ]);

  return componerMisDatos({
    generadoEn: ahora,
    cuenta: {
      email: user.email ?? null,
      creada_en: user.created_at ?? null,
      ultimo_acceso: user.last_sign_in_at ?? null,
    },
    ficha: athlete as unknown as Record<string, unknown>,
    lecturas: Object.fromEntries(lecturas),
    consentimientos,
  });
}
