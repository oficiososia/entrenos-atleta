import { describe, expect, it } from "vitest";

import { RASTREADORES_DE_IA, reglasDeRobots } from "./robots";

const reglas = () => {
  const r = reglasDeRobots().rules;
  return Array.isArray(r) ? r : [r];
};

describe("robots.txt", () => {
  it("los rastreadores que entrenan IA, fuera de todo", () => {
    const ia = reglas().find((r) => Array.isArray(r.userAgent) && r.userAgent.includes("GPTBot"));
    expect(ia?.disallow).toBe("/");
    for (const bot of ["GPTBot", "ClaudeBot", "CCBot", "Google-Extended"]) expect(RASTREADORES_DE_IA).toContain(bot);
  });

  it("no cierra el paso a las vistas previas al compartir (la campaña las necesita)", () => {
    for (const bot of ["facebookexternalhit", "WhatsApp", "Twitterbot", "Googlebot", "Bingbot"]) expect(RASTREADORES_DE_IA).not.toContain(bot);
  });

  it("los demás: todo menos /api/, y sin listar las páginas con la ficha (las cubre el noindex)", () => {
    const resto = reglas().find((r) => r.userAgent === "*");
    expect(resto?.disallow).toBe("/api/");
    expect(JSON.stringify(reglasDeRobots())).not.toMatch(/mis-datos|informe|animar|baja/);
  });
});
