import { describe, expect, it } from "vitest";

import { detectarPlataforma, estaInstalada, queHaceDescargar } from "./plataforma";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const IPAD_OS = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
const ANDROID =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";

describe("detectarPlataforma", () => {
  it("iPhone es ios", () => expect(detectarPlataforma(IPHONE, 5)).toBe("ios"));
  it("iPadOS se anuncia como Mac pero es táctil: ios", () => expect(detectarPlataforma(IPAD_OS, 5)).toBe("ios"));
  it("un Mac de verdad (sin táctil) es escritorio", () => expect(detectarPlataforma(IPAD_OS, 0)).toBe("escritorio"));
  it("Android es android", () => expect(detectarPlataforma(ANDROID, 5)).toBe("android"));
  it("Windows es escritorio", () => expect(detectarPlataforma(WINDOWS, 0)).toBe("escritorio"));
});

describe("estaInstalada", () => {
  it("display-mode standalone", () => expect(estaInstalada({ standalone: true })).toBe(true));
  it("iOS antiguo: navigator.standalone", () =>
    expect(estaInstalada({ standalone: false, navigatorStandalone: true })).toBe(true));
  it("en el navegador", () => expect(estaInstalada({ standalone: false, navigatorStandalone: false })).toBe(false));
  it("sin navigator.standalone (no Apple)", () => expect(estaInstalada({ standalone: false })).toBe(false));
});

describe("queHaceDescargar", () => {
  const sin = { estado: "sin-instalar" as const, puedeInstalar: false };

  it("con el aviso del navegador, un toque lo abre (Android y escritorio)", () => {
    expect(queHaceDescargar({ ...sin, plataforma: "android", puedeInstalar: true })).toBe("aviso");
    expect(queHaceDescargar({ ...sin, plataforma: "escritorio", puedeInstalar: true })).toBe("aviso");
  });
  it("iPhone/iPad: la hoja con los dos pasos", () => expect(queHaceDescargar({ ...sin, plataforma: "ios" })).toBe("pasos-ios"));
  it("Android sin aviso: la hoja con el menú del navegador", () =>
    expect(queHaceDescargar({ ...sin, plataforma: "android" })).toBe("pasos-android"));
  it("escritorio sin aviso: no hay botón", () => expect(queHaceDescargar({ ...sin, plataforma: "escritorio" })).toBe("nada"));
  it("instalada, recién instalada o aún sin saber: no hay botón", () => {
    for (const estado of ["instalada", "recien-instalada", "desconocido"] as const) {
      expect(queHaceDescargar({ estado, plataforma: "ios", puedeInstalar: true })).toBe("nada");
    }
  });
});
