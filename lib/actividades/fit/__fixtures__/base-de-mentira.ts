/**
 * Un Supabase en memoria para las pruebas de la subida: lo justo de PostgREST
 * (select con `alias:col->clave`, eq/gte/lte/in/limit, maybeSingle, insert,
 * upsert, update, delete y rpc) y lo que la base hace sola: la clave única, el
 * borrado en cascada y el emparejado con la sesión del día al insertar.
 */
import { sportToDiscipline } from "../../discipline";

export type Fila = Record<string, unknown>;
type Tablas = Record<
  "intervals_activities" | "intervals_activity_details" | "actividad_trazas" | "workout_assignments" | "athletes",
  Fila[]
>;
type Tabla = keyof Tablas;
type Op = "insert" | "upsert" | "update" | "delete";
type Error_ = { code?: string; message: string } | null;
type Rpc = (args: Fila) => { data: unknown; error: Error_ };

const CLAVE: Record<Tabla, string> = {
  intervals_activities: "id",
  intervals_activity_details: "activity_id",
  actividad_trazas: "actividad_id",
  workout_assignments: "id",
  athletes: "id",
};

/** `alias:col->0`, `col->clave`… → el valor. Una columna normal, tal cual. */
function leerColumna(f: Fila, sel: string): [string, unknown] {
  const [alias, ruta] = sel.includes(":") ? sel.split(":") : [sel, sel];
  const [col, ...pasos] = ruta.split(/->>?/);
  let v: unknown = f[col];
  for (const p of pasos) v = v == null ? null : ((v as Record<string, unknown>)[p] ?? null);
  return [alias, v ?? null];
}

export function baseDeMentira(inicial: Partial<Tablas>) {
  const t: Tablas = { intervals_activities: [], intervals_activity_details: [], actividad_trazas: [], workout_assignments: [], athletes: [], ...inicial };
  const hechas: Array<{ tabla: Tabla; op: Op; valor: Fila }> = [];
  const rpc: Record<string, Rpc> = {};
  let falla: { tabla: Tabla; op: Op } | null = null;
  let oculta: string | null = null;
  const fallo = (tabla: Tabla, op: Op): Error_ => (falla?.tabla === tabla && falla.op === op ? { code: "XX000", message: "fallo de prueba" } : null);

  function casar(f: Fila) {
    if (f.matched_assignment_id || f.manual_pair) return;
    const d = sportToDiscipline(f.type as string);
    const dia = String(f.start_date_local).slice(0, 10);
    const s = t.workout_assignments.find(
      (w) => w.athlete_id === f.athlete_id && w.scheduled_date === dia && (w.workout_sessions as { disciplines: { code: string } }).disciplines.code === d,
    );
    if (s && !t.intervals_activities.some((x) => x.matched_assignment_id === s.id)) f.matched_assignment_id = s.id;
  }

  function consulta(tabla: Tabla, op: Op | null, valor: Fila = {}) {
    const filtros: Array<(f: Fila) => boolean> = [];
    let columnas = "";
    let tope = Infinity;
    function ejecutar(): { data: Fila[]; error: Error_ } {
      const filas = t[tabla].filter((f) => f[CLAVE[tabla]] !== oculta && filtros.every((p) => p(f))).slice(0, tope);
      if (op == null) {
        if (tabla === "intervals_activities") oculta = null;
        // Con embebidos (`workouts ( … )`) se da la fila entera.
        if (columnas.includes("(") || !columnas) return { data: structuredClone(filas), error: null };
        return { data: filas.map((f) => Object.fromEntries(columnas.split(",").map((c) => leerColumna(f, c.trim())))), error: null };
      }
      const error = fallo(tabla, op);
      if (error) return { data: [], error };
      hechas.push({ tabla, op, valor });
      if (op === "update") for (const f of filas) Object.assign(f, valor);
      if (op === "delete") {
        const ids = new Set(filas.map((f) => f[CLAVE[tabla]]));
        t[tabla] = t[tabla].filter((f) => !ids.has(f[CLAVE[tabla]]));
        if (tabla === "intervals_activities") t.intervals_activity_details = t.intervals_activity_details.filter((d) => !ids.has(d.activity_id));
      }
      return { data: filas, error: null };
    }
    const q = {
      select: (c = "") => ((columnas = c), q),
      eq: (c: string, v: unknown) => {
        // El dueño de una sesión va por el embebido del plan (`microcycles.….athlete_id`).
        const col = c.split(".").at(-1)!;
        return filtros.push((f) => f[col] === v), q;
      },
      gte: (c: string, v: string) => (filtros.push((f) => Date.parse(String(f[c])) >= Date.parse(v)), q),
      lte: (c: string, v: string) => (filtros.push((f) => Date.parse(String(f[c])) <= Date.parse(v)), q),
      in: (c: string, v: unknown[]) => (filtros.push((f) => v.includes(f[c])), q),
      limit: (n: number) => ((tope = n), q),
      maybeSingle: async () => {
        const r = ejecutar();
        return { data: r.data[0] ?? null, error: r.error };
      },
      then: <R>(ok: (r: { data: Fila[]; error: Error_ }) => R) => Promise.resolve(ejecutar()).then(ok),
    };
    return q;
  }

  const cliente = {
    from: (tabla: Tabla) => ({
      select: (c: string) => consulta(tabla, null).select(c),
      update: (v: Fila) => consulta(tabla, "update", v),
      delete: () => consulta(tabla, "delete"),
      insert: async (fila: Fila) => {
        const error = fallo(tabla, "insert");
        if (error) return { error };
        if (t[tabla].some((f) => f[CLAVE[tabla]] === fila[CLAVE[tabla]])) return { error: { code: "23505", message: "duplicate key" } };
        hechas.push({ tabla, op: "insert", valor: fila });
        const nueva: Fila = { manual_pair: false, matched_assignment_id: null, ...structuredClone(fila) };
        if (typeof fila.start_date_local === "string") nueva.start_date_local = `${fila.start_date_local}+00:00`;
        if (tabla === "intervals_activities") casar(nueva);
        t[tabla].push(nueva);
        return { error: null };
      },
      upsert: async (fila: Fila) => {
        const error = fallo(tabla, "upsert");
        if (error) return { error };
        hechas.push({ tabla, op: "upsert", valor: fila });
        const previa = t[tabla].find((f) => f[CLAVE[tabla]] === fila[CLAVE[tabla]]);
        if (previa) Object.assign(previa, structuredClone(fila));
        else t[tabla].push(structuredClone(fila));
        return { error: null };
      },
    }),
    rpc: async (fn: string, args: Fila) => rpc[fn]?.(args) ?? { data: null, error: { code: "PGRST202", message: "no existe" } },
  };

  return {
    t,
    rpc,
    cliente: cliente as never,
    escrituras: (op?: Op) => hechas.filter((h) => !op || h.op === op),
    fallar: (tabla: Tabla, op: Op) => void (falla = { tabla, op }),
    arreglar: () => void (falla = null),
    /** La primera lectura de actividades no ve esta fila: como si otra petición la escribiera justo después. */
    noVerEnLaPrimeraLectura: (id: string) => void (oculta = id),
  };
}

export type BaseDeMentira = ReturnType<typeof baseDeMentira>;
