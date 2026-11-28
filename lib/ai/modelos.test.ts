import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { costeDeLlamada, MODELO_POR_TAREA } from "./modelos";

describe("costeDeLlamada", () => {
  it("Claude: Opus 5.5 4 $ / 20 $, Sonnet 5.5 2 $ / 10 $, Haiku 5.5 0,10 $ / 0,50 $ por M; la caché, a su precio", () => {
    expect(costeDeLlamada("anthropic/claude-opus-5-5", 1_000_000, 1_000_000)).toBe(24);
    expect(costeDeLlamada("anthropic/claude-sonnet-5-5", 1_000_000, 1_000_000)).toBe(12);
    expect(costeDeLlamada("anthropic/claude-haiku-5-5", 1_000_000, 1_000_000)).toBe(0.6);
    expect(costeDeLlamada("anthropic/claude-opus-5-5", 5200, 480)).toBe(0.0304);
    expect(costeDeLlamada("anthropic/claude-opus-5-5", 1_000_000, 0, 1_000_000)).toBe(0.2);
    expect(costeDeLlamada("openai/gpt-6-luna", 1_000_000, 0)).toBe(0.1);
  });

  it("un modelo que no está en la tabla: null («no se sabe» no es «costó 0»)", () => {
    expect(costeDeLlamada("otro", 1, 1)).toBeNull();
  });

  it("Nexo ya no redacta el informe: solo queda el chat en Claude", () => {
    expect(Object.keys(MODELO_POR_TAREA).sort()).toEqual(["busquedaDondeEntrenar", "chatCarrera"]);
  });
});
