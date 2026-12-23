/**
 * LOS PASOS DE UNA SESIÓN, PARA LA FICHA (23-dic-2026, dirección A · Ficha del
 * detalle). De la `structure` del entreno salen dos cosas que van de la mano:
 *
 *  · `filas`: la lista «Paso a paso» — cada paso con su nombre, su zona
 *    ESCRITA («Z4») y, si el atleta tiene umbral, su rango («275-290 W»); las
 *    repeticiones, agrupadas bajo «3 veces».
 *  · `perfil`: los bloques del dibujo, ya desplegados (una repetición × 3 son
 *    tres grupos de barras). Cada bloque sabe de QUÉ paso es (`paso`) y qué
 *    vuelta («2 de 3»), así al tocarlo se enseña su paso.
 *
 * Todo sale de lo que hay. Los pasos no tienen nombre en los datos, así que el
 * nombre se deduce como lo hace la casa (`lib/workouts/segmentar-sesion.ts`:
 * por POSICIÓN): lo suave del principio es el calentamiento, lo suave del
 * final la vuelta a la calma, un `rest` es la recuperación y lo demás dice su
 * intensidad en llano. La cifra exacta la lleva siempre la zona de al lado.
 *
 * Puro: sin React y sin base de datos (`pasos.test.ts`).
 */
import { zoneHeight } from "@/lib/workouts/profile";
import type { Step, Target, WorkoutStructure } from "@/lib/workouts/structure";

/** Cada zona en su ritmo o vatios («Z4» → «275–290 W»), o nada sin umbral. */
export type RangosDeZona = Readonly<Record<string, string>> | undefined;

export interface PasoDeLaFicha {
  /** Única en la sesión: la ruta del paso en el árbol («0», «1.0»). */
  clave: string;
  tipo: "esfuerzo" | "descanso" | "rampa";
  nombre: string;
  /** «Z4», siempre escrita: el color nunca es la única pista. */
  zona: string | null;
  /** La zona de llegada de una rampa. */
  zonaHasta: string | null;
  /** «275-290 W», «4:10-4:25 /km» o «88-93 %»; null sin umbral ni porcentaje. */
  rango: string | null;
  /** «10 min», «400 m»; null si el paso no se mide. */
  cantidad: string | null;
  /** Lo que añadió el entrenador («de pie», «cuesta 5-7 %») o la salida de natación. */
  detalle: string | null;
}

export type FilaDePasos =
  | { tipo: "paso"; paso: PasoDeLaFicha }
  | { tipo: "repeticion"; clave: string; veces: number; filas: FilaDePasos[] };

export interface BloqueDelPerfil {
  /** Única en el perfil. */
  clave: string;
  /** La `clave` del paso al que pertenece. */
  paso: string;
  /** Ancho relativo: segundos o metros. */
  peso: number;
  /** Alto relativo, de 0 a 1, según la zona. */
  alto: number;
  zona: string | null;
  descanso: boolean;
  /** «2 de 3» dentro de una repetición; null fuera de ellas. */
  vuelta: string | null;
  /** Lo que dice al tocarlo: «Fuerte, 2 de 3: 10 min, Z4 275-290 W». */
  etiqueta: string;
}

export interface PerfilDeLaFicha {
  bloques: BloqueDelPerfil[];
  /** Tres marcas del eje («0», «30 min», «1 h»); null si mezcla tiempo y distancia. */
  eje: [string, string, string] | null;
}

export interface PasosDeLaFicha {
  filas: FilaDePasos[];
  perfil: PerfilDeLaFicha;
  /** Cuántos pasos distintos hay (las filas de la lista, sin contar los rótulos). */
  cuantos: number;
}

/* ───────────────────────────────────────────────────────────── Formato */

/** Las rayas de los rangos, a guion corto: «275–290 W» → «275-290 W». */
export function conGuion(texto: string): string {
  return texto.replace(/\s*[–—]\s*/g, "-");
}

const dosCifras = (n: number) => String(n).padStart(2, "0");

/**
 * UNA SOLA REGLA para las duraciones de la ficha (cifras de cabecera, pasos,
 * tramos del encadenado y eje del perfil): por debajo de la hora, minutos
 * («45 min»); desde una hora, horas y minutos («1:10 h»). `alMinuto` redondea
 * (las cifras de cabecera); sin él, un paso corto conserva sus segundos
 * («45 s», «1:30 min»).
 */
export function partesDeDuracion(segundos: number, alMinuto = false): { valor: string; unidad: "s" | "min" | "h" } {
  const s = Math.round(segundos);
  if (!alMinuto && s < 60) return { valor: String(s), unidad: "s" };
  const minutos = Math.round(s / 60);
  if (s < 3600 && !alMinuto && s % 60 !== 0) return { valor: `${Math.floor(s / 60)}:${dosCifras(s % 60)}`, unidad: "min" };
  if (minutos < 60) return { valor: String(minutos), unidad: "min" };
  return { valor: `${Math.floor(minutos / 60)}:${dosCifras(minutos % 60)}`, unidad: "h" };
}

/** 45 → «45 s», 600 → «10 min», 90 → «1:30 min», 3600 → «1:00 h», 4200 → «1:10 h». */
export function duracionDelPaso(segundos: number): string {
  const p = partesDeDuracion(segundos);
  return `${p.valor} ${p.unidad}`;
}

/** La misma regla, redondeada al minuto: «45 min», «1:10 h». */
export function duracionAlMinuto(segundos: number): string {
  const p = partesDeDuracion(segundos, true);
  return `${p.valor} ${p.unidad}`;
}

/** 400 → «400 m», 1000 → «1 km», 1500 → «1,5 km». En la piscina, siempre metros. */
export function distanciaDelPaso(metros: number, enMetros = false): string {
  const m = Math.round(metros);
  if (enMetros || m < 1000) return `${m.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")} m`;
  const km = Math.round(m / 10) / 100;
  return `${String(km).replace(".", ",")} km`;
}

function numeroDeZona(zona: string | null | undefined): number | null {
  if (!zona) return null;
  const n = parseInt(zona.replace(/[^0-9]/g, ""), 10);
  return Number.isFinite(n) ? n : null;
}

/** La intensidad en llano. La zona exacta va escrita a su lado. */
export function palabraDeIntensidad(zona: string | null): string {
  const n = numeroDeZona(zona);
  if (n == null) return "Tramo";
  if (n <= 1) return "Muy suave";
  if (n === 2) return "Suave";
  if (n === 3) return "Medio";
  if (n === 4) return "Fuerte";
  if (n === 5) return "Muy fuerte";
  return "Máximo";
}

function rangoDe(target: Target | undefined, rangos: RangosDeZona): string | null {
  if (!target) return null;
  const deLaZona = target.zone ? rangos?.[target.zone] : undefined;
  if (deLaZona) return conGuion(deLaZona);
  const { pct_low: bajo, pct_high: alto } = target;
  if (bajo != null && alto != null && bajo !== alto) return `${bajo}-${alto} %`;
  if (bajo != null || alto != null) return `${bajo ?? alto} %`;
  return null;
}

function cantidadDe(step: Step, enMetros: boolean): string | null {
  if (step.duration_s != null) return duracionDelPaso(step.duration_s);
  if (step.distance_m != null) return distanciaDelPaso(step.distance_m, enMetros);
  return null;
}

function detalleDe(step: Step): string | null {
  const trozos: string[] = [];
  if (step.send_off_s != null) {
    const m = Math.floor(step.send_off_s / 60);
    const s = Math.round(step.send_off_s % 60);
    trozos.push(`Salida cada ${m}:${String(s).padStart(2, "0")}`);
  }
  const modificador = step.target?.modifier ?? step.ramp_to?.modifier ?? null;
  if (modificador) trozos.push(modificador);
  if (step.note?.trim()) trozos.push(step.note.trim());
  return trozos.length > 0 ? trozos.join(". ") : null;
}

/* ───────────────────────────────────────────────────────────── Las filas */

interface Opciones {
  rangos?: RangosDeZona;
  /** Natación: las distancias, siempre en metros. */
  enMetros?: boolean;
}

function pasoDe(step: Step, clave: string, nombre: string | null, o: Opciones): PasoDeLaFicha {
  if (step.type === "ramp") {
    const desde = step.ramp_from?.zone ?? null;
    const hasta = step.ramp_to?.zone ?? null;
    return {
      clave,
      tipo: "rampa",
      nombre: nombre ?? "Progresivo",
      zona: desde ?? hasta,
      zonaHasta: desde && hasta && desde !== hasta ? hasta : null,
      rango: rangoDe(step.ramp_to ?? step.ramp_from, o.rangos),
      cantidad: cantidadDe(step, o.enMetros ?? false),
      detalle: detalleDe(step),
    };
  }
  const zona = step.target?.zone ?? null;
  const descanso = step.type === "rest";
  return {
    clave,
    tipo: descanso ? "descanso" : "esfuerzo",
    nombre: nombre ?? (descanso ? "Recuperación" : palabraDeIntensidad(zona)),
    zona,
    zonaHasta: null,
    rango: rangoDe(step.target, o.rangos),
    cantidad: cantidadDe(step, o.enMetros ?? false),
    detalle: detalleDe(step),
  };
}

function filasDe(steps: readonly Step[], prefijo: string, o: Opciones, arriba: boolean): FilaDePasos[] {
  return steps.map((step, i): FilaDePasos => {
    const clave = prefijo ? `${prefijo}.${i}` : String(i);
    if (step.type === "repeat") {
      return { tipo: "repeticion", clave, veces: step.reps ?? 1, filas: filasDe(step.children ?? [], clave, o, false) };
    }
    // El papel por posición, solo en el primer nivel y solo si es suave.
    let nombre: string | null = null;
    if (arriba && steps.length > 1 && step.type !== "rest") {
      const n = numeroDeZona(step.type === "ramp" ? (step.ramp_from?.zone ?? step.ramp_to?.zone) : step.target?.zone);
      const suave = n == null || n <= 2;
      if (suave && i === 0) nombre = "Calentamiento";
      else if (suave && i === steps.length - 1) nombre = "Vuelta a la calma";
    }
    return { tipo: "paso", paso: pasoDe(step, clave, nombre, o) };
  });
}

function contar(filas: readonly FilaDePasos[]): number {
  return filas.reduce((n, f) => n + (f.tipo === "paso" ? 1 : contar(f.filas)), 0);
}

/* ───────────────────────────────────────────────────────────── El perfil */

/** El descanso no es una zona: una barra baja, como en el perfil de «Hoy». */
const ALTO_DEL_DESCANSO = 0.14;

function etiquetaDe(p: PasoDeLaFicha, vuelta: string | null): string {
  const zona = p.zona ? `${p.zona}${p.zonaHasta ? ` a ${p.zonaHasta}` : ""}${p.rango ? ` ${p.rango}` : ""}` : p.rango;
  const cola = [p.cantidad, zona].filter(Boolean).join(", ");
  return `${p.nombre}${vuelta ? `, ${vuelta}` : ""}${cola ? `: ${cola}` : ""}`;
}

function bloquesDe(
  filas: readonly FilaDePasos[],
  steps: readonly Step[],
  vuelta: string | null,
  sufijo: string,
  out: BloqueDelPerfil[],
): void {
  filas.forEach((fila, i) => {
    const step = steps[i]!;
    if (fila.tipo === "repeticion") {
      for (let v = 1; v <= fila.veces; v++) {
        bloquesDe(fila.filas, step.children ?? [], `${v} de ${fila.veces}`, `${sufijo}#${v}`, out);
      }
      return;
    }
    const peso = step.duration_s ?? step.distance_m ?? (step.type === "ramp" ? 30 : 0);
    if (peso <= 0) return;
    const p = fila.paso;
    const zonaDelAlto = p.zonaHasta ?? p.zona;
    out.push({
      clave: `${p.clave}${sufijo}`,
      paso: p.clave,
      peso,
      alto: p.tipo === "descanso" ? ALTO_DEL_DESCANSO : zoneHeight(zonaDelAlto),
      zona: p.tipo === "descanso" ? null : zonaDelAlto,
      descanso: p.tipo === "descanso",
      vuelta,
      etiqueta: etiquetaDe(p, vuelta),
    });
  });
}

/** ¿Algún paso va por zona? Sin umbral, esos pasos no pueden decir sus vatios o su ritmo. */
export function vaPorZonas(steps: readonly Step[] | null | undefined): boolean {
  return (steps ?? []).some((s) =>
    s.type === "repeat" ? vaPorZonas(s.children) : Boolean(s.target?.zone ?? s.ramp_from?.zone ?? s.ramp_to?.zone),
  );
}

/** ¿En qué se miden las hojas del árbol? `null` si mezcla o no se mide. */
function unidadDe(steps: readonly Step[]): "s" | "m" | "mezcla" | null {
  let unidad: "s" | "m" | "mezcla" | null = null;
  const mirar = (lista: readonly Step[]) => {
    for (const s of lista) {
      if (s.type === "repeat") {
        mirar(s.children ?? []);
        continue;
      }
      const u = s.duration_s != null ? "s" : s.distance_m != null ? "m" : null;
      if (u == null) continue;
      if (unidad == null) unidad = u;
      else if (unidad !== u) unidad = "mezcla";
    }
  };
  mirar(steps);
  return unidad;
}

function ejeDe(bloques: readonly BloqueDelPerfil[], unidad: "s" | "m" | "mezcla" | null, enMetros: boolean): PerfilDeLaFicha["eje"] {
  if (unidad !== "s" && unidad !== "m") return null;
  const total = bloques.reduce((n, b) => n + b.peso, 0);
  if (total <= 0) return null;
  const marca = (v: number) => (unidad === "s" ? duracionDelPaso(Math.round(v / 60) * 60 || v) : distanciaDelPaso(v, enMetros));
  return ["0", marca(total / 2), marca(total)];
}

/**
 * Los pasos y el perfil de una estructura. Sin estructura (o vacía), nada:
 * `filas` vacío y un perfil sin bloques.
 */
export function pasosDeLaFicha(structure: WorkoutStructure | null | undefined, opciones: Opciones = {}): PasosDeLaFicha {
  const steps = structure?.steps ?? [];
  const filas = filasDe(steps, "", opciones, true);
  const bloques: BloqueDelPerfil[] = [];
  bloquesDe(filas, steps, null, "", bloques);
  return {
    filas,
    perfil: { bloques, eje: ejeDe(bloques, unidadDe(steps), opciones.enMetros ?? false) },
    cuantos: contar(filas),
  };
}

/** El paso con esa clave, en cualquier nivel. */
export function pasoPorClave(filas: readonly FilaDePasos[], clave: string): PasoDeLaFicha | null {
  for (const f of filas) {
    if (f.tipo === "paso") {
      if (f.paso.clave === clave) return f.paso;
    } else {
      const dentro = pasoPorClave(f.filas, clave);
      if (dentro) return dentro;
    }
  }
  return null;
}
