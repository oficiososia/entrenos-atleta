// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  aplaudir,
  borrarComentario,
  comentar,
  cuerpoDeComentario,
  guardarAjustes,
  mensajeDeError,
} from "@/lib/grupo-social/escrituras";
import { PARAMETROS_GRUPO_SOCIAL } from "@/lib/grupo-social/parametros";

function supa(res: { data: unknown; error: { message: string } | null }) {
  const llamadas: Array<[string, unknown]> = [];
  return {
    llamadas,
    rpc: ((fn: string, args?: unknown) => {
      llamadas.push([fn, args]);
      return Promise.resolve(res);
    }) as never,
  };
}

describe("escrituras del grupo", () => {
  it("guardar manda los tres valores y la versión vigente (también al decir que no)", async () => {
    const s = supa({ data: null, error: null });
    await expect(guardarAjustes(s, "a1", { comparteEntrenos: false, comparteInsignias: false, enRankings: false })).resolves.toEqual({ ok: true });
    expect(s.llamadas[0]).toEqual([
      "grupo_guardar_ajustes",
      {
        p_comparte_entrenos: false,
        p_comparte_insignias: false,
        p_en_rankings: false,
        p_version: PARAMETROS_GRUPO_SOCIAL.versionConsentimiento,
        p_athlete_id: "a1",
      },
    ]);
  });

  it("un menor no puede activar: el error se lee", async () => {
    const s = supa({ data: null, error: { message: "grupo_social: menor" } });
    const r = await guardarAjustes(s, "a1", { comparteEntrenos: true, comparteInsignias: false, enRankings: false });
    expect(r).toEqual({ ok: false, error: "Los menores de 16 años no pueden participar en el grupo." });
  });

  it("aplaudir devuelve el recuento; aplaudirse a uno mismo se explica", async () => {
    await expect(aplaudir(supa({ data: 4, error: null }), "sesion", "x")).resolves.toEqual({ ok: true, aplausos: 4 });
    await expect(aplaudir(supa({ data: null, error: { message: "grupo_social: propio" } }), "sesion", "x")).resolves.toEqual({
      ok: false,
      error: "No puedes aplaudirte a ti mismo.",
    });
  });

  it("comentar devuelve el id; sin id es un fallo", async () => {
    await expect(comentar(supa({ data: "c1", error: null }), "sesion", "x", "hola")).resolves.toEqual({ ok: true, id: "c1" });
    await expect(comentar(supa({ data: null, error: null }), "sesion", "x", "hola")).resolves.toMatchObject({ ok: false });
  });

  it("borrar: false de la base (no era suyo) no se pinta como éxito", async () => {
    await expect(borrarComentario(supa({ data: true, error: null }), "c1")).resolves.toEqual({ ok: true });
    await expect(borrarComentario(supa({ data: false, error: null }), "c1")).resolves.toMatchObject({ ok: false });
  });

  it("cuerpo del comentario: recortado, 1..500", () => {
    expect(cuerpoDeComentario("  hola  ")).toBe("hola");
    expect(cuerpoDeComentario("   ")).toBeNull();
    expect(cuerpoDeComentario(42)).toBeNull();
    expect(cuerpoDeComentario("x".repeat(PARAMETROS_GRUPO_SOCIAL.maxComentario))).not.toBeNull();
    expect(cuerpoDeComentario("x".repeat(PARAMETROS_GRUPO_SOCIAL.maxComentario + 1))).toBeNull();
  });

  it("un error desconocido da el genérico", () => {
    expect(mensajeDeError({ message: "fetch failed" }, "Genérico")).toBe("Genérico");
  });
});
