import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * `leerAplausosDeLaFicha` frente a las respuestas de `grupo_aplausos_de`: un
 * número con nombres, un número sin nombres y el rechazo 42501. Ninguna
 * escribe en la consola ni lanza.
 */

type Respuesta = { data: unknown; error: { code?: string; message?: string } | null };
const cliente = (respuesta: Respuesta | (() => never)) => {
  const rpc = vi.fn(async () => (typeof respuesta === "function" ? respuesta() : respuesta));
  return { rpc };
};
const ITEM = { tipo: "sesion", id: "s1" } as const;

let consola: ReturnType<typeof vi.spyOn>[];
/** El módulo recuerda «sin función»: cada prueba lo estrena. */
async function lector() {
  vi.resetModules();
  return (await import("./aplausos-de-la-ficha")).leerAplausosDeLaFicha;
}

beforeEach(() => {
  consola = (["error", "warn", "log", "info"] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
});
afterEach(() => {
  for (const c of consola) {
    expect(c).not.toHaveBeenCalled();
    c.mockRestore();
  }
});

describe("leerAplausosDeLaFicha", () => {
  it("pregunta por el ítem del feed con los nombres de parámetro de la función", async () => {
    const leer = await lector();
    const c = cliente({ data: [{ n: 0, nombres: [] }], error: null });
    await leer(c as never, { tipo: "actividad", id: "i5001" });
    expect(c.rpc).toHaveBeenCalledWith("grupo_aplausos_de", { p_item_tipo: "actividad", p_item_id: "i5001" });
  });

  it("un número con nombres (el dueño): los devuelve tal cual, sin los vacíos", async () => {
    const leer = await lector();
    const c = cliente({ data: [{ n: 7, nombres: ["Íñigo R.", "Marta S.", " ", null, "Dani L."] }], error: null });
    expect(await leer(c as never, ITEM)).toEqual({ n: 7, nombres: ["Íñigo R.", "Marta S.", "Dani L."] });
  });

  it("un número con la lista de nombres vacía (o sin lista): el número solo", async () => {
    const leer = await lector();
    expect(await leer(cliente({ data: [{ n: 3, nombres: [] }], error: null }) as never, ITEM)).toEqual({ n: 3, nombres: [] });
    expect(await leer(cliente({ data: [{ n: 2, nombres: null }], error: null }) as never, ITEM)).toEqual({ n: 2, nombres: [] });
    // PostgREST puede dar la fila suelta en vez de la lista.
    expect(await leer(cliente({ data: { n: 1, nombres: [] }, error: null }) as never, ITEM)).toEqual({ n: 1, nombres: [] });
  });

  it("cero aplausos, o una respuesta sin forma, es «sin sección»", async () => {
    const leer = await lector();
    for (const data of [[{ n: 0, nombres: [] }], [], null, [{ n: "7", nombres: ["Ana G."] }], "x"]) {
      expect(await leer(cliente({ data, error: null }) as never, ITEM)).toBeNull();
    }
  });

  it("el rechazo 42501 (no ve el ítem o no consiente) es «sin sección», en silencio, y se sigue preguntando por otros ítems", async () => {
    const leer = await lector();
    const rechazo = cliente({ data: null, error: { code: "42501", message: "permission denied" } });
    expect(await leer(rechazo as never, ITEM)).toBeNull();

    const otro = cliente({ data: [{ n: 2, nombres: ["Ana G."] }], error: null });
    expect(await leer(otro as never, { tipo: "sesion", id: "s2" })).toEqual({ n: 2, nombres: ["Ana G."] });
    expect(otro.rpc).toHaveBeenCalledTimes(1);
  });

  it("si la función no existe (una base sin la migración) deja de preguntar en esta instancia", async () => {
    const leer = await lector();
    expect(await leer(cliente({ data: null, error: { code: "PGRST202", message: "no existe" } }) as never, ITEM)).toBeNull();
    const despues = cliente({ data: [{ n: 2, nombres: [] }], error: null });
    expect(await leer(despues as never, ITEM)).toBeNull();
    expect(despues.rpc).not.toHaveBeenCalled();
  });

  it("sin ítem (solo de TrainingPeaks) no pregunta; y si la llamada revienta, tampoco lanza", async () => {
    const leer = await lector();
    const c = cliente({ data: [{ n: 2, nombres: [] }], error: null });
    expect(await leer(c as never, null)).toBeNull();
    expect(c.rpc).not.toHaveBeenCalled();
    expect(
      await leer(
        cliente(() => {
          throw new Error("sin red");
        }) as never,
        ITEM,
      ),
    ).toBeNull();
  });
});
