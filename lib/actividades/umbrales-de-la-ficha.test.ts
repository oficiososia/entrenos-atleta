import { describe, expect, it, vi } from "vitest";

import { getAthleteZones, getUmbralesVigentes } from "@/lib/athlete/zones-queries";

import { leerUmbralesDeLaFicha } from "./umbrales-de-la-ficha";

/**
 * Los umbrales y las zonas de la ficha: las seis lecturas en UNA tanda (el FTP
 * solo hace falta para la cuenta) y lo mismo que da la cascada por su lado.
 */
const TABLAS: Record<string, unknown[]> = {
  athlete_physiology: [{ ftp_watts: 250, threshold_hr: 168, max_hr: 190 }],
  athlete_thresholds: [{ discipline_id: 1, threshold_pace_seconds: 70, threshold_cycling_decimal: null, updated_at: "2026-05-29T16:36:05Z" }],
  athlete_discipline_levels: [],
  level_thresholds: [],
  zone_definitions: [1, 2, 3].map((d) => ({ discipline_id: d, zone_code: "Z4", label: "Umbral", pct_low: 0.98, pct_high: 1.02, order_index: 4 })),
  athlete_zone_overrides: [],
};

type Cliente = Parameters<typeof leerUmbralesDeLaFicha>[0];

/** Contesta solo cuando se suelta: así se ve qué se ha pedido sin que haya vuelto nada. */
function cliente(fallaEn?: string) {
  const pedidas: string[] = [];
  let soltar!: () => void;
  const puerta = new Promise<void>((r) => (soltar = r));
  const supabase = {
    from(tabla: string) {
      pedidas.push(tabla);
      const error = tabla === fallaEn ? { message: "timeout" } : null;
      const contestar = async (una: boolean) => {
        await puerta;
        return { data: error ? null : una ? (TABLAS[tabla][0] ?? null) : TABLAS[tabla], error };
      };
      const q = {
        select: () => q,
        eq: () => q,
        order: () => q,
        maybeSingle: () => contestar(true),
        then: (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) => contestar(false).then(ok, ko),
      };
      return q;
    },
  } as unknown as Cliente;
  return { supabase, pedidas, soltar };
}

describe("leerUmbralesDeLaFicha", () => {
  it.each([
    ["la ficha", leerUmbralesDeLaFicha],
    ["getUmbralesVigentes", getUmbralesVigentes],
  ])("%s: physiology y las cinco de las zonas se piden en la misma tanda", async (_, leer) => {
    const { supabase, pedidas, soltar } = cliente();
    const lectura = leer(supabase, "a1", 70);
    await new Promise((r) => setTimeout(r, 5));
    expect([...pedidas].sort()).toEqual(Object.keys(TABLAS).sort());
    soltar();
    expect(await lectura).not.toBeNull();
    expect(pedidas).toHaveLength(6);
  });

  it("da los umbrales de getUmbralesVigentes y las zonas de getAthleteZones, con el FTP de physiology", async () => {
    const abierto = () => {
      const c = cliente();
      c.soltar();
      return c.supabase;
    };
    const r = await leerUmbralesDeLaFicha(abierto(), "a1", 70);
    expect(r?.umbrales).toEqual(await getUmbralesVigentes(abierto(), "a1", 70));
    expect(r?.umbrales).toMatchObject({ ftpWatts: 250, thresholdHr: 168, maxHr: 190, cssSwimSPer100m: 70 });
    expect(r?.zonas).toEqual(await getAthleteZones(abierto(), "a1", { ftpWattsEspejo: 250, bodyWeightKg: 70 }));
  });

  it("si falla cualquiera de las seis, null", async () => {
    const consola = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const tabla of Object.keys(TABLAS)) {
      const { supabase, soltar } = cliente(tabla);
      soltar();
      expect(await leerUmbralesDeLaFicha(supabase, "a1", 70), tabla).toBeNull();
    }
    consola.mockRestore();
  });
});
