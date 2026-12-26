import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * El arranque de /grupo (26-dic-2026, SRV-03): la ficha del grupo se pide A LA
 * VEZ que la del atleta, sin que cambie a dónde va cada uno ni se lea nada del
 * grupo de quien no lo tiene.
 */

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));
vi.mock("@/lib/auth", () => ({ requireAthlete: vi.fn() }));
vi.mock("@/lib/grupo-social/lecturas", () => ({
  PAGINA_DEL_FEED: 20,
  leerMiGrupo: vi.fn(),
  leerFeed: vi.fn(),
  leerMeta: vi.fn(),
  leerRankings: vi.fn(),
  leerVitrina: vi.fn(),
}));
vi.mock("@/lib/grupo-social/metas-mes-lecturas", () => ({ leerMetasMes: vi.fn(), leerHistorialDeMetas: vi.fn() }));
vi.mock("@/lib/grupo-chat/lecturas", () => ({ leerAnunciosFijados: vi.fn(), leerNoLeidosDelChat: vi.fn() }));
// Como en Next: `redirect` corta lanzando.
vi.mock("next/navigation", async (importar) => ({
  ...(await importar<typeof import("next/navigation")>()),
  redirect: vi.fn((a: string) => {
    throw new Error(`REDIRECT ${a}`);
  }),
}));

import { requireAthlete, type Athlete } from "@/lib/auth";
import { leerAnunciosFijados, leerNoLeidosDelChat } from "@/lib/grupo-chat/lecturas";
import { leerFeed, leerMeta, leerMiGrupo, leerRankings, leerVitrina } from "@/lib/grupo-social/lecturas";
import { leerHistorialDeMetas, leerMetasMes } from "@/lib/grupo-social/metas-mes-lecturas";

import GrupoPage from "./page";

const abrir = () => GrupoPage({ searchParams: Promise.resolve({}) });
const DEL_GRUPO = [leerAnunciosFijados, leerNoLeidosDelChat, leerFeed, leerMeta, leerRankings, leerVitrina, leerHistorialDeMetas, leerMetasMes];

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireAthlete).mockResolvedValue({ id: "ath-1" } as Athlete);
  vi.mocked(leerMiGrupo).mockResolvedValue({ estado: "sin_grupo" });
});

describe("/grupo: el arranque", () => {
  it("pide su grupo sin esperar a la ficha del atleta", async () => {
    let llega!: (a: Athlete) => void;
    vi.mocked(requireAthlete).mockReturnValue(new Promise((r) => (llega = r)));
    const pagina = abrir();
    await vi.waitFor(() => expect(leerMiGrupo).toHaveBeenCalledTimes(1));
    llega({ id: "ath-1" } as Athlete);
    await expect(pagina).rejects.toThrow("REDIRECT /coach");
  });

  it.each([{ estado: "sin_grupo" } as const, { estado: "no_disponible" } as const])(
    "$estado: al chat del entrenador, sin leer nada más del grupo",
    async (grupo) => {
      vi.mocked(leerMiGrupo).mockResolvedValue(grupo);
      await expect(abrir()).rejects.toThrow("REDIRECT /coach");
      for (const leer of DEL_GRUPO) expect(leer).not.toHaveBeenCalled();
    },
  );

  it.each(["/login", "/sin-vincular"])("sin poder resolver al atleta manda SU redirección (%s), no la del grupo", async (a) => {
    vi.mocked(requireAthlete).mockRejectedValue(new Error(`REDIRECT ${a}`));
    vi.mocked(leerMiGrupo).mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 5));
      return { estado: "fallo", mensaje: "sin_sesion" };
    });
    await expect(abrir()).rejects.toThrow(`REDIRECT ${a}`);
    for (const leer of DEL_GRUPO) expect(leer).not.toHaveBeenCalled();
  });
});
