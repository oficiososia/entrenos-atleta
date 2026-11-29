import { describe, expect, it, vi } from "vitest";

import { claudeDeMentira, herramientaDeMentira, textoDeMentira } from "@/lib/ai/claude-de-mentira";

import { datosDeMuestra } from "./chat-de-muestra";
import { estadoHttpDelTurno, PREGUNTA_DE_SALUD_GUARDADA, RESPUESTA_AUTOMATICA, RESPUESTA_DE_SALUD, SIN_IA_NO_LO_SE } from "./chat-modelo";
import { cargarDatosDelChat, leerConversacion } from "./chat-queries";
import { atenderPregunta, chatConIa } from "./chat-turno";
import { fotoDeLaCarrera } from "./modelo";

/**
 * Una pregunta de principio a fin contra una base FALSA (las mismas llamadas
 * que hace supabase-js) y un cliente de Claude de mentira (`lib/ai/claude-de-mentira.ts`): qué se lee, en qué orden, qué se
 * guarda con el secreto, qué va a `ai_usage` y qué no se registra.
 */

const D = datosDeMuestra();
const INFORME = "11111111-1111-1111-1111-111111111111";

interface Opciones {
  informe?: Record<string, unknown> | null;
  preguntar?: { data: unknown; error: { code: string; message: string } | null };
  /** La fecha de nacimiento de la ficha (por defecto, un adulto); `null` = no consta. */
  nacimiento?: string | null;
}

function baseFalsa(o: Opciones = {}) {
  const inserts: Array<{ tabla: string; fila: unknown }> = [];
  const rpcs: Array<{ fn: string; args: Record<string, unknown> }> = [];
  const informe =
    o.informe === undefined
      ? {
          id: INFORME,
          athlete_id: "a1",
          catalogo_id: D.carrera.id,
          estado: "listo",
          version: 1,
          // La fila entregada lleva la foto de la carrera y el entorno guardado al generar: el chat no lee nada más.
          entradas: { respuestas: {}, carrera: fotoDeLaCarrera(D.carrera), entorno: { fecha: null, referencia: "salida", lugares: D.entorno } },
          cifras: D.cifras,
        }
      : o.informe;
  const filas: Record<string, (columnas: string) => { data: unknown; error: unknown }> = {
    informes_carrera: () => ({ data: informe, error: null }),
    athletes: () => ({ data: { birthdate: o.nacimiento === undefined ? "1990-05-01" : o.nacimiento }, error: null }),
    chat_carrera_mensajes: () => ({
      data: [
        { id: "m2", rol: "asistente", texto: "Cierra a las 07:45.", citas: [], herramientas: [], created_at: "2027-01-10T10:00:01Z" },
        { id: "m1", rol: "atleta", texto: "¿Consigna?", citas: [], herramientas: [], created_at: "2027-01-10T10:00:00Z" },
      ],
      error: null,
    }),
  };
  const cliente = {
    from(tabla: string) {
      let columnas = "";
      const q = {
        select(c: string) {
          columnas = c;
          return q;
        },
        eq: () => q,
        order: () => q,
        limit: () => Promise.resolve(filas[tabla]!(columnas)),
        maybeSingle: () => Promise.resolve(filas[tabla]!(columnas)),
        then: (r: (x: unknown) => unknown) => Promise.resolve(filas[tabla]!(columnas)).then(r),
        insert(fila: unknown) {
          inserts.push({ tabla, fila });
          return Promise.resolve({ error: null });
        },
      };
      return q;
    },
    async rpc(fn: string, args: Record<string, unknown> = {}) {
      rpcs.push({ fn, args });
      if (fn === "chat_carrera_preguntar") return o.preguntar ?? { data: { resultado: "ok", pregunta_id: "p1", restantes: 7, historial: [] }, error: null };
      return { data: "r1", error: null };
    },
  };
  return { cliente, inserts, rpcs };
}

const claudeQueContesta = () =>
  claudeDeMentira([
    { content: [herramientaDeMentira("logistica", { clave: "consigna" })], stop_reason: "tool_use", usage: { input_tokens: 500, output_tokens: 20 } },
    { content: [textoDeMentira("La consigna cierra a las 07:45.")], stop_reason: "end_turn", usage: { input_tokens: 600, output_tokens: 15 } },
  ]);

describe("cargarDatosDelChat", () => {
  it("la fila entregada: la foto con su logística y el entorno guardado", async () => {
    const { cliente } = baseFalsa();
    const r = await cargarDatosDelChat(cliente, INFORME);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.datos.carrera.logistica?.consigna?.cierre).toBe("07:45");
    expect(r.datos.entorno).toHaveLength(D.entorno.length);
    expect(r.datos.entorno[0]!.referencia).toBe("salida");
  });

  it("uno que no es suyo (la RLS no lo da) o sin hacer", async () => {
    expect(await cargarDatosDelChat(baseFalsa({ informe: null }).cliente, INFORME)).toEqual({ ok: false, motivo: "no_es_tuyo" });
    expect(await cargarDatosDelChat(baseFalsa({ informe: { id: INFORME, estado: "pendiente", catalogo_id: "c" } }).cliente, INFORME)).toEqual({
      ok: false,
      motivo: "informe_no_listo",
    });
  });
});

describe("atenderPregunta", () => {
  it("pregunta (tope en la base), responde, guarda con el secreto y apunta el gasto del atleta sin texto", async () => {
    const { cliente, rpcs, inserts } = baseFalsa();
    const r = await atenderPregunta({ cliente, userId: "u1", informeId: INFORME, texto: " ¿A qué hora cierra la consigna? ", claude: claudeQueContesta().cliente, secreto: "s".repeat(24) });
    expect(r).toEqual({
      ok: true,
      respuesta: { texto: "La consigna cierra a las 07:45.", citas: [{ tipo: "ficha", texto: "zurichmaratonsevilla.es", url: "https://www.zurichmaratonsevilla.es/guia-del-corredor" }], tablas: [], restantes: 7 },
    });
    expect(rpcs.map((x) => x.fn)).toEqual(["chat_carrera_preguntar", "chat_carrera_responder"]);
    expect(rpcs[1]!.args).toMatchObject({ p_secreto: "s".repeat(24), p_pregunta_id: "p1", p_texto: "La consigna cierra a las 07:45.", p_rechazo: null, p_modelo: "anthropic/claude-opus-5-5" });
    expect(inserts).toEqual([
      {
        tabla: "ai_usage",
        fila: expect.objectContaining({ user_id: "u1", task: "race_chat", kind: "chat", model: "anthropic/claude-opus-5-5", prompt_tokens: 1100, completion_tokens: 35 }),
      },
    ]);
    expect(JSON.stringify(inserts)).not.toContain("consigna");
  });

  it("el tope: no llama al modelo y dice cuándo vuelve a poder", async () => {
    const { cliente: claude, peticiones } = claudeQueContesta();
    const { cliente, rpcs } = baseFalsa({ preguntar: { data: { resultado: "tope", vuelve_a: "2027-01-11T09:00:00Z" }, error: null } });
    expect(await atenderPregunta({ cliente, userId: "u1", informeId: INFORME, texto: "¿?", claude, secreto: "x" })).toEqual({ ok: false, motivo: "tope", vuelveA: "2027-01-11T09:00:00Z" });
    expect(peticiones).toHaveLength(0);
    expect(rpcs.map((x) => x.fn)).toEqual(["chat_carrera_preguntar"]);
  });

  it("el tope GLOBAL (o de gasto) de la base: no llama al modelo y lo dice (429)", async () => {
    const { cliente: claude, peticiones } = claudeQueContesta();
    const { cliente, rpcs } = baseFalsa({ preguntar: { data: { resultado: "tope_global" }, error: null } });
    const r = await atenderPregunta({ cliente, userId: "u1", informeId: INFORME, texto: "¿?", claude, secreto: "x" });
    expect(r).toEqual({ ok: false, motivo: "tope_global" });
    expect(estadoHttpDelTurno(r)).toBe(429);
    expect(peticiones).toHaveLength(0);
    expect(rpcs.map((x) => x.fn)).toEqual(["chat_carrera_preguntar"]);
  });

  it("un informe ajeno no cuenta ni gasta; sin la migración, «sin activar»", async () => {
    const { cliente, rpcs } = baseFalsa({ informe: null });
    expect(await atenderPregunta({ cliente, userId: "u1", informeId: INFORME, texto: "hola", claude: claudeQueContesta().cliente, secreto: "x" })).toEqual({ ok: false, motivo: "no_es_tuyo" });
    expect(rpcs).toEqual([]);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const sin = baseFalsa({ preguntar: { data: null, error: { code: "PGRST202", message: "Could not find the function" } } });
    expect(await atenderPregunta({ cliente: sin.cliente, userId: "u1", informeId: INFORME, texto: "hola", claude: claudeQueContesta().cliente, secreto: "x" })).toEqual({
      ok: false,
      motivo: "sin_activar",
    });
    error.mockRestore();
  });

  it("una pregunta de SALUD: cuenta para el tope, NO llama a Claude, guarda el texto fijo y no gasta (auditoría legal A-2)", async () => {
    const { cliente: claude, peticiones } = claudeQueContesta();
    const { cliente, rpcs, inserts } = baseFalsa();
    const r = await atenderPregunta({ cliente, userId: "u1", informeId: INFORME, texto: "Tomo ibuprofeno, ¿lo tomo en carrera?", claude, secreto: "s".repeat(24) });
    expect(r).toEqual({ ok: true, respuesta: { texto: RESPUESTA_DE_SALUD, citas: [], tablas: [], restantes: 7 } });
    expect(peticiones).toHaveLength(0);
    expect(rpcs.map((x) => x.fn)).toEqual(["chat_carrera_preguntar", "chat_carrera_responder"]);
    // La puerta va ANTES de guardar: de la pregunta solo queda la marca, nunca su texto (VALIDACION-DATOS §5).
    expect(rpcs[0]!.args).toEqual({ p_informe_id: INFORME, p_texto: PREGUNTA_DE_SALUD_GUARDADA });
    expect(JSON.stringify(rpcs)).not.toMatch(/ibuprofeno/i);
    expect(rpcs[1]!.args).toMatchObject({ p_texto: RESPUESTA_DE_SALUD, p_rechazo: "salud", p_modelo: null, p_coste_usd: null });
    expect(inserts).toEqual([]);
  });

  it("una pregunta que no es de salud se guarda tal cual", async () => {
    const { cliente, rpcs } = baseFalsa();
    await atenderPregunta({ cliente, userId: "u1", informeId: INFORME, texto: "¿A qué hora cierra la consigna?", claude: claudeQueContesta().cliente, secreto: "s".repeat(24) });
    expect(rpcs[0]!.args).toEqual({ p_informe_id: INFORME, p_texto: "¿A qué hora cierra la consigna?" });
  });
});

describe("atenderPregunta: la IA solo con adultos (VALIDACION-DATOS §6)", () => {
  const conAdulto = (nacimiento: string | null, adulto?: boolean) =>
    baseFalsa({
      nacimiento,
      informe: {
        id: INFORME,
        athlete_id: "a1",
        catalogo_id: D.carrera.id,
        estado: "listo",
        version: 1,
        entradas: { respuestas: {}, carrera: fotoDeLaCarrera(D.carrera), entorno: { fecha: null, referencia: "salida", lugares: D.entorno }, ...(adulto === undefined ? {} : { atleta: { adulto } }) },
        cifras: D.cifras,
      },
    });

  it("un menor (por su fecha) no habla con Claude: contestan las reglas, sin gasto", async () => {
    const { cliente: claude, peticiones } = claudeQueContesta();
    const hace = (anios: number) => `${new Date().getUTCFullYear() - anios}-01-01`;
    const { cliente, rpcs, inserts } = conAdulto(hace(16), true);
    const r = await atenderPregunta({ cliente, userId: "u1", informeId: INFORME, texto: "¿A qué hora cierra la consigna?", claude, secreto: "s".repeat(24) });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.respuesta.texto.startsWith("Respuesta automática, sin IA")).toBe(true);
    expect(peticiones).toHaveLength(0);
    expect(rpcs[1]!.args).toMatchObject({ p_rechazo: "sin_ia", p_modelo: null });
    expect(inserts).toEqual([]);
  });

  it("sin fecha, manda el `adulto` del informe; sin saberlo, NO (falla cerrado)", async () => {
    const a = claudeQueContesta();
    await atenderPregunta({ cliente: conAdulto(null, true).cliente, userId: "u1", informeId: INFORME, texto: "¿Consigna?", claude: a.cliente, secreto: "s".repeat(24) });
    expect(a.peticiones.length).toBeGreaterThan(0);
    const b = claudeQueContesta();
    await atenderPregunta({ cliente: conAdulto(null).cliente, userId: "u1", informeId: INFORME, texto: "¿Consigna?", claude: b.cliente, secreto: "s".repeat(24) });
    expect(b.peticiones).toHaveLength(0);
    const c = claudeQueContesta();
    await atenderPregunta({ cliente: conAdulto("1990-05-01", false).cliente, userId: "u1", informeId: INFORME, texto: "¿Consigna?", claude: c.cliente, secreto: "s".repeat(24) });
    expect(c.peticiones).toHaveLength(0);
  });

  it("chatConIa: adulto, cliente y secreto, los tres", () => {
    const claude = claudeQueContesta().cliente;
    expect(chatConIa({ adulto: true, claude, secreto: "s" })).toBe(true);
    expect(chatConIa({ adulto: false, claude, secreto: "s" })).toBe(false);
    expect(chatConIa({ adulto: true, claude: null, secreto: "s" })).toBe(false);
    expect(chatConIa({ adulto: true, claude, secreto: null })).toBe(false);
  });
});

describe("atenderPregunta SIN IA (QA 29-nov)", () => {
  const conSecciones = (secciones: unknown[]) => {
    return baseFalsa({
      informe: {
        id: INFORME,
        athlete_id: "a1",
        catalogo_id: D.carrera.id,
        estado: "listo",
        version: 1,
        entradas: { respuestas: {}, carrera: fotoDeLaCarrera(D.carrera), entorno: { fecha: null, referencia: "salida", lugares: D.entorno } },
        cifras: D.cifras,
        secciones,
      },
    });
  };
  const LOGISTICA = { clave: "logistica", titulo: "Logística", texto: "Recoge el dorsal en la feria.", fuentes: [], origen: "reglas", visible: true };

  it("sin Claude: pasa por el tope de la base, contesta por reglas con el texto del informe, lo guarda y NO apunta gasto", async () => {
    const { cliente, rpcs, inserts } = conSecciones([LOGISTICA]);
    const r = await atenderPregunta({ cliente, userId: "u1", informeId: INFORME, texto: "¿Dónde recojo el dorsal?", claude: null, secreto: "s".repeat(24) });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.respuesta.texto).toContain(RESPUESTA_AUTOMATICA);
    expect(r.respuesta.texto).toContain("«Recoge el dorsal en la feria.»");
    expect(r.respuesta.restantes).toBe(7);
    expect(rpcs.map((x) => x.fn)).toEqual(["chat_carrera_preguntar", "chat_carrera_responder"]);
    expect(rpcs[1]!.args).toMatchObject({ p_rechazo: "sin_ia", p_modelo: null, p_coste_usd: null });
    expect(inserts).toEqual([]);
  });

  it("con Claude pero sin el secreto para guardar: por reglas (gratis) y sin guardar la respuesta", async () => {
    const { cliente: claude, peticiones } = claudeQueContesta();
    const { cliente, rpcs } = conSecciones([LOGISTICA]);
    const r = await atenderPregunta({ cliente, userId: "u1", informeId: INFORME, texto: "¿Dónde recojo el dorsal?", claude, secreto: null });
    expect(r.ok).toBe(true);
    expect(peticiones).toHaveLength(0);
    expect(rpcs.map((x) => x.fn)).toEqual(["chat_carrera_preguntar"]);
  });

  it("sin IA y sin saberlo: «Pregúntaselo a tu entrenador»; el tope de la base manda igual", async () => {
    const { cliente } = conSecciones([LOGISTICA]);
    const r = await atenderPregunta({ cliente, userId: "u1", informeId: INFORME, texto: "¿Quién ganó el año pasado?", claude: null, secreto: "s".repeat(24) });
    expect(r).toMatchObject({ ok: true, respuesta: { texto: SIN_IA_NO_LO_SE } });
    const tope = baseFalsa({ preguntar: { data: { resultado: "tope", vuelve_a: null }, error: null } });
    expect(await atenderPregunta({ cliente: tope.cliente, userId: "u1", informeId: INFORME, texto: "¿Dorsal?", claude: null, secreto: null })).toEqual({ ok: false, motivo: "tope", vuelveA: null });
  });
});

describe("leerConversacion", () => {
  it("del más antiguo al más nuevo", async () => {
    const r = await leerConversacion(baseFalsa().cliente, INFORME);
    expect(r?.map((m) => m.id)).toEqual(["m1", "m2"]);
  });
});
