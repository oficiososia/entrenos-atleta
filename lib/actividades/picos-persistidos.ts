/**
 * LOS PICOS PRECALCULADOS — la capa que evita leer, en CADA visita a
 * /analitica, todo el histórico del atleta con sus streams (~2.100 bloques de
 * disco y ~920 ms de base para el atleta más pesado; con la computación NANO
 * del plan FREE de Supabase era lo que gastaba el Disk IO Budget).
 *
 * Las curvas solo cambian cuando entra una actividad nueva (o pasa el día: el
 * «90 días» se mueve). Así que se calculan UNA vez y se guardan en
 * `athlete_picos` (migración 20261108170000, `entrenos-online/supabase/migrations`):
 * una fila pequeña por atleta con una CLAVE de invalidación que la base calcula
 * barato (`fn_picos_estado`: nº de filas y marcas de fecha, nunca los streams).
 *
 *   1. Se pide el estado (UN viaje, ~4 ms): la clave de ahora y lo guardado.
 *   2. Si la clave coincide, se devuelve lo guardado. Fin: sin streams.
 *   3. Si no, se RESERVA el recálculo (`fn_picos_reservar`, atómica, caduca a
 *      los 45 s). Quien la consigue calcula (la lectura pesada de siempre) y
 *      guarda (`fn_picos_guardar`). Quien no, sirve lo guardado aunque esté
 *      un poco viejo, o —si aún no hay nada— espera unos segundos a que el
 *      otro termine y, si no llega, calcula sin guardar.
 *
 * Sin la migración aplicada (la función no existe) o ante cualquier fallo de
 * esta capa, se calcula como antes: este módulo nunca hace peor la pantalla.
 *
 * Sin `server-only`: no crea cliente, lo recibe (así se prueba). Lo llama
 * `lib/actividades/cached-queries.ts`.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

/** Lo que usa este módulo de `supabase.rpc` (los genéricos de supabase-js se pierden con funciones fuera de `database.types.ts`). */
interface ClienteConRpc {
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message?: string; code?: string } | null }>;
}

interface Estado {
  clave: string;
  guardada: string | null;
  payload: unknown;
  calculando: boolean;
}

export interface OpcionesDePicos<T> {
  /** Lo que se mezcla en la clave: la versión del cálculo y el día (`v1|2026-11-09`). */
  extra: string;
  /** El cálculo pesado (lee el histórico con streams). `null` = falló (no se guarda). */
  calcular: () => Promise<T | null>;
  /** ¿Lo guardado tiene la forma que espera esta versión del código? */
  esValido: (x: unknown) => x is T;
  /** Cuántas veces mirar si otro termina cuando no hay nada guardado (por defecto 4). */
  intentosDeEspera?: number;
  /** Pausa entre intentos (por defecto 1500 ms). */
  pausaMs?: number;
}

const dormir = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** `42883` función inexistente (Postgres) y `PGRST202` (caché de PostgREST): la migración no está. */
function faltaLaFuncion(e: { code?: string } | null): boolean {
  return e?.code === "42883" || e?.code === "PGRST202";
}

function leerEstado(data: unknown): Estado | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  if (typeof d.clave !== "string") return null;
  return {
    clave: d.clave,
    guardada: typeof d.guardada === "string" ? d.guardada : null,
    payload: d.payload ?? null,
    calculando: d.calculando === true,
  };
}

async function pedirEstado(rpc: ClienteConRpc, athleteId: string, extra: string): Promise<Estado | null> {
  try {
    const { data, error } = await rpc.rpc("fn_picos_estado", { p_athlete_id: athleteId, p_extra: extra });
    if (error) {
      if (!faltaLaFuncion(error)) console.warn("[picos-persistidos] estado:", error.message);
      return null;
    }
    return leerEstado(data);
  } catch (e) {
    console.warn("[picos-persistidos] estado:", e instanceof Error ? e.message : e);
    return null;
  }
}

async function llamar<R>(rpc: ClienteConRpc, fn: string, args: Record<string, unknown>): Promise<R | null> {
  try {
    const { data, error } = await rpc.rpc(fn, args);
    if (error) {
      console.warn(`[picos-persistidos] ${fn}:`, error.message);
      return null;
    }
    return data as R;
  } catch (e) {
    console.warn(`[picos-persistidos] ${fn}:`, e instanceof Error ? e.message : e);
    return null;
  }
}

/**
 * Los picos del atleta: lo guardado si sigue vigente; si no, se recalcula UNA
 * vez (y se guarda). `null` = no se pudieron calcular (quien llama lo dice, no
 * pinta curvas vacías).
 */
export async function picosPersistidos<T>(
  supabase: SupabaseClient,
  athleteId: string,
  o: OpcionesDePicos<T>,
): Promise<T | null> {
  const rpc = supabase as unknown as Partial<ClienteConRpc>;
  // Sin `rpc` (un cliente de pruebas) o sin la migración: como antes.
  if (typeof rpc.rpc !== "function") return o.calcular();
  const cli = rpc as ClienteConRpc;

  const estado = await pedirEstado(cli, athleteId, o.extra);
  if (!estado) return o.calcular();

  if (estado.guardada === estado.clave && o.esValido(estado.payload)) return estado.payload;

  const guardadoViejo = o.esValido(estado.payload) ? estado.payload : null;

  const reservada = await llamar<boolean>(cli, "fn_picos_reservar", { p_athlete_id: athleteId });
  if (reservada === true) {
    let calculado: T | null = null;
    try {
      calculado = await o.calcular();
    } finally {
      // Suelta la reserva si no hay nada que guardar (fallo o excepción).
      if (calculado == null) await llamar(cli, "fn_picos_guardar", { p_athlete_id: athleteId, p_clave: estado.clave, p_payload: null });
    }
    if (calculado != null) {
      await llamar(cli, "fn_picos_guardar", { p_athlete_id: athleteId, p_clave: estado.clave, p_payload: calculado });
    }
    return calculado;
  }

  // Otro lo está calculando (o no se pudo reservar). Lo guardado, aunque viejo, vale hoy.
  if (guardadoViejo) return guardadoViejo;

  // Aún no hay nada: esperar a que el otro termine.
  const intentos = o.intentosDeEspera ?? 4;
  for (let i = 0; i < intentos; i++) {
    await dormir(o.pausaMs ?? 1500);
    const e = await pedirEstado(cli, athleteId, o.extra);
    if (e && o.esValido(e.payload) && (e.guardada === e.clave || !e.calculando)) return e.payload;
    if (e && !e.calculando) break; // el otro cayó: se calcula aquí
  }
  return o.calcular();
}
