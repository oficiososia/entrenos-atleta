import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  abrirTutorial,
  cerrarTutorial,
  CLAVE_TUTORIAL_VISTO,
  marcarTutorialVisto,
  reiniciarTutorialParaTests,
  rutaAdmiteTutorial,
  suscribirTutorial,
  tutorialAbierto,
  tutorialVisto,
} from "./tutorial-estado";

function almacen() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  };
}

const roto = {
  getItem: () => {
    throw new Error("SecurityError");
  },
  setItem: () => {
    throw new Error("QuotaExceededError");
  },
};

beforeEach(() => reiniciarTutorialParaTests());

describe("rutaAdmiteTutorial", () => {
  it("sale en las pantallas de la app", () => {
    for (const r of ["/", "/calendario", "/ajustes", "/calendario/dia/2026-10-22"]) expect(rutaAdmiteTutorial(r)).toBe(true);
  });

  it("no sale en el alta, la contraseña ni el acceso", () => {
    for (const r of ["/alta", "/alta/paso-2", "/poner-contrasena", "/login", "/auth/enlace", "/sin-vincular"]) {
      expect(rutaAdmiteTutorial(r)).toBe(false);
    }
  });

  it("compara por segmento, no por prefijo suelto", () => {
    expect(rutaAdmiteTutorial("/altas-del-club")).toBe(true);
  });
});

describe("tutorialVisto / marcarTutorialVisto", () => {
  it("sin marca, no lo ha visto; con marca, sí", () => {
    const a = almacen();
    expect(tutorialVisto(a)).toBe(false);
    marcarTutorialVisto(a);
    expect(a.getItem(CLAVE_TUTORIAL_VISTO)).not.toBeNull();
    expect(tutorialVisto(a)).toBe(true);
  });

  it("si el almacenamiento falla (modo privado), no lanza y lo recuerda en memoria", () => {
    expect(tutorialVisto(roto)).toBe(false);
    expect(() => marcarTutorialVisto(roto)).not.toThrow();
    expect(tutorialVisto(roto)).toBe(true);
  });
});

describe("abierto", () => {
  it("abrir y cerrar avisan a los suscritos, y cerrar lo da por visto", () => {
    const f = vi.fn();
    const quitar = suscribirTutorial(f);
    abrirTutorial();
    expect(tutorialAbierto()).toBe(true);
    cerrarTutorial();
    expect(tutorialAbierto()).toBe(false);
    expect(f).toHaveBeenCalledTimes(2);
    expect(tutorialVisto(null)).toBe(true);
    quitar();
    abrirTutorial();
    expect(f).toHaveBeenCalledTimes(2);
  });
});
