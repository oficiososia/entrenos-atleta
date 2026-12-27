/**
 * SUBIR VARIOS ARCHIVOS A LA VEZ (27-dic-2026): lo que hace la hoja de «Subir
 * actividad», sin React. Cada archivo es UNA petición (el límite de cuerpo de
 * Vercel, 4,5 MB, es por petición) y van de uno en uno: uno que falla no para
 * a los demás, y se queda en la lista con su botón de reintentar.
 *
 * Se guarda una COPIA en memoria al elegirlo: en Android, un archivo de la
 * nube puede dejar de poder leerse entre elegirlo y guardarlo.
 */
import type { TramoGuardado, VistaPrevia } from "./fit/subida";

export const TOPE_BYTES = 4 * 1024 * 1024;
/** Más de esto de una vez es un historial, no unas actividades. */
export const TOPE_ARCHIVOS = 20;
/** Una petición colgada no puede parar la cola. */
const ESPERA_MAXIMA_MS = 60_000;

const NOMBRE_VALIDO = /\.(fit|zip|fit\.gz)$/i;

export type EstadoDeArchivo =
  | { paso: "espera" }
  | { paso: "leyendo" }
  | { paso: "lista"; vista: VistaPrevia }
  /** `turno`: elegida para guardar, esperando a las de delante. */
  | { paso: "guardando"; vista: VistaPrevia; turno: boolean }
  | { paso: "guardada"; vista: VistaPrevia; tramos: TramoGuardado[] }
  /** El archivo no vale: repetir no lo arregla. */
  | { paso: "no_vale"; error: string }
  /** Falló la conexión o el servidor: se puede repetir. Con `vista`, lo que falló fue guardar. */
  | { paso: "fallo"; error: string; vista: VistaPrevia | null };

export interface ArchivoSubido {
  clave: string;
  nombre: string;
  archivo: File;
  estado: EstadoDeArchivo;
}

type Respuesta<T> = { como: "bien"; datos: T } | { como: "no_vale" | "fallo"; error: string };

const SIN_CONEXION = "No hemos podido conectar. Comprueba tu conexión y reinténtalo.";
const SESION_CADUCADA = "Tu sesión ha caducado. Vuelve a entrar en Nexo y elige el archivo otra vez.";
const DEMASIADO_GRANDE = "El archivo es demasiado grande (4 MB como mucho). Sube solo esa actividad.";

/** Los códigos con los que el servidor dice que el archivo no vale. */
const NO_VALE = new Set([400, 413, 415, 422]);

async function enviar<T>(archivo: File, paso: "leer" | "guardar", clave: string, asignacionId?: string): Promise<Respuesta<T>> {
  const form = new FormData();
  form.set("fichero", archivo);
  form.set("paso", paso);
  if (asignacionId) form.set("asignacion", asignacionId);
  let r: Response;
  try {
    r = await fetch("/api/actividades/subir", { method: "POST", body: form, signal: AbortSignal.timeout(ESPERA_MAXIMA_MS) });
  } catch {
    return { como: "fallo", error: SIN_CONEXION };
  }
  // Sin sesión, el servidor manda a /login y `fetch` lo sigue: llega una página, no la respuesta.
  if (r.redirected) return { como: "fallo", error: SESION_CADUCADA };
  const json = (await r.json().catch(() => null)) as ({ ok: boolean; error?: string } & Record<string, unknown>) | null;
  if (r.ok && json?.ok && json[clave]) return { como: "bien", datos: json[clave] as T };
  if (NO_VALE.has(r.status)) return { como: "no_vale", error: json?.error ?? DEMASIADO_GRANDE };
  return { como: "fallo", error: json?.error ?? "No hemos podido subirlo. Reinténtalo en un momento." };
}

/** Lee un archivo (no guarda nada) y dice cómo queda. Nunca lanza. */
export async function leerArchivo(archivo: File, asignacionId?: string): Promise<EstadoDeArchivo> {
  if (!NOMBRE_VALIDO.test(archivo.name)) return { paso: "no_vale", error: "No es un .fit ni un .zip. Exporta el archivo original de la actividad." };
  if (archivo.size > TOPE_BYTES) return { paso: "no_vale", error: DEMASIADO_GRANDE };
  const r = await enviar<VistaPrevia>(archivo, "leer", "vista", asignacionId);
  if (r.como === "bien") return { paso: "lista", vista: r.datos };
  return r.como === "no_vale" ? { paso: "no_vale", error: r.error } : { paso: "fallo", error: r.error, vista: null };
}

/** Guarda un archivo ya leído y dice cómo queda. Nunca lanza. */
export async function guardarArchivo(archivo: File, vista: VistaPrevia, asignacionId?: string): Promise<EstadoDeArchivo> {
  const r = await enviar<TramoGuardado[]>(archivo, "guardar", "tramos", asignacionId);
  if (r.como === "bien") return { paso: "guardada", vista, tramos: r.datos };
  return r.como === "no_vale" ? { paso: "no_vale", error: r.error } : { paso: "fallo", error: r.error, vista };
}

/** Una copia en memoria; si no se puede leer (está en la nube y sin bajar), el mismo archivo. */
export async function copiaEnMemoria(archivo: File): Promise<File> {
  if (archivo.size > TOPE_BYTES) return archivo; // no se va a enviar
  try {
    return new File([await archivo.arrayBuffer()], archivo.name, { type: archivo.type, lastModified: archivo.lastModified });
  } catch {
    return archivo;
  }
}

/** Lo elegido que no estaba ya en la lista (mismo nombre, tamaño y fecha), hasta el tope. */
export function nuevosArchivos(yaEstan: readonly ArchivoSubido[], elegidos: readonly File[]): { nuevos: ArchivoSubido[]; sobran: number } {
  const claves = new Set(yaEstan.map((a) => a.clave));
  const nuevos: ArchivoSubido[] = [];
  for (const archivo of elegidos) {
    const clave = `${archivo.name}|${archivo.size}|${archivo.lastModified}`;
    if (claves.has(clave)) continue;
    claves.add(clave);
    nuevos.push({ clave, nombre: archivo.name, archivo, estado: { paso: "espera" } });
  }
  const caben = Math.max(0, TOPE_ARCHIVOS - yaEstan.length);
  return { nuevos: nuevos.slice(0, caben), sobran: Math.max(0, nuevos.length - caben) };
}

/** ¿Tiene algo que guardar? No, si todo lo que trae ya está y completo. */
export function hayQueGuardar(vista: VistaPrevia, asignacionId?: string): boolean {
  return vista.tramos.some((t) => !t.duplicada || t.duplicada.falta.length > 0 || t.sesiones.some((s) => s.id === asignacionId && !s.ocupada));
}

/** Subiendo varios desde una sesión del plan, cuál es el suyo: el más largo de su día y su deporte. */
export function archivoDeLaSesion(archivos: readonly ArchivoSubido[], asignacionId: string | undefined): string | null {
  if (!asignacionId) return null;
  if (archivos.length === 1) return archivos[0].clave;
  let mejor: { clave: string; dura: number } | null = null;
  for (const a of archivos) {
    if (!("vista" in a.estado) || !a.estado.vista) continue;
    for (const t of a.estado.vista.tramos) {
      if (!t.sesiones.some((s) => s.id === asignacionId)) continue;
      const dura = t.actividad.movingTimeS;
      if (!mejor || dura > mejor.dura) mejor = { clave: a.clave, dura };
    }
  }
  return mejor?.clave ?? null;
}

/** ¿Queda algo sin acabar? (Cerrar la hoja no lo tira: al volver a abrirla sigue ahí.) */
export function quedaAlgo(archivos: readonly ArchivoSubido[]): boolean {
  return archivos.some(({ estado }) =>
    estado.paso === "lista" ? hayQueGuardar(estado.vista) : ["espera", "leyendo", "guardando", "fallo"].includes(estado.paso),
  );
}

const cuantas = (n: number, una: string, varias: string) => (n === 1 ? `1 ${una}` : `${n} ${varias}`);

/** Cómo va, en una frase: lo que anuncia el lector de pantalla y encabeza la lista. */
export function resumenDeLaCola(archivos: readonly ArchivoSubido[]): string {
  const de = (paso: EstadoDeArchivo["paso"]) => archivos.filter((a) => a.estado.paso === paso);
  const total = archivos.length;
  const leyendo = de("espera").length + de("leyendo").length;
  if (leyendo > 0) return `Leyendo ${total - leyendo + 1} de ${total}`;
  const guardando = de("guardando").length;
  const guardadas = de("guardada");
  if (guardando > 0) return `Guardando, ${cuantas(guardando, "por acabar", "por acabar")}`;
  const listas = de("lista").filter((a) => a.estado.paso === "lista" && hayQueGuardar(a.estado.vista));
  const yaEstaban = [
    ...de("lista").filter((a) => !listas.includes(a)),
    ...guardadas.filter((a) => a.estado.paso === "guardada" && a.estado.tramos.every((t) => t.estado === "ya_estaba")),
  ].length;
  const nuevas = guardadas.length - guardadas.filter((a) => a.estado.paso === "guardada" && a.estado.tramos.every((t) => t.estado === "ya_estaba")).length;
  return [
    listas.length > 0 ? cuantas(listas.length, "lista para guardar", "listas para guardar") : null,
    nuevas > 0 ? cuantas(nuevas, "guardada", "guardadas") : null,
    yaEstaban > 0 ? cuantas(yaEstaban, "ya estaba", "ya estaban") : null,
    de("fallo").length > 0 ? cuantas(de("fallo").length, "sin subir", "sin subir") : null,
    de("no_vale").length > 0 ? cuantas(de("no_vale").length, "no vale", "no valen") : null,
  ]
    .filter(Boolean)
    .join(", ");
}
