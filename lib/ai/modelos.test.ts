import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { costeDeLlamada, MODELO_POR_TAREA, PRECIO_POR_MILLON } from "./modelos";

describe("costeDeLlamada", () => {
  it("Claude: Opus 5.5 4 $ / 20 $, Sonnet 5.5 2 $ / 10 $, Haiku 5.5 0,10 $ / 0,50 $ por M; la caché, a su precio", () => {
    expect(costeDeLlamada("anthropic/claude-opus-5-5", 1_000_000, 1_000_000)).toBe(24);
    expect(costeDeLlamada("anthropic/claude-sonnet-5-5", 1_000_000, 1_000_000)).toBe(12);
    expect(costeDeLlamada("anthropic/claude-haiku-5-5", 1_000_000, 1_000_000)).toBe(0.6);
    expect(costeDeLlamada("anthropic/claude-opus-5-5", 5200, 480)).toBe(0.0304);
    expect(costeDeLlamada("anthropic/claude-opus-5-5", 1_000_000, 0, 1_000_000)).toBe(0.2);
  });

  it("un modelo que no está en la tabla: null («no se sabe» no es «costó 0»)", () => {
    expect(costeDeLlamada("otro", 1, 1)).toBeNull();
  });

  it("Nexo ya no redacta el informe: solo quedan el buscador y el chat", () => {
    expect(Object.keys(MODELO_POR_TAREA).sort()).toEqual(["busquedaDondeEntrenar", "chatCarrera"]);
  });

  it("desde el 14-dic todo va con Claude: el buscador de «Dónde entrenar» con Sonnet 5.5 (antes gpt-6-luna)", () => {
    const m = MODELO_POR_TAREA.busquedaDondeEntrenar;
    expect(m.modelId).toBe("claude-sonnet-5-5");
    expect(m.provider).toMatch(/^anthropic/);
    expect(MODELO_POR_TAREA.chatCarrera).toBe("claude-opus-5-5");
  });

  it("OpenAI ya no tiene precio en la tabla: nada de Nexo va con OpenAI", () => {
    expect(Object.keys(PRECIO_POR_MILLON).every((k) => k.startsWith("anthropic/"))).toBe(true);
  });
});
