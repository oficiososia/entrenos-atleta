import { describe, expect, it } from "vitest";

import {
  CAMPOS_SECRETOS,
  SECCIONES_DE_MIS_DATOS,
  VERSION_MIS_DATOS,
  motivoDeError,
  nombreDelFichero,
  sinSecretos,
  trozosDeMisDatos,
  type FicheroDescargable,
  type FinDeSeccion,
  type FuenteDeMisDatos,
  type LecturaDeSeccion,
  type SeccionDeMisDatos,
} from "./mis-datos";

type Fila = Record<string, unknown>;
type Guion = { paginas?: Fila[][]; fin?: FinDeSeccion; lanza?: string };

function fuente(
  guion: Record<string, Guion> = {},
  extra: { alta?: LecturaDeSeccion; ficheros?: { ficheros: FicheroDescargable[]; error?: string } } = {},
): FuenteDeMisDatos & { pedidas: string[] } {
  const pedidas: string[] = [];
  return {
    pedidas,
    generadoEn: new Date("2026-11-01T22:30:00Z"),
    cuenta: { email: "carla@example.com", creada_en: "2026-08-01T10:00:00Z", ultimo_acceso: null },
    ficha: { id: "a1", first_name: "Carla", coach_notes: "nota", access_token: "TOKEN" },
    consentimientosDelAlta: async () => extra.alta ?? { filas: [] },
    async *paginas(s: SeccionDeMisDatos): AsyncGenerator<Fila[], FinDeSeccion> {
      pedidas.push(s.clave);
      const g = guion[s.clave] ?? {};
      if (g.lanza) throw new Error(g.lanza);
      for (const p of g.paginas ?? []) yield p;
      return g.fin ?? {};
    },
    ficheros: async () => extra.ficheros ?? { ficheros: [] },
  };
}

async function documento(f: FuenteDeMisDatos) {
  let texto = "";
  for await (const t of trozosDeMisDatos(f)) texto += t;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- un JSON leído en un test
  return { texto, doc: JSON.parse(texto) as Record<string, any> };
}

describe("qué entra en «mis datos»", () => {
  it("lo pedido por la auditoría: series de las actividades (GPS, vueltas), TrainingPeaks, marcas, grupo, avisos, sugerencias, consentimientos", () => {
    const tablas = SECCIONES_DE_MIS_DATOS.map((s) => s.tabla);
    for (const t of [
      "workout_assignments",
      "informes_carrera",
      "chat_carrera_mensajes",
      "intervals_activities",
      "intervals_activity_details",
      "trainingpeaks_activities",
      "trainingpeaks_detalle",
      "trainingpeaks_mmp",
      "athlete_picos",
      "activity_sparklines",
      "athlete_injuries",
      "injury_adjustments",
      "athlete_family_progress",
      "group_slot_overrides",
      "sugerencias_decisiones",
      "corpus_identidad",
      "coach_athlete_messages",
      "athlete_weather_places",
      "actividad_trazas",
      "athlete_routes",
      "segmentos",
      "segmento_pasos",
      "push_subscriptions",
      "nexo_sugerencias",
      "consentimientos",
      "grupo_social_ajustes",
      "grupo_consentimientos_historial",
      "grupo_insignias",
      "grupo_aplausos",
      "grupo_comentarios",
      "grupo_avisos_enviados",
      "grupo_metas_referencias",
    ]) {
      expect(tablas).toContain(t);
    }
    // Cada sección dice qué es.
    for (const s of SECCIONES_DE_MIS_DATOS) expect(s.que.length).toBeGreaterThan(10);
  });

  it("claves sin repetir; paginadas por columna estable o por la RPC privada; páginas pequeñas en lo pesado", () => {
    const claves = SECCIONES_DE_MIS_DATOS.map((s) => s.clave);
    expect(new Set(claves).size).toBe(claves.length);
    for (const t of ["workout_assignments", "intervals_activities", "coach_athlete_messages", "intervals_activity_details", "trainingpeaks_activities"]) {
      expect(SECCIONES_DE_MIS_DATOS.find((s) => s.tabla === t)?.orden).not.toBeNull();
    }
    expect(SECCIONES_DE_MIS_DATOS.find((s) => s.tabla === "intervals_activity_details")!.pagina).toBeLessThanOrEqual(10);
    // Las que el atleta no lee con su sesión van por la RPC privada.
    for (const t of ["athlete_injuries", "injury_adjustments", "grupo_avisos_enviados", "grupo_metas_referencias"]) {
      expect(SECCIONES_DE_MIS_DATOS.find((s) => s.tabla === t)?.privada).toBe(true);
    }
  });

  it("un JSON válido, en orden, con cada sección (tabla, qué es, filas) y sin claves", async () => {
    const f = fuente({
      suscripciones_push: {
        paginas: [[{ id: "s1", endpoint: "https://push/x", p256dh: "CLAVE", auth: "SECRETO", user_agent: "Safari" }]],
      },
      conexion_intervals: { paginas: [[{ athlete_id: "a1", access_token: "TOKEN", scope: "ACTIVITY:WRITE" }]] },
      series_de_actividades_intervals: {
        paginas: [
          [{ activity_id: "i1", streams: { latlng: [[40.4, -3.7]], heartrate: [120] }, laps: [{ n: 1 }] }],
          [{ activity_id: "i2", streams: { watts: [200] }, laps: [] }],
        ],
      },
    });
    const { texto, doc } = await documento(f);
    expect(doc.formato).toMatchObject({ app: "Nexo", version: VERSION_MIS_DATOS, generado_en: "2026-11-01T22:30:00.000Z" });
    expect(doc.ficha).toEqual({ id: "a1", first_name: "Carla", coach_notes: "nota" });
    expect(Object.keys(doc.secciones)).toEqual(SECCIONES_DE_MIS_DATOS.map((s) => s.clave));
    expect(f.pedidas).toEqual(SECCIONES_DE_MIS_DATOS.map((s) => s.clave));
    expect(doc.secciones.suscripciones_push.filas).toEqual([{ id: "s1", endpoint: "https://push/x", user_agent: "Safari" }]);
    expect(doc.secciones.conexion_intervals.filas).toEqual([{ athlete_id: "a1", scope: "ACTIVITY:WRITE" }]);
    expect(doc.secciones.series_de_actividades_intervals).toMatchObject({ tabla: "intervals_activity_details" });
    expect(doc.secciones.series_de_actividades_intervals.filas.map((r: Fila) => r.activity_id)).toEqual(["i1", "i2"]);
    expect(doc.secciones.series_de_actividades_intervals.filas[0].streams.latlng).toEqual([[40.4, -3.7]]);
    expect(doc.incompletos).toEqual([]);
    expect(texto).not.toMatch(/CLAVE|SECRETO|TOKEN/);
    expect(sinSecretos({ token: 1, a: 2 })).toEqual({ a: 2 });
    expect(CAMPOS_SECRETOS.has("endpoint")).toBe(false);
    expect(SECCIONES_DE_MIS_DATOS.find((s) => s.tabla === "intervals_icu_connections")?.rpc).toBe("icu_status");
  });

  it("los ficheros salen con su enlace de 24 h (o el motivo de no tenerlo)", async () => {
    const { doc } = await documento(
      fuente(
        { mensajes: { paginas: [[{ id: "m1", body: "", attachment_path: "a1/f.jpg" }]] } },
        {
          ficheros: {
            ficheros: [
              { bucket: "chat-adjuntos", ruta: "a1/f.jpg", enlace: "https://firmado" },
              { bucket: "athlete-photos", ruta: "c/a1/avatar.jpg", enlace: null, motivo: "No se ha podido firmar." },
            ],
          },
        },
      ),
    );
    expect(doc.secciones.mensajes.filas).toEqual([{ id: "m1", body: "", attachment_path: "a1/f.jpg" }]);
    expect(doc.ficheros).toHaveLength(2);
    expect(doc.formato.enlaces_validos_horas).toBe(24);
  });

  it("lo que no se pudo leer va a `incompletos` con su motivo, nunca como vacío; lo leído hasta el fallo se queda", async () => {
    const { doc } = await documento(
      fuente(
        {
          lesiones: { fin: { error: "Esta parte aún no está activada en la base (PGRST202)." } },
          umbrales: { paginas: [[{ i: 1 }]], fin: { llena: true } },
          sesiones: { paginas: [[{ id: "w1" }]], fin: { error: "No se ha podido leer (57014)." } },
          planes: { lanza: "red caída" },
        },
        { alta: { error: "No se ha podido leer (PGRST202)." }, ficheros: { ficheros: [], error: "No se ha podido leer (x)." } },
      ),
    );
    expect(doc.secciones.sesiones.filas).toEqual([{ id: "w1" }]);
    expect(doc.incompletos).toEqual([
      { seccion: "consentimientos_del_alta", tabla: "altas_pendientes", motivo: "No se ha podido leer (PGRST202)." },
      { seccion: "sesiones", tabla: "workout_assignments", motivo: "No se ha podido leer (57014)." },
      { seccion: "planes", tabla: "periodizations", motivo: "No se ha podido leer (red caída)." },
      { seccion: "lesiones", tabla: "athlete_injuries", motivo: "Esta parte aún no está activada en la base (PGRST202)." },
      { seccion: "umbrales", tabla: "athlete_thresholds", motivo: "Puede haber más filas; salen las primeras." },
      { seccion: "ficheros", tabla: "storage.objects", motivo: "No se ha podido leer (x)." },
    ]);
  });

  it("los motivos: «aún no activada» si falta la tabla o la RPC; si no, el código", () => {
    expect(motivoDeError({ code: "PGRST205", message: "x" })).toMatch(/aún no está activada/);
    expect(motivoDeError({ code: "42883", message: "x" })).toMatch(/aún no está activada/);
    expect(motivoDeError({ code: "42501", message: "x" })).toBe("No se ha podido leer (42501).");
    expect(motivoDeError({ message: "fallo" })).toBe("No se ha podido leer (fallo).");
  });

  it("la sección social del grupo: solo por sus RPC o su policy, de todas sus fichas", () => {
    const por = (t: string) => SECCIONES_DE_MIS_DATOS.find((s) => s.tabla === t);
    expect(por("grupo_social_ajustes")).toMatchObject({ rpc: "grupo_mis_ajustes", rpcArgs: "propias" });
    expect(por("grupo_insignias")).toMatchObject({ rpc: "grupo_insignias_de", rpcArgs: "propias" });
    expect(por("grupo_consentimientos_historial")).toMatchObject({ filtro: "athlete_ids", orden: "id" });
    expect(por("grupo_aplausos")).toMatchObject({ rpc: "grupo_mis_aplausos", rpcArgs: "propias", filtro: null });
    expect(por("grupo_comentarios")).toMatchObject({ rpc: "grupo_mis_comentarios", rpcArgs: "propias", filtro: null });
  });

  it("nombre del fichero (día de Madrid)", () => {
    expect(nombreDelFichero(new Date("2026-11-01T23:30:00Z"))).toBe("mis-datos-nexo-2026-11-02.json");
    expect(nombreDelFichero(new Date("2026-11-01T10:00:00Z"))).toBe("mis-datos-nexo-2026-11-01.json");
  });
});
