import { describe, expect, it, vi } from "vitest";

import { tramoConDatos } from "./hecho-del-dia-queries";

/** Cliente falso: por tabla, la fila más antigua y la más reciente. */
function cliente(porTabla: Record<string, { asc: string | null; desc: string | null } | "error">) {
  return {
    from: (tabla: string) => {
      let asc = true;
      const q = {
        select: () => q,
        eq: () => q,
        not: () => q,
        order: (_: string, o: { ascending: boolean }) => {
          asc = o.ascending;
          return q;
        },
        limit: async () => {
          const t = porTabla[tabla];
          if (t === "error") return { data: null, error: { message: "boom" } };
          const f = asc ? t?.asc : t?.desc;
          return { data: f ? [{ start_date_local: f }] : [], error: null };
        },
      };
      return q;
    },
  } as never;
}

describe("tramoConDatos", () => {
  it("la primera y la última de las DOS fuentes", async () => {
    const r = await tramoConDatos(
      cliente({
        intervals_activities: { asc: "2026-10-22T07:00:00", desc: "2026-10-24T08:00:00" },
        trainingpeaks_activities: { asc: "2025-01-03T00:00:00", desc: "2026-10-20T00:00:00" },
      }),
      "a",
    );
    expect(r).toEqual({ primera: "2025-01-03", ultima: "2026-10-24" });
  });
  it("sin ninguna actividad: null; si una lectura falla: undefined (no se cambia nada)", async () => {
    expect(await tramoConDatos(cliente({}), "a")).toBeNull();
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await tramoConDatos(cliente({ intervals_activities: "error" }), "a")).toBeUndefined();
  });
});
