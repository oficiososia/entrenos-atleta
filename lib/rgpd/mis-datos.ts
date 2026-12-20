/**
 * «Descargar mis datos» (RGPD arts. 15 y 20): QUÉ entra en el JSON y CÓMO se
 * escribe. Puro: sin BD ni reloj; lo prueba `mis-datos.test.ts`.
 *
 * Lo lee `lib/rgpd/mis-datos-queries.ts` (con la sesión del atleta: cada tabla
 * pasa por su RLS, o por `rgpd_mis_datos_privados` las que solo ve el
 * entrenador) y lo sirve `app/api/mis-datos/route.ts` como descarga EN
 * STREAMING, desde la fila «Descargar mis datos» de Ajustes.
 *
 * Por qué en streaming y sección a sección: las series de las actividades
 * (pulso, potencia, ritmo, GPS, vueltas) pesan hasta ~2 MB por actividad. Ni
 * la función de Vercel ni la base (plan Nano, con aviso de presupuesto de
 * disco) deben cargar el histórico entero a la vez: se pide una página
 * pequeña, se escribe y se suelta. Las secciones van UNA DETRÁS DE OTRA, no en
 * paralelo.
 *
 * Reglas:
 *   · Una sección por tabla, con el nombre de la tabla y una frase de qué es:
 *     el atleta (o quien le ayude) puede contrastarlo con la política de
 *     privacidad, y una máquina leerlo (JSON, formato `VERSION_MIS_DATOS`).
 *   · Fuera las CLAVES (tokens de intervals.icu, claves de las suscripciones
 *     push), no los datos: de una suscripción queda el navegador y la fecha.
 *   · Lo que no se pudo leer NO sale como vacío: va a `incompletos` con su
 *     motivo. Un vacío es «no hay nada», no «no lo sé».
 *   · Los ficheros (su foto, fotos y audios del chat) salen como su RUTA y,
 *     aparte, como ENLACE FIRMADO de 24 h para descargarlos (`ficheros`).
 *   · Lo derivado (marcas precalculadas, miniaturas) se dice que lo es, en vez
 *     de callarlo.
 *   · La sección social del grupo sale SOLO con lo suyo (todas sus fichas): sus
 *     ajustes, el historial de sus consentimientos, sus insignias, los aplausos
 *     que dio, los comentarios que escribió, los avisos que le mandó el grupo y
 *     su referencia en las metas del mes (nada de lo que recibió de otros).
 */

/** La versión del formato del fichero (cambia si cambia su forma). */
export const VERSION_MIS_DATOS = 2;

/** PostgREST devuelve como mucho 1000 filas por petición: se pide por páginas. */
export const FILAS_POR_PAGINA = 1000;

/** Validez de los enlaces de descarga de sus ficheros. */
export const SEGUNDOS_ENLACE_FICHERO = 24 * 60 * 60;

export interface SeccionDeMisDatos {
  /** Clave en el JSON. */
  clave: string;
  /** Tabla de la que sale. */
  tabla: string;
  /** Qué es, en una frase, para quien lo lea. */
  que: string;
  /**
   * Columna con su id de atleta; `null` = la RLS ya la limita a lo suyo;
   * `"athlete_ids"` = la columna `athlete_id` contra TODAS sus fichas (las que
   * devuelve `grupo_mis_ajustes`, más la de la sesión); `"autor_athlete_ids"`
   * = lo mismo contra la columna `autor_athlete_id` (lo que ESCRIBIÓ él, no lo
   * que hay en su grupo: el chat del grupo).
   */
  filtro: "athlete_id" | "athlete_ids" | "autor_athlete_ids" | null;
  /**
   * Columna(s) estable(s) para paginar (varias = desempate, en ese orden);
   * `null` = una sola página (se avisa si llega llena). Vale también para las
   * RPC: PostgREST ordena y corta su resultado igual que una tabla.
   */
  orden: string | readonly string[] | null;
  /** Filas por página (por defecto `FILAS_POR_PAGINA`): pocas en las tablas pesadas. */
  pagina?: number;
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
  /**
   * Tabla que el atleta NO lee con su sesión (solo tiene policy del
   * entrenador): se lee por `rgpd_mis_datos_privados(tabla, desde, cuántas)`
   * (migración 20261110110000), que ya ordena y filtra lo suyo.
   */
  privada?: true;
  /**
   * La tabla puede no existir aún (su migración va después): si falta, NO hay
   * nada suyo que dar —sin la tabla no se pudo guardar nada—, así que la
   * sección sale vacía y sin aviso, como las fotos del chat del grupo. Solo
   * para eso (`esChatSinActivar`); cualquier otro fallo va a `incompletos`.
   */
  puedeNoExistir?: true;
}

/** Lo derivado: se dice qué es. */
const DERIVADO = "Calculado por la app a partir de tus actividades; se recalcula y se borra con ellas.";

/** Lo que la base guarda de él, tabla a tabla. */
export const SECCIONES_DE_MIS_DATOS: readonly SeccionDeMisDatos[] = [
  { clave: "sesiones", tabla: "workout_assignments", que: "Las sesiones que te ha puesto tu entrenador, con lo que hiciste y lo que contaste de ellas.", filtro: null, orden: "id" },
  { clave: "planes", tabla: "periodizations", que: "Tus planes de temporada (fases y semanas).", filtro: "athlete_id", orden: "id" },
  { clave: "actividades_intervals", tabla: "intervals_activities", que: "Tus actividades traídas de intervals.icu (resumen: fecha, deporte, duración, distancia, carga, pulso y potencia medios…).", filtro: "athlete_id", orden: "id" },
  {
    clave: "series_de_actividades_intervals",
    tabla: "intervals_activity_details",
    que: "El detalle de cada actividad de intervals.icu: series segundo a segundo (pulso, potencia, ritmo, cadencia, altitud, posición GPS), vueltas y tiempo en cada zona.",
    filtro: null,
    orden: "activity_id",
    pagina: 5,
  },
  { clave: "actividades_trainingpeaks", tabla: "trainingpeaks_activities", que: "Tus actividades importadas de TrainingPeaks (resumen).", filtro: "athlete_id", orden: "id", pagina: 500 },
  {
    clave: "detalle_trainingpeaks",
    tabla: "trainingpeaks_detalle",
    que: "El detalle de cada actividad importada de TrainingPeaks (vueltas, zonas y lo que traía el fichero).",
    filtro: null,
    orden: "actividad_id",
    pagina: 100,
  },
  {
    clave: "mejores_marcas_trainingpeaks",
    tabla: "trainingpeaks_mmp",
    que: "Tus mejores potencias y ritmos por duración de cada actividad importada de TrainingPeaks.",
    filtro: null,
    orden: "actividad_id",
    pagina: 200,
  },
  { clave: "clima_de_actividades", tabla: "actividad_clima", que: "El tiempo que hizo durante tus actividades al aire libre.", filtro: "athlete_id", orden: "actividad_id" },
  {
    clave: "recorridos_de_actividades",
    tabla: "actividad_trazas",
    que: `El recorrido resumido de cada actividad con GPS (su línea, con el tiempo y la distancia en cada punto): lo que pinta el mapa de «Mis rutas». ${DERIVADO}`,
    filtro: "athlete_id",
    orden: "actividad_id",
    pagina: 50,
  },
  { clave: "rutas_guardadas", tabla: "athlete_routes", que: "Las rutas que guardaste en «Mis rutas» (un GPX, tus pueblos de paso o trazadas en el mapa).", filtro: "athlete_id", orden: "id", pagina: 25 },
  { clave: "segmentos", tabla: "segmentos", que: "Tus segmentos de «Mis segmentos»: los trozos de tus salidas que guardaste para cronometrarlos (su nombre, su recorrido y sus medidas).", filtro: "athlete_id", orden: "id", pagina: 50 },
  {
    clave: "tiempos_en_segmentos",
    tabla: "segmento_pasos",
    que: `Cada vez que has recorrido un segmento, con su tiempo, su potencia y su pulso. ${DERIVADO}`,
    filtro: "athlete_id",
    orden: "id",
    pagina: 500,
  },
  { clave: "marcas_precalculadas", tabla: "athlete_picos", que: `Tus mejores marcas (potencia, ritmo y pulso por duración y distancia). ${DERIVADO}`, filtro: "athlete_id", orden: "athlete_id" },
  { clave: "miniaturas_de_actividades", tabla: "activity_sparklines", que: `Pequeños gráficos de cada actividad para la lista. ${DERIVADO}`, filtro: "athlete_id", orden: "activity_id", pagina: 200 },
  { clave: "carreras", tabla: "athlete_goal_events", que: "Tus carreras y objetivos.", filtro: "athlete_id", orden: "id" },
  // «Preparar carrera» (migración 20261127100000 de entrenos-online): lo que se usó, las cifras y el texto de cada informe.
  {
    clave: "informes_de_carrera",
    tabla: "informes_carrera",
    que: "Tus informes de «Preparar carrera»: lo que contestaste, las cifras (hidratos por hora, bandas de hidratación y sodio), el tiempo que se usó y el texto de cada versión. Cada sección dice quién la redactó en «origen»: «ia» es texto generado por una IA (Anthropic Claude; el modelo, en «modelo»), «reglas» y «entrenador», no.",
    filtro: "athlete_ids",
    orden: "id",
    pagina: 100,
  },
  // «Pregúntale a tu carrera» (migración 20261128120000 de entrenos-online): sus preguntas y las respuestas, de todas sus fichas.
  {
    clave: "chat_de_carrera",
    tabla: "chat_carrera_mensajes",
    que: "Lo que preguntaste al chat de tu carrera («Pregúntale a tu carrera») y lo que te respondió, con sus fuentes. Se borra a los 30 días.",
    filtro: "athlete_ids",
    orden: ["created_at", "id"],
    pagina: 200,
    puedeNoExistir: true,
  },
  { clave: "lesiones", tabla: "athlete_injuries", que: "Tus lesiones y su seguimiento (dato de salud).", filtro: null, orden: null, privada: true },
  { clave: "partes_de_lesion", tabla: "injury_reports", que: "Los partes de dolor que mandaste (dato de salud).", filtro: "athlete_id", orden: "id" },
  { clave: "etapas_de_lesion", tabla: "injury_stages", que: "Las etapas de vuelta tras una lesión (dato de salud).", filtro: "athlete_id", orden: "id" },
  { clave: "ajustes_por_lesion", tabla: "injury_adjustments", que: "Los cambios que hizo tu entrenador en tus sesiones por una lesión, y por qué.", filtro: null, orden: null, privada: true },
  { clave: "decisiones_de_carrera_por_lesion", tabla: "injury_race_decisions", que: "Lo que decidió tu entrenador sobre una carrera por una lesión.", filtro: null, orden: null, privada: true },
  { clave: "umbrales", tabla: "athlete_thresholds", que: "Tus umbrales (FTP, ritmo, pulso…).", filtro: "athlete_id", orden: null },
  { clave: "propuestas_de_umbral", tabla: "athlete_threshold_proposals", que: "Los cambios de umbral que propusiste.", filtro: "athlete_id", orden: null },
  { clave: "zonas_ajustadas", tabla: "athlete_zone_overrides", que: "Tus zonas ajustadas a mano.", filtro: "athlete_id", orden: null },
  { clave: "fisiologia", tabla: "athlete_physiology", que: "Tus datos fisiológicos (pulso máximo y en reposo, peso…).", filtro: "athlete_id", orden: null },
  { clave: "fisiologia_historial", tabla: "athlete_physiology_history", que: "Los cambios de tus datos fisiológicos.", filtro: "athlete_id", orden: null },
  { clave: "fisiologia_temporadas", tabla: "athlete_physiology_temporadas", que: "Tus datos fisiológicos por temporada.", filtro: "athlete_id", orden: null },
  { clave: "niveles", tabla: "athlete_discipline_levels", que: "Tu nivel en cada deporte.", filtro: "athlete_id", orden: null },
  { clave: "progreso_por_familia", tabla: "athlete_family_progress", que: "En qué paso de cada progresión de entrenos estás.", filtro: null, orden: null, privada: true },
  { clave: "historial_de_la_ficha", tabla: "athlete_field_history", que: "Los cambios de tu ficha.", filtro: "athlete_id", orden: "id" },
  { clave: "grupos", tabla: "athlete_group_members", que: "Los grupos de entrenamiento a los que perteneces.", filtro: "athlete_id", orden: null },
  { clave: "cambios_en_el_plan_del_grupo", tabla: "group_slot_overrides", que: "Los cambios hechos solo para ti en el plan de tu grupo.", filtro: null, orden: null, privada: true },
  { clave: "sugerencias_del_plan", tabla: "sugerencias_decisiones", que: "Las sesiones que la app sugirió a tu entrenador para tu plan y lo que decidió.", filtro: null, orden: null, privada: true },
  { clave: "identidad_en_el_historico", tabla: "corpus_identidad", que: "El enlace entre tu ficha y tu histórico importado.", filtro: null, orden: null, privada: true },
  { clave: "mensajes", tabla: "coach_athlete_messages", que: "El chat con tu entrenador (los adjuntos, como ruta; el enlace para bajarlos va en `ficheros`).", filtro: "athlete_id", orden: "id" },
  { clave: "sitios_del_tiempo", tabla: "athlete_weather_places", que: "Los sitios que guardaste para ver la previsión.", filtro: "athlete_id", orden: "id" },
  { clave: "suscripciones_push", tabla: "push_subscriptions", que: "Los dispositivos donde activaste los avisos (sin sus claves).", filtro: "athlete_id", orden: "id" },
  // TEMPORAL («Mandar una mejora», QUITAR-SUGERENCIAS.md): los fallos e ideas que mandó.
  { clave: "mejoras_enviadas", tabla: "nexo_sugerencias", que: "Las mejoras y fallos que mandaste desde la app.", filtro: "athlete_id", orden: "id" },
  {
    clave: "conexion_intervals",
    tabla: "intervals_icu_connections",
    que: "Tu conexión con intervals.icu (sin la clave de acceso).",
    filtro: "athlete_id",
    orden: null,
    rpc: "icu_status",
  },
  // Los consentimientos (migración 20261110100000): todos los «sí» y «no», con su texto.
  {
    clave: "consentimientos",
    tabla: "consentimientos",
    que: "Cada vez que aceptaste o retiraste un consentimiento (términos, salud, IA), con el texto, la versión y la fecha.",
    filtro: "athlete_ids",
    orden: ["en", "id"],
  },
  // Sección social del grupo (spec grupo-social, migración 20261101160000).
  // Sus ajustes de consentimiento: de todas sus fichas, con su grupo.
  {
    clave: "grupo_ajustes",
    tabla: "grupo_social_ajustes",
    que: "Qué compartes con tu grupo (entrenos, rankings, aportar a las metas).",
    filtro: null,
    orden: ["group_id", "athlete_id"],
    rpc: "grupo_mis_ajustes",
    rpcArgs: "propias",
  },
  // La prueba de lo que consintió y cuándo (RGPD 7.1): lectura directa, su RLS.
  {
    clave: "grupo_consentimientos_historial",
    tabla: "grupo_consentimientos_historial",
    que: "Cada cambio de lo que compartes con tu grupo, con su fecha y versión.",
    filtro: "athlete_ids",
    orden: "id",
  },
  // Sus insignias ganadas, por su RPC (la vitrina del propio atleta).
  {
    clave: "grupo_insignias",
    tabla: "grupo_insignias",
    que: "Tus insignias (también «Meta del mes» y «Récord del grupo»).",
    filtro: null,
    orden: "id",
    rpc: "grupo_insignias_de",
    rpcArgs: "propias",
  },
  // Los aplausos que dio y los comentarios que escribió: sus tablas no tienen
  // lectura directa, así que van por RPC (migración 20261102200000 de
  // entrenos-online), que filtra por auth.uid(). Los borrados salen con el
  // texto vacío, que es lo único que se guarda de ellos.
  {
    clave: "grupo_aplausos_dados",
    tabla: "grupo_aplausos",
    que: "Los aplausos que diste en tu grupo.",
    filtro: null,
    // Sin id propio: su clave es (ítem, autor); el autor no sale, de ahí el desempate.
    orden: ["creado_en", "item_tipo", "item_id", "group_id"],
    rpc: "grupo_mis_aplausos",
    rpcArgs: "propias",
  },
  {
    clave: "grupo_comentarios_escritos",
    tabla: "grupo_comentarios",
    que: "Los comentarios que escribiste en tu grupo.",
    filtro: null,
    orden: ["creado_en", "id"],
    rpc: "grupo_mis_comentarios",
    rpcArgs: "propias",
  },
  // El chat del grupo (migración 20261111100000 de entrenos-online): SOLO lo
  // que escribió él (lo de sus compañeros es de ellos), con sus fotos.
  {
    clave: "grupo_chat_mis_mensajes",
    tabla: "grupo_chat_mensajes",
    que: "Los mensajes que escribiste en el chat de tu grupo (y si se borraron), con sus fotos. Se guardan 12 meses; las fotos, 90 días.",
    filtro: "autor_athlete_ids",
    orden: ["creado_en", "id"],
  },
  {
    clave: "grupo_chat_lecturas",
    tabla: "grupo_chat_lecturas",
    que: "Hasta dónde leíste el chat de tu grupo.",
    filtro: null,
    orden: ["group_id"],
  },
  { clave: "grupo_avisos_recibidos", tabla: "grupo_avisos_enviados", que: "Los avisos del grupo que te mandó la app (aplausos, comentarios, metas, empujón, resumen del mes) y cuándo.", filtro: null, orden: null, privada: true },
  { clave: "grupo_metas_tu_referencia", tabla: "grupo_metas_referencias", que: "Tu referencia en las metas del mes de tu grupo, calculada de tus meses anteriores.", filtro: null, orden: null, privada: true },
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

/** Lo que dio una lectura de una vez (los consentimientos del alta). */
export type LecturaDeSeccion = { filas: Fila[] } | { error: string };

/** Cómo acabó la lectura de una sección, tras dar sus páginas. */
export interface FinDeSeccion {
  error?: string;
  llena?: boolean;
}

/** Un fichero suyo con su enlace de descarga (o el motivo de no tenerlo). */
export interface FicheroDescargable {
  bucket: string;
  ruta: string;
  enlace: string | null;
  motivo?: string;
}

export interface Incompleto {
  seccion: string;
  tabla: string;
  motivo: string;
}

/** De dónde sale todo: la base, en `mis-datos-queries.ts`; una falsa en los tests. */
export interface FuenteDeMisDatos {
  generadoEn: Date;
  cuenta: { email: string | null; creada_en: string | null; ultimo_acceso: string | null };
  ficha: Fila;
  /** Lo que mandó en su alta y su consentimiento (`rgpd_mis_consentimientos`). */
  consentimientosDelAlta(): Promise<LecturaDeSeccion>;
  /** Las páginas de una sección, una a una; al acabar, cómo acabó. */
  paginas(s: SeccionDeMisDatos): AsyncGenerator<Fila[], FinDeSeccion>;
  /** Sus ficheros con enlace firmado (al final: los enlaces caducan). */
  ficheros(): Promise<{ ficheros: FicheroDescargable[]; error?: string }>;
}

const j = (v: unknown) => JSON.stringify(v);

/**
 * El documento, en trozos de texto que juntos son UN JSON válido:
 * `formato`, `cuenta`, `ficha`, `consentimientos_del_alta`, `secciones` (en el
 * orden de `SECCIONES_DE_MIS_DATOS`, fila a fila), `ficheros` e `incompletos`
 * (al final: hasta leerlo todo no se sabe qué faltó).
 */
export async function* trozosDeMisDatos(f: FuenteDeMisDatos): AsyncGenerator<string> {
  const incompletos: Incompleto[] = [];

  yield `{\n"formato": ${j({
    app: "Nexo",
    version: VERSION_MIS_DATOS,
    generado_en: f.generadoEn.toISOString(),
    enlaces_validos_horas: SEGUNDOS_ENLACE_FICHERO / 3600,
  })},\n`;
  yield `"cuenta": ${j(f.cuenta)},\n`;
  yield `"ficha": ${j(sinSecretos(f.ficha))},\n`;

  const alta = await f.consentimientosDelAlta();
  if ("error" in alta) {
    incompletos.push({ seccion: "consentimientos_del_alta", tabla: "altas_pendientes", motivo: alta.error });
    yield `"consentimientos_del_alta": [],\n`;
  } else {
    yield `"consentimientos_del_alta": ${j(alta.filas.map(sinSecretos))},\n`;
  }

  yield `"secciones": {`;
  let primeraSeccion = true;
  for (const s of SECCIONES_DE_MIS_DATOS) {
    yield `${primeraSeccion ? "" : ","}\n${j(s.clave)}: {"tabla": ${j(s.tabla)}, "que": ${j(s.que)}, "filas": [`;
    primeraSeccion = false;
    let primeraFila = true;
    let fin: FinDeSeccion = {};
    try {
      const paginas = f.paginas(s);
      for (;;) {
        const r = await paginas.next();
        if (r.done) {
          fin = r.value ?? {};
          break;
        }
        for (const fila of r.value) {
          yield `${primeraFila ? "\n" : ",\n"}${j(sinSecretos(fila))}`;
          primeraFila = false;
        }
      }
    } catch (e) {
      fin = { error: `No se ha podido leer (${e instanceof Error ? e.message : "error"}).` };
    }
    yield `]}`;
    if (fin.error) incompletos.push({ seccion: s.clave, tabla: s.tabla, motivo: fin.error });
    else if (fin.llena) {
      incompletos.push({ seccion: s.clave, tabla: s.tabla, motivo: "Puede haber más filas; salen las primeras." });
    }
  }
  yield `\n},\n`;

  const fich = await f.ficheros();
  if (fich.error) incompletos.push({ seccion: "ficheros", tabla: "storage.objects", motivo: fich.error });
  yield `"ficheros": ${j(fich.ficheros)},\n`;
  yield `"incompletos": ${j(incompletos)}\n}\n`;
}

/** Motivo legible de un error de lectura; «aún no activada» si la tabla o la RPC no existen todavía. */
export function motivoDeError(e: { code?: string; message: string }): string {
  if (e.code && ["42P01", "42883", "PGRST202", "PGRST205"].includes(e.code)) {
    return `Esta parte aún no está activada en la base (${e.code}).`;
  }
  return `No se ha podido leer (${e.code || e.message}).`;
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
