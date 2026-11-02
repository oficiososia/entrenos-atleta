/**
 * «Descargar mis datos» (RGPD arts. 15 y 20): QUÉ entra en el JSON y CÓMO se
 * compone. Puro: sin BD ni reloj; lo prueba `mis-datos.test.ts`.
 *
 * Lo lee `lib/rgpd/mis-datos-queries.ts` (con la sesión del atleta: cada tabla
 * pasa por su RLS) y lo sirve `app/api/mis-datos/route.ts` como descarga, desde
 * la fila «Descargar mis datos» de Ajustes.
 *
 * Reglas:
 *   · Una sección por tabla, con el nombre de la tabla al lado: el atleta (o
 *     quien le ayude) puede contrastarlo con la política de privacidad.
 *   · Fuera las CLAVES (tokens de intervals.icu, claves de las suscripciones
 *     push), no los datos: de una suscripción queda el navegador y la fecha.
 *   · Lo que no se pudo leer NO sale como vacío: va a `incompletos` con su
 *     motivo. Un vacío es «no hay nada», no «no lo sé».
 *   · Los adjuntos del chat salen como su RUTA en el almacén privado
 *     (`attachment_path`), no como el fichero.
 *   · La sección social del grupo sale SOLO con lo suyo (todas sus fichas): sus
 *     ajustes, el historial de sus consentimientos y sus insignias. Los aplausos
 *     que dio y los comentarios que escribió aún no (ver `SECCIONES_PENDIENTES`).
 */

/** La versión del formato del fichero (cambia si cambia su forma). */
export const VERSION_MIS_DATOS = 1;

/** PostgREST devuelve como mucho 1000 filas por petición: se pide por páginas. */
export const FILAS_POR_PAGINA = 1000;

export interface SeccionDeMisDatos {
  /** Clave en el JSON. */
  clave: string;
  /** Tabla de la que sale. */
  tabla: string;
  /**
   * Columna con su id de atleta; `null` = la RLS ya la limita a lo suyo;
   * `"athlete_ids"` = la columna `athlete_id` contra TODAS sus fichas (las que
   * devuelve `grupo_mis_ajustes`, más la de la sesión).
   */
  filtro: "athlete_id" | "athlete_ids" | null;
  /** Columna estable para paginar; `null` = una sola página (se avisa si llega llena). */
  orden: string | null;
  /**
   * Se lee por esta RPC (con `p_athlete_id`) en vez de por la tabla: para las
   * tablas sin policy de lectura del atleta que tienen ya su RPC de estado, que
   * devuelve lo suyo SIN la clave (la conexión de intervals.icu).
   */
  rpc?: string;
  /**
   * Cómo se llama a la RPC: `"atleta"` (por defecto) con `p_athlete_id` de la
   * ficha de la sesión; `"propias"` sin argumentos (la RPC ya devuelve las de
   * TODAS sus fichas por `auth.uid()`).
   */
  rpcArgs?: "atleta" | "propias";
}

/** Lo que la base guarda de él, tabla a tabla. */
export const SECCIONES_DE_MIS_DATOS: readonly SeccionDeMisDatos[] = [
  { clave: "sesiones", tabla: "workout_assignments", filtro: null, orden: "id" },
  { clave: "planes", tabla: "periodizations", filtro: "athlete_id", orden: "id" },
  { clave: "actividades_intervals", tabla: "intervals_activities", filtro: "athlete_id", orden: "id" },
  { clave: "actividades_trainingpeaks", tabla: "trainingpeaks_activities", filtro: "athlete_id", orden: "id" },
  { clave: "clima_de_actividades", tabla: "actividad_clima", filtro: "athlete_id", orden: "actividad_id" },
  { clave: "carreras", tabla: "athlete_goal_events", filtro: "athlete_id", orden: "id" },
  { clave: "lesiones", tabla: "athlete_injuries", filtro: "athlete_id", orden: "id" },
  { clave: "partes_de_lesion", tabla: "injury_reports", filtro: "athlete_id", orden: "id" },
  { clave: "etapas_de_lesion", tabla: "injury_stages", filtro: "athlete_id", orden: "id" },
  { clave: "ajustes_por_lesion", tabla: "injury_adjustments", filtro: "athlete_id", orden: "id" },
  { clave: "decisiones_de_carrera_por_lesion", tabla: "injury_race_decisions", filtro: "athlete_id", orden: null },
  { clave: "umbrales", tabla: "athlete_thresholds", filtro: "athlete_id", orden: null },
  { clave: "propuestas_de_umbral", tabla: "athlete_threshold_proposals", filtro: "athlete_id", orden: null },
  { clave: "zonas_ajustadas", tabla: "athlete_zone_overrides", filtro: "athlete_id", orden: null },
  { clave: "fisiologia", tabla: "athlete_physiology", filtro: "athlete_id", orden: null },
  { clave: "fisiologia_historial", tabla: "athlete_physiology_history", filtro: "athlete_id", orden: null },
  { clave: "fisiologia_temporadas", tabla: "athlete_physiology_temporadas", filtro: "athlete_id", orden: null },
  { clave: "niveles", tabla: "athlete_discipline_levels", filtro: "athlete_id", orden: null },
  { clave: "historial_de_la_ficha", tabla: "athlete_field_history", filtro: "athlete_id", orden: "id" },
  { clave: "grupos", tabla: "athlete_group_members", filtro: "athlete_id", orden: null },
  { clave: "mensajes", tabla: "coach_athlete_messages", filtro: "athlete_id", orden: "id" },
  { clave: "sitios_del_tiempo", tabla: "athlete_weather_places", filtro: "athlete_id", orden: "id" },
  { clave: "suscripciones_push", tabla: "push_subscriptions", filtro: "athlete_id", orden: "id" },
  {
    clave: "conexion_intervals",
    tabla: "intervals_icu_connections",
    filtro: "athlete_id",
    orden: null,
    rpc: "icu_status",
  },
  // Sección social del grupo (spec grupo-social, migración 20261101160000).
  // Sus ajustes de consentimiento: de todas sus fichas, con su grupo.
  {
    clave: "grupo_ajustes",
    tabla: "grupo_social_ajustes",
    filtro: null,
    orden: null,
    rpc: "grupo_mis_ajustes",
    rpcArgs: "propias",
  },
  // La prueba de lo que consintió y cuándo (RGPD 7.1): lectura directa, su RLS.
  {
    clave: "grupo_consentimientos_historial",
    tabla: "grupo_consentimientos_historial",
    filtro: "athlete_ids",
    orden: "id",
  },
  // Sus insignias ganadas, por su RPC (la vitrina del propio atleta).
  {
    clave: "grupo_insignias",
    tabla: "grupo_insignias",
    filtro: null,
    orden: null,
    rpc: "grupo_insignias_de",
    rpcArgs: "propias",
  },
];

/**
 * Lo del grupo que el atleta TIENE derecho a ver y todavía no puede leerse: sus
 * tablas no tienen lectura directa para él y no hay RPC que devuelva solo lo
 * suyo. No se calla: sale en `incompletos` con su motivo. Se quita de aquí
 * cuando exista la RPC (y entra en `SECCIONES_DE_MIS_DATOS` con
 * `rpcArgs: "propias"`).
 *
 * RPC que haría falta (security definer, `set search_path = pg_catalog, public`,
 * `grant execute … to authenticated`, filtrando por `auth.uid()`; nada de lo
 * que recibió de otros):
 *   · `public.grupo_mis_aplausos() returns table (item_tipo text, item_id text,
 *     dueno_athlete_id uuid, group_id uuid, creado_en timestamptz)` — los
 *     aplausos con `autor_athlete_id` en sus fichas.
 *   · `public.grupo_mis_comentarios() returns table (id uuid, item_tipo text,
 *     item_id text, group_id uuid, cuerpo text, creado_en timestamptz,
 *     borrado_en timestamptz)` — los comentarios con `autor_user_id =
 *     auth.uid()`.
 */
export const SECCIONES_PENDIENTES: readonly Incompleto[] = [
  {
    seccion: "grupo_aplausos_dados",
    tabla: "grupo_aplausos",
    motivo:
      "Los aplausos que diste en tu grupo todavía no salen en esta descarga; pídelos a la dirección " +
      "de contacto de la política de privacidad.",
  },
  {
    seccion: "grupo_comentarios_escritos",
    tabla: "grupo_comentarios",
    motivo:
      "Los comentarios que escribiste en tu grupo todavía no salen en esta descarga; pídelos a la dirección " +
      "de contacto de la política de privacidad.",
  },
];

/** Columnas que son CLAVES y no datos suyos: nunca salen. */
export const CAMPOS_SECRETOS: ReadonlySet<string> = new Set([
  "access_token",
  "refresh_token",
  "token",
  "secret",
  "p256dh",
  "auth",
]);

type Fila = Record<string, unknown>;

/** La fila sin sus claves. */
export function sinSecretos(fila: Fila): Fila {
  const fuera: Fila = {};
  for (const [k, v] of Object.entries(fila)) if (!CAMPOS_SECRETOS.has(k)) fuera[k] = v;
  return fuera;
}

/** Lo que dio leer una sección. */
export type LecturaDeSeccion = { filas: Fila[]; llena?: boolean } | { error: string };

export interface EntradaDeMisDatos {
  generadoEn: Date;
  cuenta: { email: string | null; creada_en: string | null; ultimo_acceso: string | null };
  ficha: Fila;
  lecturas: Record<string, LecturaDeSeccion>;
  consentimientos: LecturaDeSeccion;
}

export interface Incompleto {
  seccion: string;
  tabla: string;
  motivo: string;
}

export interface MisDatos {
  formato: { app: "Nexo"; version: number; generado_en: string };
  cuenta: EntradaDeMisDatos["cuenta"];
  ficha: Fila;
  consentimientos: Fila[];
  secciones: Record<string, { tabla: string; filas: Fila[] }>;
  incompletos: Incompleto[];
}

/** El documento entero, en el orden de `SECCIONES_DE_MIS_DATOS`. */
export function componerMisDatos(e: EntradaDeMisDatos): MisDatos {
  const incompletos: Incompleto[] = [];
  const secciones: MisDatos["secciones"] = {};

  for (const s of SECCIONES_DE_MIS_DATOS) {
    const l = e.lecturas[s.clave];
    if (!l) {
      incompletos.push({ seccion: s.clave, tabla: s.tabla, motivo: "No se ha leído." });
      continue;
    }
    if ("error" in l) {
      incompletos.push({ seccion: s.clave, tabla: s.tabla, motivo: l.error });
      continue;
    }
    if (l.llena) {
      incompletos.push({
        seccion: s.clave,
        tabla: s.tabla,
        motivo: `Puede haber más de ${FILAS_POR_PAGINA} filas; salen las primeras.`,
      });
    }
    secciones[s.clave] = { tabla: s.tabla, filas: l.filas.map(sinSecretos) };
  }

  incompletos.push(...SECCIONES_PENDIENTES);

  let consentimientos: Fila[] = [];
  if ("error" in e.consentimientos) {
    incompletos.push({ seccion: "consentimientos", tabla: "altas_pendientes", motivo: e.consentimientos.error });
  } else {
    consentimientos = e.consentimientos.filas.map(sinSecretos);
  }

  return {
    formato: { app: "Nexo", version: VERSION_MIS_DATOS, generado_en: e.generadoEn.toISOString() },
    cuenta: e.cuenta,
    ficha: sinSecretos(e.ficha),
    consentimientos,
    secciones,
    incompletos,
  };
}

/** `mis-datos-nexo-2026-11-01.json` (fecha de Madrid). */
export function nombreDelFichero(fecha: Date): string {
  const dia = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(fecha);
  return `mis-datos-nexo-${dia}.json`;
}
