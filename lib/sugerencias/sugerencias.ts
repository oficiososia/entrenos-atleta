/**
 * TEMPORAL — «Mandar una mejora»: el atleta manda un fallo o una idea al
 * equipo. Se quita entera con `QUITAR-SUGERENCIAS.md` (raíz del repo).
 *
 * Puro (sin BD ni reloj): qué se valida, qué pantallas se ofrecen y cómo se
 * traduce un fallo de la base. Lo usan `sugerencias-queries.ts` (lee y
 * guarda), la action de `app/(app)/ajustes/mejora/actions.ts` y el formulario
 * `components/sugerencias/formulario-de-mejora.tsx`. La tabla es
 * `nexo_sugerencias` (migración 20261109100000 de entrenos-online), que vuelve
 * a validar todo y pone el límite diario.
 */

export type TipoDeSugerencia = "fallo" | "idea";

export const TIPOS_DE_SUGERENCIA: readonly { id: TipoDeSugerencia; etiqueta: string }[] = [
  { id: "fallo", etiqueta: "Fallo" },
  { id: "idea", etiqueta: "Idea" },
];

export const MAX_TEXTO = 1000;
export const MAX_PANTALLA = 200;
export const MAX_USER_AGENT = 300;
/** El mismo tope que pone la base (trigger de `nexo_sugerencias`). */
export const LIMITE_DIARIO = 10;

/** Las pantallas que se ofrecen en el selector, con la ruta que las reconoce. */
export const PANTALLAS: readonly { etiqueta: string; ruta: string }[] = [
  { etiqueta: "Hoy", ruta: "/" },
  { etiqueta: "Calendario", ruta: "/calendario" },
  { etiqueta: "Actividades", ruta: "/actividades" },
  { etiqueta: "Analítica", ruta: "/analitica" },
  { etiqueta: "Chat con tu entrenador", ruta: "/coach" },
  { etiqueta: "Grupo", ruta: "/grupo" },
  { etiqueta: "El tiempo", ruta: "/tiempo" },
  { etiqueta: "Dónde entrenar", ruta: "/donde-entrenar" },
  { etiqueta: "Zonas y umbrales", ruta: "/zonas" },
  { etiqueta: "Objetivos", ruta: "/objetivos" },
  { etiqueta: "Integraciones", ruta: "/integraciones" },
  { etiqueta: "Ajustes", ruta: "/ajustes" },
];

/** Lo que se guarda cuando no elige ninguna. */
export const PANTALLA_GENERAL = "General";

/** Solo una ruta interna limpia (sin dominio, sin `?` ni `#`), recortada. */
export function rutaInterna(valor: unknown): string | null {
  if (typeof valor !== "string") return null;
  const ruta = valor.split(/[?#]/)[0]!.trim();
  if (!ruta.startsWith("/") || ruta.startsWith("//")) return null;
  if (!/^[\w\-/.%]*$/.test(ruta)) return null;
  return ruta.slice(0, 120);
}

/** La pantalla del selector que corresponde a una ruta (la más específica), o `null`. */
export function pantallaDeRuta(ruta: string | null): string | null {
  if (!ruta) return null;
  let mejor: { etiqueta: string; ruta: string } | null = null;
  for (const p of PANTALLAS) {
    const casa = p.ruta === "/" ? ruta === "/" : ruta === p.ruta || ruta.startsWith(`${p.ruta}/`);
    if (casa && (!mejor || p.ruta.length > mejor.ruta.length)) mejor = p;
  }
  return mejor?.etiqueta ?? null;
}

export interface SugerenciaValida {
  tipo: TipoDeSugerencia;
  texto: string;
  pantalla: string;
  userAgent: string | null;
}

export type Validacion = { ok: true; datos: SugerenciaValida } | { ok: false; error: string; campo: "tipo" | "texto" };

/**
 * Valida lo que llega del formulario. `pantalla` es la etiqueta elegida;
 * `desde`, la ruta exacta desde la que llegó (si la hay), que se añade para
 * que el equipo sepa dónde estaba: «Analítica · /analitica».
 */
export function validarSugerencia(entrada: {
  tipo: unknown;
  texto: unknown;
  pantalla: unknown;
  desde?: unknown;
  userAgent?: unknown;
}): Validacion {
  const tipo = entrada.tipo;
  if (tipo !== "fallo" && tipo !== "idea") return { ok: false, campo: "tipo", error: "Elige si es un fallo o una idea." };

  const texto = typeof entrada.texto === "string" ? entrada.texto.trim() : "";
  if (texto.length === 0) return { ok: false, campo: "texto", error: "Escribe qué ha pasado o qué se te ocurre." };
  if (texto.length > MAX_TEXTO) return { ok: false, campo: "texto", error: `Como mucho ${MAX_TEXTO} caracteres.` };

  const elegida =
    typeof entrada.pantalla === "string" && PANTALLAS.some((p) => p.etiqueta === entrada.pantalla)
      ? entrada.pantalla
      : PANTALLA_GENERAL;
  const desde = rutaInterna(entrada.desde);
  const pantalla = (desde ? `${elegida} · ${desde}` : elegida).slice(0, MAX_PANTALLA);

  const ua = typeof entrada.userAgent === "string" ? entrada.userAgent.trim().slice(0, MAX_USER_AGENT) : "";

  return { ok: true, datos: { tipo, texto, pantalla, userAgent: ua || null } };
}

export type FalloAlGuardar = "limite" | "sin_tabla" | "otro";

/** Un error de PostgREST/Postgres al insertar → qué le decimos. */
export function clasificarFallo(error: { code?: string; message?: string } | null | undefined): FalloAlGuardar {
  if (!error) return "otro";
  if ((error.message ?? "").includes("nexo_sugerencias_limite_diario")) return "limite";
  if (error.code === "PGRST205" || error.code === "42P01") return "sin_tabla";
  return "otro";
}

export const MENSAJE_DE_FALLO: Record<FalloAlGuardar, string> = {
  limite: `Has mandado ${LIMITE_DIARIO} hoy, que es el máximo. Mañana puedes mandar más.`,
  sin_tabla: "Ahora mismo no se pueden mandar mejoras. Prueba más tarde.",
  otro: "No se ha podido enviar. Revisa la conexión y vuelve a intentarlo.",
};

/** «9 nov» / «9 nov 2025»: la fecha corta de la lista, en hora de Madrid. */
export function fechaCorta(iso: string, hoy: Date): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const anio = (x: Date) => x.toLocaleDateString("es-ES", { year: "numeric", timeZone: "Europe/Madrid" });
  const mismoAnio = anio(d) === anio(hoy);
  return d
    .toLocaleDateString("es-ES", {
      day: "numeric",
      month: "short",
      ...(mismoAnio ? {} : { year: "numeric" }),
      timeZone: "Europe/Madrid",
    })
    .replace(".", "");
}
