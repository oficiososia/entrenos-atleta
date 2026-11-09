import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Actividad } from "@/lib/actividades/fusion";
import { miniaturasDeActividades } from "./sparklines-persistidos";

const act = (intervals_id: string | null) => ({ id: intervals_id ?? "tp-1", intervals_id }) as unknown as Actividad;

/** Una base de mentira con las tres cosas que toca: la tabla de miniaturas, los detalles y el rpc. */
function base(o: {
  guardadas?: Array<{ activity_id: string; metric: string; points: unknown }>;
  detalles?: Array<{ activity_id: string; streams: unknown }>;
  errorTabla?: { code: string; message: string };
  errorDetalles?: { message: string };
}) {
  const lecturas: string[] = [];
  const guardados: unknown[] = [];
  const cliente = {
    from: (tabla: string) => ({
      select: () => ({
        in: async (_col: string, ids: string[]) => {
          lecturas.push(`${tabla}:${ids.join(",")}`);
          if (tabla === "activity_sparklines") {
            if (o.errorTabla) return { data: null, error: o.errorTabla };
            return { data: (o.guardadas ?? []).filter((f) => ids.includes(f.activity_id)), error: null };
          }
          if (o.errorDetalles) return { data: null, error: o.errorDetalles };
          return { data: (o.detalles ?? []).filter((f) => ids.includes(f.activity_id)), error: null };
        },
      }),
    }),
    rpc: vi.fn(async (_fn: string, args: Record<string, unknown>) => {
      guardados.push(args);
      return { error: null };
    }),
  };
  return { cliente: cliente as unknown as SupabaseClient, lecturas, guardados, rpc: cliente.rpc };
}

describe("miniaturasDeActividades", () => {
  it("todas guardadas: no toca los streams ni guarda nada", async () => {
    const { cliente, lecturas, rpc } = base({ guardadas: [{ activity_id: "i1", metric: "watts", points: [1, 2, 3] }] });
    const m = await miniaturasDeActividades(cliente, "a1", [act("i1"), act(null)]);
    expect(m?.get("i1")).toEqual({ metric: "watts", points: [1, 2, 3] });
    expect(lecturas).toEqual(["activity_sparklines:i1"]);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("las que faltan se calculan leyendo SOLO sus streams y se guardan", async () => {
    const { cliente, lecturas, guardados } = base({
      guardadas: [{ activity_id: "i1", metric: "watts", points: [1, 2, 3] }],
      detalles: [{ activity_id: "i2", streams: { watts: [100, 200, 300, 400, 500, 600] } }, { activity_id: "i3", streams: null }],
    });
    const m = await miniaturasDeActividades(cliente, "a1", [act("i1"), act("i2"), act("i3")]);
    expect(m?.get("i2")?.metric).toBe("watts");
    expect(m?.has("i3")).toBe(false); // sin streams: sin línea, y se reintenta otro día
    expect(lecturas).toEqual(["activity_sparklines:i1,i2,i3", "intervals_activity_details:i2,i3"]);
    expect(guardados).toHaveLength(1);
    expect((guardados[0] as { p_athlete_id: string; p_items: Array<{ activity_id: string }> }).p_items.map((i) => i.activity_id)).toEqual(["i2"]);
  });

  it("una fila guardada mal formada se ignora y se recalcula", async () => {
    const { cliente } = base({
      guardadas: [{ activity_id: "i1", metric: "raro", points: [1, 2] }],
      detalles: [{ activity_id: "i1", streams: { watts: [1, 2, 3, 4, 5, 6] } }],
    });
    const m = await miniaturasDeActividades(cliente, "a1", [act("i1")]);
    expect(m?.get("i1")?.metric).toBe("watts");
  });

  it("sin la tabla (migración sin aplicar) devuelve null: el camino de siempre", async () => {
    const { cliente, lecturas } = base({ errorTabla: { code: "PGRST205", message: "no table" } });
    expect(await miniaturasDeActividades(cliente, "a1", [act("i1")])).toBeNull();
    expect(lecturas).toEqual(["activity_sparklines:i1"]);
  });

  it("si falla la lectura de streams, devuelve las guardadas y no guarda nada", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { cliente, rpc } = base({ guardadas: [{ activity_id: "i1", metric: "watts", points: [1, 2] }], errorDetalles: { message: "timeout" } });
    const m = await miniaturasDeActividades(cliente, "a1", [act("i1"), act("i2")]);
    expect([...(m?.keys() ?? [])]).toEqual(["i1"]);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("sin actividades de intervals no lee nada", async () => {
    const { cliente, lecturas } = base({});
    expect((await miniaturasDeActividades(cliente, "a1", [act(null)]))?.size).toBe(0);
    expect(lecturas).toEqual([]);
  });
});
