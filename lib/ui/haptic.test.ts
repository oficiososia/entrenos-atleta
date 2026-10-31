import { afterEach, describe, expect, it, vi } from "vitest";

import { haptic } from "./haptic";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("haptic", () => {
  it("vibra con un patrón corto distinto por tipo", () => {
    const vibrate = vi.fn(() => true);
    vi.stubGlobal("navigator", { vibrate });

    haptic("light");
    haptic("success");
    haptic("warning");

    expect(vibrate).toHaveBeenNthCalledWith(1, 10);
    expect(vibrate).toHaveBeenNthCalledWith(2, [12, 40, 18]);
    expect(vibrate).toHaveBeenNthCalledWith(3, [30, 50, 30]);
  });

  it("no hace nada si el navegador no implementa vibrate (Safari iOS)", () => {
    vi.stubGlobal("navigator", {});
    expect(() => haptic("success")).not.toThrow();
  });

  it("no hace nada en servidor, donde no existe navigator", () => {
    vi.stubGlobal("navigator", undefined);
    expect(() => haptic("light")).not.toThrow();
  });

  it("no lanza aunque vibrate lance", () => {
    vi.stubGlobal("navigator", {
      vibrate: () => {
        throw new Error("bloqueado");
      },
    });
    expect(() => haptic("warning")).not.toThrow();
  });
});
