/**
 * LOS PICOS PRECALCULADOS — la capa que evita leer, en CADA visita a
 * /analitica, todo el histórico del atleta con sus streams.
 *
 * Las curvas solo cambian cuando entra una actividad nueva (o pasa el día: el
 * «90 días» se mueve). Se calculan y se guardan en `athlete_picos` (migración
 * 20261108170000, `entrenos-online/supabase/migrations`, APLICADA): una fila
 * pequeña por atleta con una CLAVE de invalidación que la base calcula barato
 * (`fn_picos_estado`: nº de filas y marcas de fecha, nunca los streams).
 *
 * LA PETICIÓN NUNCA CALCULA (23-dic-2026). Hasta hoy, con la clave caducada se
 * recalculaba DENTRO de la petición: con 499 actividades y 59 MB de streams la
 * lectura vencía el `statement_timeout` y las dos tarjetas se quedaban en el
 * esqueleto. Ahora:
 *
 *   1. Se pide el estado (UN viaje, ~4 ms) con un tope de tiempo (`limiteMs`).
 *   2. Si lo guardado es vigente, se devuelve. Fin.
 *   3. Si no, se lanza el recálculo EN SEGUNDO PLANO (`diferir`: `after` de
 *      next/server, que corre cuando la respuesta ya ha salido), salvo que
 *      alguien lo esté haciendo ya. El cerrojo es `calculando_desde`
 *      (`fn_picos_reservar`: atómico, caduca a los 45 s) y, dentro de la misma
 *      instancia, `enCurso`. Al terminar se guarda (`fn_picos_guardar`), y si
 *      falla se suelta el cerrojo (payload null).
 *   4. Y se responde YA: lo guardado aunque sea viejo (`vigente: false`, la
 *      pantalla dice de cuándo es), o `calculando` si aún no hay nada.
 *
 * Sin la migración (la función no existe) o sin `rpc` (un cliente de pruebas),
 * no hay dónde guardar: se calcula aquí, pero con el mismo tope de tiempo.
 * Cualquier otro fallo del estado es `error` (la pantalla ofrece «Reintentar»).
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

export type ResultadoDePicos<T> =
  /** `vigente: false` = lo guardado es de antes y se está poniendo al día en segundo plano. */
  | { estado: "listo"; valor: T; vigente: boolean }
  /** No hay nada guardado todavía y se está calculando en segundo plano. */
  | { estado: "calculando" }
  | { estado: "error"; error: string };

export interface OpcionesDePicos<T> {
  /** Lo que se mezcla en la clave: la versión del cálculo y el día (`v1|2026-11-09`). */
  extra: string;
  /** El cálculo (lee el histórico). `null` = falló (no se guarda). */
  calcular: () => Promise<T | null>;
  /** ¿Lo guardado tiene la forma que espera esta versión del código? */
  esValido: (x: unknown) => x is T;
  /**
   * Cómo lanzar el recálculo para que NO vaya dentro de la petición: la página
   * pasa `after` (next/server). Sin él, se lanza sin esperarlo (pruebas, scripts).
   */
  diferir?: (tarea: () => Promise<unknown>) => void;
  /** Tope de lo que la petición espera a la base (por defecto `LIMITE_DE_LECTURA_MS`). */
  limiteMs?: number;
}

/** Lo más que la petición espera por los picos: después, «no se pudieron leer» y «Reintentar». */
export const LIMITE_DE_LECTURA_MS = 6_000;

const VENCIDO = Symbol("vencido");

/** `p`, o `VENCIDO` si tarda más de `ms` (si `p` rechaza, rechaza igual). */
export async function conLimite<R>(p: PromiseLike<R>, ms: number): Promise<R | typeof VENCIDO> {
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const vence = new Promise<typeof VENCIDO>((ok) => {
    reloj = setTimeout(() => ok(VENCIDO), ms);
  });
  try {
    return await Promise.race([Promise.resolve(p), vence]);
  } finally {
    clearTimeout(reloj);
  }
}

/** Atletas cuyo recálculo está en marcha en ESTA instancia (el cerrojo de la base cubre las demás). */
const enCurso = new Set<string>();

/** Los tests. */
export function vaciarRecalculosEnCurso(): void {
  enCurso.clear();
}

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

type Pedido = { tipo: "estado"; estado: Estado } | { tipo: "sinFuncion" } | { tipo: "error"; error: string };

async function pedirEstado(rpc: ClienteConRpc, athleteId: string, extra: string, limiteMs: number): Promise<Pedido> {
  try {
    const r = await conLimite(rpc.rpc("fn_picos_estado", { p_athlete_id: athleteId, p_extra: extra }), limiteMs);
    if (r === VENCIDO) {
      console.warn("[picos-persistidos] estado: más de", limiteMs, "ms");
      return { tipo: "error", error: "La lectura de las curvas tardó demasiado" };
    }
    if (r.error) {
      if (faltaLaFuncion(r.error)) return { tipo: "sinFuncion" };
      console.warn("[picos-persistidos] estado:", r.error.message);
      return { tipo: "error", error: r.error.message ?? "fn_picos_estado" };
    }
    const estado = leerEstado(r.data);
    // `null` = el atleta no es de quien pregunta (la función lo comprueba).
    return estado ? { tipo: "estado", estado } : { tipo: "error", error: "Sin acceso a las curvas" };
  } catch (e) {
    console.warn("[picos-persistidos] estado:", e instanceof Error ? e.message : e);
    return { tipo: "error", error: e instanceof Error ? e.message : String(e) };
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
 * El recálculo en segundo plano: reserva (si otro ya lo tiene, nada), calcula
 * y guarda; si el cálculo falla o lanza, suelta la reserva. Nunca rechaza.
 */
async function recalcular<T>(cli: ClienteConRpc, athleteId: string, clave: string, calcular: () => Promise<T | null>): Promise<void> {
  if (enCurso.has(athleteId)) return;
  enCurso.add(athleteId);
  try {
    const mia = await llamar<boolean>(cli, "fn_picos_reservar", { p_athlete_id: athleteId });
    if (mia !== true) return;
    let valor: T | null = null;
    try {
      valor = await calcular();
    } catch (e) {
      console.error("[picos-persistidos] recálculo:", e instanceof Error ? e.message : e);
    }
    await llamar(cli, "fn_picos_guardar", { p_athlete_id: athleteId, p_clave: clave, p_payload: valor });
  } finally {
    enCurso.delete(athleteId);
  }
}

/** Sin dónde guardar: se calcula aquí, con tope. */
async function calcularAqui<T>(o: OpcionesDePicos<T>, limiteMs: number): Promise<ResultadoDePicos<T>> {
  try {
    const r = await conLimite(o.calcular(), limiteMs);
    if (r === VENCIDO) return { estado: "error", error: "El cálculo de las curvas tardó demasiado" };
    return r == null ? { estado: "error", error: "No se pudieron leer los picos" } : { estado: "listo", valor: r, vigente: true };
  } catch (e) {
    return { estado: "error", error: e instanceof Error ? e.message : String(e) };
  }
}

/**
 * Los picos del atleta, SIN calcular dentro de la petición (si hay dónde
 * guardar): lo guardado vigente, lo guardado viejo mientras se pone al día, o
 * «calculando» la primera vez. Nunca rechaza ni espera más de `limiteMs`.
 */
export async function picosPersistidos<T>(
  supabase: SupabaseClient,
  athleteId: string,
  o: OpcionesDePicos<T>,
): Promise<ResultadoDePicos<T>> {
  const limiteMs = o.limiteMs ?? LIMITE_DE_LECTURA_MS;
  const rpc = supabase as unknown as Partial<ClienteConRpc>;
  if (typeof rpc.rpc !== "function") return calcularAqui(o, limiteMs);
  const cli = rpc as ClienteConRpc;

  const pedido = await pedirEstado(cli, athleteId, o.extra, limiteMs);
  if (pedido.tipo === "sinFuncion") return calcularAqui(o, limiteMs);
  if (pedido.tipo === "error") return { estado: "error", error: pedido.error };
  const { estado } = pedido;

  const guardado = o.esValido(estado.payload) ? estado.payload : null;
  if (guardado && estado.guardada === estado.clave) return { estado: "listo", valor: guardado, vigente: true };

  if (!estado.calculando && !enCurso.has(athleteId)) {
    const tarea = () => recalcular(cli, athleteId, estado.clave, o.calcular);
    if (o.diferir) o.diferir(tarea);
    else void tarea();
  }

  return guardado ? { estado: "listo", valor: guardado, vigente: false } : { estado: "calculando" };
}
