import { describe, expect, it } from "vitest";

import {
  CAMPOS_SECRETOS,
  FILAS_POR_PAGINA,
  SECCIONES_DE_MIS_DATOS,
  componerMisDatos,
  nombreDelFichero,
  sinSecretos,
  type EntradaDeMisDatos,
  type LecturaDeSeccion,
} from "./mis-datos";

const todasVacias = (): Record<string, LecturaDeSeccion> =>
  Object.fromEntries(SECCIONES_DE_MIS_DATOS.map((s) => [s.clave, { filas: [] }]));

function entrada(cambios: Partial<EntradaDeMisDatos> = {}): EntradaDeMisDatos {
  return {
    generadoEn: new Date("2026-11-01T22:30:00Z"),
    cuenta: { email: "carla@example.com", creada_en: "2026-08-01T10:00:00Z", ultimo_acceso: null },
    ficha: { id: "a1", first_name: "Carla", coach_notes: "nota" },
    lecturas: todasVacias(),
    consentimientos: { filas: [] },
    ...cambios,
  };
}

describe("qué entra en «mis datos»", () => {
  it("lo pedido: ficha, sesiones, actividades, lesiones, mensajes, sitios del tiempo, push y consentimientos", () => {
    const tablas = SECCIONES_DE_MIS_DATOS.map((s) => s.tabla);
    for (const t of [
      "workout_assignments",
      "intervals_activities",
      "athlete_injuries",
      "coach_athlete_messages",
      "athlete_weather_places",
      "push_subscriptions",
    ]) {
      expect(tablas).toContain(t);
    }
    const doc = componerMisDatos(entrada());
    expect(doc.ficha).toMatchObject({ first_name: "Carla" });
    expect(doc.consentimientos).toEqual([]);
    expect(Object.keys(doc.secciones)).toEqual(SECCIONES_DE_MIS_DATOS.map((s) => s.clave));
  });

  it("claves sin repetir y paginadas por una columna estable cuando la tabla puede ser larga", () => {
    const claves = SECCIONES_DE_MIS_DATOS.map((s) => s.clave);
    expect(new Set(claves).size).toBe(claves.length);
    for (const t of ["workout_assignments", "intervals_activities", "coach_athlete_messages"]) {
      expect(SECCIONES_DE_MIS_DATOS.find((s) => s.tabla === t)?.orden).not.toBeNull();
    }
  });

  it("las suscripciones push salen sin sus claves y la conexión de intervals.icu sin su token", () => {
    const doc = componerMisDatos(
      entrada({
        lecturas: {
          ...todasVacias(),
          suscripciones_push: {
            filas: [{ id: "s1", endpoint: "https://push/x", p256dh: "CLAVE", auth: "SECRETO", user_agent: "Safari" }],
          },
          conexion_intervals: { filas: [{ athlete_id: "a1", access_token: "TOKEN", scope: "ACTIVITY:WRITE" }] },
        },
      }),
    );
    expect(doc.secciones.suscripciones_push.filas).toEqual([{ id: "s1", endpoint: "https://push/x", user_agent: "Safari" }]);
    expect(doc.secciones.conexion_intervals.filas).toEqual([{ athlete_id: "a1", scope: "ACTIVITY:WRITE" }]);
    expect(JSON.stringify(doc)).not.toMatch(/CLAVE|SECRETO|TOKEN/);
    expect(sinSecretos({ token: 1, a: 2 })).toEqual({ a: 2 });
    expect(CAMPOS_SECRETOS.has("endpoint")).toBe(false);
    // Y el token de intervals.icu ni siquiera se pide: va por su RPC de estado.
    expect(SECCIONES_DE_MIS_DATOS.find((s) => s.tabla === "intervals_icu_connections")?.rpc).toBe("icu_status");
  });

  it("los mensajes llevan la ruta del adjunto, no el fichero", () => {
    const doc = componerMisDatos(
      entrada({
        lecturas: {
          ...todasVacias(),
          mensajes: { filas: [{ id: "m1", body: "", attachment_path: "a1/f.jpg", attachment_kind: "image" }] },
        },
      }),
    );
    expect(doc.secciones.mensajes).toEqual({
      tabla: "coach_athlete_messages",
      filas: [{ id: "m1", body: "", attachment_path: "a1/f.jpg", attachment_kind: "image" }],
    });
  });

  it("lo que no se pudo leer va a `incompletos` con su motivo, nunca como vacío", () => {
    const doc = componerMisDatos(
      entrada({
        lecturas: {
          ...todasVacias(),
          lesiones: { error: "No se ha podido leer (42501)." },
          umbrales: { filas: Array.from({ length: FILAS_POR_PAGINA }, (_, i) => ({ i })), llena: true },
        },
        consentimientos: { error: "No se ha podido leer (PGRST202)." },
      }),
    );
    expect(doc.secciones.lesiones).toBeUndefined();
    expect(doc.secciones.umbrales.filas).toHaveLength(FILAS_POR_PAGINA);
    expect(doc.incompletos).toEqual([
      { seccion: "lesiones", tabla: "athlete_injuries", motivo: "No se ha podido leer (42501)." },
      { seccion: "umbrales", tabla: "athlete_thresholds", motivo: `Puede haber más de ${FILAS_POR_PAGINA} filas; salen las primeras.` },
      { seccion: "consentimientos", tabla: "altas_pendientes", motivo: "No se ha podido leer (PGRST202)." },
    ]);
    const sinLeer = componerMisDatos(entrada({ lecturas: {} }));
    expect(sinLeer.incompletos).toHaveLength(SECCIONES_DE_MIS_DATOS.length);
  });

  it("la sección social del grupo: ajustes, historial de consentimientos, insignias, aplausos dados y comentarios escritos, de todas sus fichas", () => {
    const por = (t: string) => SECCIONES_DE_MIS_DATOS.find((s) => s.tabla === t);
    // Ajustes e insignias por RPC sin argumentos (auth.uid() = todas sus fichas).
    expect(por("grupo_social_ajustes")).toMatchObject({ rpc: "grupo_mis_ajustes", rpcArgs: "propias" });
    expect(por("grupo_insignias")).toMatchObject({ rpc: "grupo_insignias_de", rpcArgs: "propias" });
    // El historial por su policy, contra todas sus fichas.
    expect(por("grupo_consentimientos_historial")).toMatchObject({ filtro: "athlete_ids", orden: "id" });
    // Aplausos y comentarios sin lectura directa: solo por sus RPC (solo lo propio).
    expect(por("grupo_aplausos")).toMatchObject({ rpc: "grupo_mis_aplausos", rpcArgs: "propias", filtro: null });
    expect(por("grupo_comentarios")).toMatchObject({ rpc: "grupo_mis_comentarios", rpcArgs: "propias", filtro: null });

    const doc = componerMisDatos(
      entrada({
        lecturas: {
          ...todasVacias(),
          grupo_ajustes: { filas: [{ athlete_id: "a1", group_nombre: "Club", comparte_entrenos: true }] },
          grupo_consentimientos_historial: { filas: [{ id: "h1", athlete_id: "a1", en_rankings: true }] },
          grupo_insignias: { filas: [{ id: "i1", athlete_id: "a1", clave: "racha_4", periodo: "2026-W45" }] },
          grupo_aplausos_dados: { filas: [{ item_tipo: "sesion", item_id: "x1", dueno_athlete_id: "a2", group_id: "g1" }] },
          grupo_comentarios_escritos: {
            filas: [{ id: "c1", item_tipo: "sesion", item_id: "x1", group_id: "g1", cuerpo: "", borrado_en: "2026-11-01T10:00:00Z" }],
          },
        },
      }),
    );
    expect(doc.secciones.grupo_ajustes).toEqual({
      tabla: "grupo_social_ajustes",
      filas: [{ athlete_id: "a1", group_nombre: "Club", comparte_entrenos: true }],
    });
    expect(doc.secciones.grupo_consentimientos_historial.filas).toHaveLength(1);
    expect(doc.secciones.grupo_insignias.filas[0]).toMatchObject({ clave: "racha_4" });
    expect(doc.secciones.grupo_aplausos_dados.tabla).toBe("grupo_aplausos");
    expect(doc.secciones.grupo_aplausos_dados.filas).toHaveLength(1);
    expect(doc.secciones.grupo_comentarios_escritos.filas[0]).toMatchObject({ id: "c1", cuerpo: "" });
  });

  it("si fallan las RPC de aplausos o comentarios, va a `incompletos`, nunca como vacío", () => {
    const doc = componerMisDatos(
      entrada({
        lecturas: {
          ...todasVacias(),
          grupo_aplausos_dados: { error: "No se ha podido leer (PGRST202)." },
          grupo_comentarios_escritos: { error: "No se ha podido leer (42883)." },
        },
      }),
    );
    expect(doc.secciones.grupo_aplausos_dados).toBeUndefined();
    expect(doc.secciones.grupo_comentarios_escritos).toBeUndefined();
    expect(doc.incompletos).toEqual([
      { seccion: "grupo_aplausos_dados", tabla: "grupo_aplausos", motivo: "No se ha podido leer (PGRST202)." },
      { seccion: "grupo_comentarios_escritos", tabla: "grupo_comentarios", motivo: "No se ha podido leer (42883)." },
    ]);
  });

  it("formato y nombre del fichero (día de Madrid)", () => {
    const doc = componerMisDatos(entrada());
    expect(doc.formato).toEqual({ app: "Nexo", version: 1, generado_en: "2026-11-01T22:30:00.000Z" });
    expect(nombreDelFichero(new Date("2026-11-01T23:30:00Z"))).toBe("mis-datos-nexo-2026-11-02.json");
    expect(nombreDelFichero(new Date("2026-11-01T10:00:00Z"))).toBe("mis-datos-nexo-2026-11-01.json");
  });
});
