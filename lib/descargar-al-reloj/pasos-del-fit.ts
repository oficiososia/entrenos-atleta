/**
 * pasos-del-fit.ts — El árbol de pasos del entreno (`lib/workouts/structure.ts`,
 * el MISMO que pintan «La sesión, paso a paso» y la previsualización) puesto
 * en la lista plana que pide un fichero .FIT de entreno. PURO: sin la librería
 * de Garmin, que solo entra al escribir los bytes (`fit.ts`).
 *
 * Cómo se aplana (FIT no tiene árbol: tiene pasos y «repite desde el paso N»):
 *
 *  · `interval` → un paso por tiempo o por distancia, con su objetivo;
 *  · `rest` por tiempo → descanso por tiempo; por DISTANCIA (el «R=200Z1» del
 *    nado, que se nada suave) → recuperación por distancia con su ritmo; SIN
 *    medida (el «R': la bajada») → descanso abierto: se pasa con el botón de
 *    vuelta, que es lo que dura;
 *  · `ramp` → un paso (FIT no tiene rampas) con el rango que va del inicio al
 *    final, y «Z1→Z3» en el nombre;
 *  · `repeat` → sus pasos y un paso «repite desde N, × veces». Una repetición
 *    DENTRO de otra se despliega en línea: el formato las admite anidadas pero
 *    no hay forma de comprobar aquí qué relojes las siguen, y desplegada dice
 *    exactamente lo mismo.
 *
 * Lo que el árbol trae como texto (el «cuesta 5 %», la nota, el estilo, el
 * material, la salida «c/1'45») va a las notas del paso: el reloj no lo mide,
 * pero el atleta lo lee.
 */
import type { Step, SwimEquipment, Target } from "@/lib/workouts/structure";
import type { DisciplineKind } from "@/lib/zones";

import { objetivoDe, unirObjetivos, type Objetivo, type UmbralesDelReloj } from "./objetivos";

export type DuracionFit =
  | { tipo: "tiempo"; s: number }
  | { tipo: "distancia"; m: number }
  | { tipo: "abierto" }
  /** Repite los pasos desde `desdePaso` (índice) hasta este, `veces` en total. */
  | { tipo: "repetir"; desdePaso: number; veces: number };

export type IntensidadFit = "active" | "rest" | "recovery";

export type EquipoFit = "swimFins" | "swimKickboard" | "swimPaddles" | "swimPullBuoy" | "swimSnorkel";

export interface PasoFit {
  nombre: string;
  notas: string | null;
  duracion: DuracionFit;
  objetivo: Objetivo;
  intensidad: IntensidadFit;
  equipo: EquipoFit | null;
}

const EQUIPO: Partial<Record<SwimEquipment, EquipoFit>> = {
  aletas: "swimFins",
  tabla: "swimKickboard",
  palas: "swimPaddles",
  pull_buoy: "swimPullBuoy",
  snorkel: "swimSnorkel",
};

const NOMBRE_EQUIPO: Record<SwimEquipment, string> = {
  palas: "palas",
  pull_buoy: "pull buoy",
  aletas: "aletas",
  tabla: "tabla",
  banda: "banda",
  snorkel: "tubo",
  paracaidas: "paracaídas",
};

function zona(t: Target | undefined): string | null {
  return t?.zone?.toUpperCase().match(/Z[1-8]/)?.[0] ?? null;
}

/** 105 → «1:45». */
export function mmss(s: number): string {
  const r = Math.round(s);
  return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, "0")}`;
}

function notasDe(p: Step, objetivo: Target | undefined): string | null {
  const partes: string[] = [];
  if (objetivo?.modifier) partes.push(objetivo.modifier);
  if (p.note) partes.push(p.note);
  if (p.stroke) partes.push(p.stroke);
  if (p.mode && p.mode !== "nado") partes.push(p.mode);
  for (const e of p.equipment ?? []) partes.push(NOMBRE_EQUIPO[e]);
  if (p.send_off_s) partes.push(`salida cada ${mmss(p.send_off_s)}`);
  const t = partes.join(" · ").trim();
  return t ? t : null;
}

function equipoDe(p: Step): EquipoFit | null {
  for (const e of p.equipment ?? []) {
    const f = EQUIPO[e];
    if (f) return f;
  }
  return null;
}

function duracionDe(p: Step): DuracionFit {
  if (p.duration_s && p.duration_s > 0) return { tipo: "tiempo", s: p.duration_s };
  if (p.distance_m && p.distance_m > 0) return { tipo: "distancia", m: p.distance_m };
  return { tipo: "abierto" };
}

/** Un paso que no es `repeat`, ya traducido. */
function hoja(p: Step, d: DisciplineKind, u: UmbralesDelReloj): PasoFit {
  if (p.type === "ramp") {
    const de = zona(p.ramp_from);
    const a = zona(p.ramp_to);
    return {
      nombre: de && a ? `${de}→${a}` : (a ?? de ?? "Progresivo"),
      notas: notasDe(p, p.ramp_to ?? p.ramp_from),
      duracion: duracionDe(p),
      objetivo: unirObjetivos(objetivoDe(p.ramp_from, d, u), objetivoDe(p.ramp_to, d, u)),
      intensidad: "active",
      equipo: equipoDe(p),
    };
  }
  const duracion = duracionDe(p);
  const z = zona(p.target);
  if (p.type === "rest") {
    // Por distancia se NADA (o corre) suave: es recuperación activa, con su ritmo.
    const activa = duracion.tipo === "distancia";
    return {
      nombre: activa && z ? `Suave ${z}` : "Recupera",
      notas: notasDe(p, p.target),
      duracion,
      objetivo: z ? objetivoDe(p.target, d, u) : { tipo: "abierto" },
      intensidad: activa ? "recovery" : "rest",
      equipo: equipoDe(p),
    };
  }
  return {
    nombre: z ?? "Trabajo",
    notas: notasDe(p, p.target),
    duracion,
    objetivo: objetivoDe(p.target, d, u),
    intensidad: "active",
    equipo: equipoDe(p),
  };
}

/** Despliega en línea (las repeticiones anidadas incluidas). */
function desplegar(pasos: readonly Step[], d: DisciplineKind, u: UmbralesDelReloj, out: PasoFit[]): void {
  for (const p of pasos) {
    if (p.type === "repeat") {
      for (let i = 0; i < (p.reps ?? 1); i++) desplegar(p.children ?? [], d, u, out);
    } else {
      out.push(hoja(p, d, u));
    }
  }
}

/** El árbol entero → la lista de pasos del .FIT, con las repeticiones de primer nivel. */
export function pasosDelFit(pasos: readonly Step[], d: DisciplineKind, u: UmbralesDelReloj): PasoFit[] {
  const out: PasoFit[] = [];
  for (const p of pasos) {
    if (p.type !== "repeat") {
      out.push(hoja(p, d, u));
      continue;
    }
    const veces = p.reps ?? 1;
    if (veces <= 1) {
      desplegar(p.children ?? [], d, u, out);
      continue;
    }
    const desde = out.length;
    desplegar(p.children ?? [], d, u, out);
    if (out.length === desde) continue;
    out.push({
      nombre: `${veces} veces`,
      notas: null,
      duracion: { tipo: "repetir", desdePaso: desde, veces },
      objetivo: { tipo: "abierto" },
      intensidad: "active",
      equipo: null,
    });
  }
  return out;
}
