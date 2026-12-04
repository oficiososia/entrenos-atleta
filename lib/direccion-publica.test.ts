import { describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ headers: vi.fn() }));

import { direccionConfigurada } from "./direccion-publica";

// Batería de seguridad del 3-dic (entrenos-online/docs/qa/BATERIA-SEGURIDAD-2026-12.md, NX-10): el enlace del
// aviso «ya está listo» salía de `X-Forwarded-Host`/`Origin` si faltaba la variable. Un correo legítimo de Nexo
// con un enlace a otro dominio, mandado a la dirección que escribió el atacante.
describe("NX-10 · la dirección de los enlaces que salen por correo: SOLO la configurada", () => {
  it("con `NEXT_PUBLIC_APP_URL` https (o localhost en local): esa, sin barra final", () => {
    expect(direccionConfigurada({ NEXT_PUBLIC_APP_URL: "https://entrenos-atleta.vercel.app/" })).toBe("https://entrenos-atleta.vercel.app");
    expect(direccionConfigurada({ NEXT_PUBLIC_APP_URL: " https://nexo.example " })).toBe("https://nexo.example");
    expect(direccionConfigurada({ NEXT_PUBLIC_APP_URL: "http://localhost:3001" })).toBe("http://localhost:3001");
  });

  it("sin ella o sin forma: null (no se guarda el aviso), nunca la de la petición", () => {
    for (const v of [undefined, "", "   ", "http://nexo.example", "javascript:alert(1)", "https://", "https://evil.example/ruta", "https://a b.example", "nexo.example"]) {
      expect(direccionConfigurada({ NEXT_PUBLIC_APP_URL: v }), String(v)).toBeNull();
    }
    // No mira cabeceras: ni siquiera las pide.
    expect(direccionConfigurada.length).toBeLessThanOrEqual(1);
  });
});
