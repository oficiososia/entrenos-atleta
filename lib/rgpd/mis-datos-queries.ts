/**
 * Lee «mis datos» con la SESIÓN del atleta: cada tabla pasa por su RLS, así que
 * solo sale lo suyo; las que solo lee el entrenador, por
 * `rgpd_mis_datos_privados` (migración 20261110110000), que filtra por
 * `auth.uid()`. Qué tablas y cómo se escribe el fichero lo decide
 * `lib/rgpd/mis-datos.ts` (puro); esto solo lee. Lo llama
 * `app/api/mis-datos/route.ts`, que lo manda en streaming.
 *
 * Cuidado con la base (plan Nano, aviso de presupuesto de disco):
 *   · Por PÁGINAS (`.range()` con orden estable): PostgREST corta en 1000 filas
 *     sin avisar y `.limit()` no lo levanta. Las tablas pesadas (series de las
 *     actividades) con páginas pequeñas (`pagina` de cada sección).
 *   · UNA consulta a la vez: las secciones se leen en serie, cuando el
 *     streaming pide la siguiente; nada en paralelo, nada acumulado en memoria.
 */
import "server-only";

import type { SupabaseClient, User } from "@supabase/supabase-js";

import type { Athlete } from "@/lib/auth";
import { esChatSinActivar } from "@/lib/grupo-chat/contrato";
import {
  FILAS_POR_PAGINA,
  SEGUNDOS_ENLACE_FICHERO,
  motivoDeError,
  type FicheroDescargable,
  type FinDeSeccion,
  type FuenteDeMisDatos,
  type SeccionDeMisDatos,
} from "@/lib/rgpd/mis-datos";

/** Tope de páginas por sección: una descarga no puede quedarse colgada. */
const PAGINAS_MAXIMAS = 200;

/** Rutas por llamada a `createSignedUrls`. */
const RUTAS_POR_FIRMA = 100;

type Fila = Record<string, unknown>;

export async function* paginasDeSeccion(
  supabase: SupabaseClient,
  s: SeccionDeMisDatos,
  athleteId: string,
  fichas: () => Promise<string[]>,
): AsyncGenerator<Fila[], FinDeSeccion> {
  const nombre = s.privada ? `rgpd_mis_datos_privados(${s.tabla})` : (s.rpc ?? s.tabla);
  const porPagina = Math.min(s.pagina ?? FILAS_POR_PAGINA, FILAS_POR_PAGINA);
  const columnas = s.orden === null ? [] : typeof s.orden === "string" ? [s.orden] : [...s.orden];
  const todasLasFichas = !s.rpc && (s.filtro === "athlete_ids" || s.filtro === "autor_athlete_ids") ? await fichas() : [];

  /** Una página de la consulta (tabla, RPC o tabla privada), ya ordenada. */
  const pagina = (desde: number) => {
    if (s.privada) {
      // La RPC ordena y corta ella misma (orden estable dentro de la función).
      return supabase.rpc("rgpd_mis_datos_privados", { p_tabla: s.tabla, p_desde: desde, p_cuantas: porPagina });
    }
    if (s.rpc) {
      let q = s.rpcArgs === "propias" ? supabase.rpc(s.rpc) : supabase.rpc(s.rpc, { p_athlete_id: athleteId });
      for (const c of columnas) q = q.order(c, { ascending: true });
      return q.range(desde, desde + porPagina - 1);
    }
    let q = supabase.from(s.tabla).select("*");
    if (s.filtro === "athlete_id") q = q.eq("athlete_id", athleteId);
    else if (s.filtro === "athlete_ids") q = q.in("athlete_id", todasLasFichas);
    else if (s.filtro === "autor_athlete_ids") q = q.in("autor_athlete_id", todasLasFichas);
    for (const c of columnas) q = q.order(c, { ascending: true });
    return q.range(desde, desde + porPagina - 1);
  };

  // Las privadas paginan en la función: siempre se puede pedir la siguiente.
  const paginable = s.privada === true || columnas.length > 0;

  for (let n = 0; n < PAGINAS_MAXIMAS; n++) {
    const { data, error } = await pagina(n * porPagina);
    if (error) {
      // Sin la tabla no hay nada suyo que dar (ver `puedeNoExistir`).
      if (s.puedeNoExistir && esChatSinActivar(error)) return {};
      console.error("[mis-datos]", nombre, error.code, error.message);
      return { error: motivoDeError(error) };
    }
    const lote = (Array.isArray(data) ? data : data ? [data] : []) as unknown as Fila[];
    if (lote.length > 0) yield lote;
    if (lote.length < porPagina) return {};
    if (!paginable) return { llena: true };
  }
  return { llena: true };
}

/** Sus ficheros: su foto, los adjuntos del chat y sus fotos del chat del grupo, con enlace firmado de 24 h. */
async function ficherosConEnlace(
  supabase: SupabaseClient,
  athlete: Athlete,
): Promise<{ ficheros: FicheroDescargable[]; error?: string }> {
  const porBucket = new Map<string, string[]>();
  const anadir = (bucket: string, ruta: string) => {
    const l = porBucket.get(bucket) ?? [];
    if (!l.includes(ruta)) l.push(ruta);
    porBucket.set(bucket, l);
  };
  const foto = (athlete as unknown as { photo_path?: string | null }).photo_path;
  if (foto) anadir("athlete-photos", foto);

  let error: string | undefined;
  for (let n = 0; n < PAGINAS_MAXIMAS; n++) {
    const desde = n * FILAS_POR_PAGINA;
    const { data, error: e } = await supabase
      .from("coach_athlete_messages")
      .select("id, attachment_path")
      .eq("athlete_id", athlete.id)
      .not("attachment_path", "is", null)
      .order("id", { ascending: true })
      .range(desde, desde + FILAS_POR_PAGINA - 1);
    if (e) {
      console.error("[mis-datos] adjuntos", e.code, e.message);
      error = motivoDeError(e);
      break;
    }
    const filas = (data ?? []) as { attachment_path: string | null }[];
    for (const f of filas) if (f.attachment_path) anadir("chat-adjuntos", f.attachment_path);
    if (filas.length < FILAS_POR_PAGINA) break;
  }

  // Sus fotos del chat del grupo (lo que escribió él; sin la migración del chat, la tabla no existe y no hay nada).
  {
    const { data, error: e } = await supabase
      .from("grupo_chat_mensajes")
      .select("adjunto_path")
      .eq("autor_athlete_id", athlete.id)
      .not("adjunto_path", "is", null)
      .order("creado_en", { ascending: true })
      .range(0, FILAS_POR_PAGINA - 1);
    if (e && !/does not exist|could not find/i.test(e.message ?? "")) {
      console.error("[mis-datos] fotos del grupo", e.code, e.message);
      error = error ?? motivoDeError(e);
    }
    for (const f of (data ?? []) as { adjunto_path: string | null }[]) if (f.adjunto_path) anadir("grupo-adjuntos", f.adjunto_path);
  }

  const ficheros: FicheroDescargable[] = [];
  for (const [bucket, rutas] of porBucket) {
    for (let i = 0; i < rutas.length; i += RUTAS_POR_FIRMA) {
      const trozo = rutas.slice(i, i + RUTAS_POR_FIRMA);
      const { data, error: e } = await supabase.storage.from(bucket).createSignedUrls(trozo, SEGUNDOS_ENLACE_FICHERO);
      if (e) console.error("[mis-datos] firma", bucket, e.message);
      const firmadas = new Map((data ?? []).map((d) => [d.path, d.signedUrl] as const));
      for (const ruta of trozo) {
        const enlace = firmadas.get(ruta) ?? null;
        ficheros.push(
          enlace
            ? { bucket, ruta, enlace }
            : { bucket, ruta, enlace: null, motivo: "No se ha podido firmar el enlace (puede que el fichero ya no exista)." },
        );
      }
    }
  }
  return error ? { ficheros, error } : { ficheros };
}

export function fuenteDeMisDatos(
  supabase: SupabaseClient,
  athlete: Athlete,
  user: User,
  ahora: Date,
): FuenteDeMisDatos {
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

  return {
    generadoEn: ahora,
    cuenta: {
      email: user.email ?? null,
      creada_en: user.created_at ?? null,
      ultimo_acceso: user.last_sign_in_at ?? null,
    },
    ficha: athlete as unknown as Fila,
    async consentimientosDelAlta() {
      const { data, error } = await supabase.rpc("rgpd_mis_consentimientos");
      if (error) {
        console.error("[mis-datos] consentimientos", error.code, error.message);
        return { error: motivoDeError(error) };
      }
      return { filas: (data ?? []) as Fila[] };
    },
    paginas: (s) => paginasDeSeccion(supabase, s, athlete.id, fichas),
    ficheros: () => ficherosConEnlace(supabase, athlete),
  };
}
