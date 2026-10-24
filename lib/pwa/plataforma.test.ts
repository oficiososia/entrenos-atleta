import { describe, expect, it } from "vitest";

import { detectarPlataforma, estaInstalada, rutaConPuerta } from "./plataforma";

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

describe("rutaConPuerta", () => {
  it("el alta y el login llevan puerta", () => {
    expect(rutaConPuerta("/alta/abc123")).toBe(true);
    expect(rutaConPuerta("/login")).toBe(true);
    expect(rutaConPuerta("/")).toBe(true);
  });
  it("la privacidad (se abre en otra pestaña desde el alta) no", () => {
    expect(rutaConPuerta("/privacidad")).toBe(false);
    expect(rutaConPuerta("/privacidad/actividades")).toBe(false);
    expect(rutaConPuerta("/privacidades")).toBe(true);
  });
  it("el correo de la invitación o la recuperación tampoco (se pone la contraseña en el navegador)", () => {
    expect(rutaConPuerta("/poner-contrasena")).toBe(false);
    expect(rutaConPuerta("/auth/confirm")).toBe(false);
    expect(rutaConPuerta("/recuperar")).toBe(true);
  });
});
