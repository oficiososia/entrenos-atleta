import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { avisoDeAlta, type DesenlaceAlta } from "./desenlace-alta";

/**
 * El contrato de esta pieza no es «devuelve un texto»: es **que no se pierda
 * ningún desenlace**. Hasta el 2026-08-29 los ocho que escriben las rutas del
 * OAuth se tiraban en `/ajustes`, y el atleta terminaba el alta sin enterarse
 * de si había salido bien o mal.
 */
describe("avisoDeAlta", () => {
  it("sin parámetro no hay aviso: la visita normal a ajustes no enseña nada", () => {
    expect(avisoDeAlta(null)).toBeNull();
    expect(avisoDeAlta(undefined)).toBeNull();
    expect(avisoDeAlta("")).toBeNull();
  });

  it("un valor desconocido tampoco: no se le enseña un código interno", () => {
    expect(avisoDeAlta("chungo")).toBeNull();
  });

  it("conectado es lo único que sale en verde", () => {
    const aviso = avisoDeAlta("conectado")!;
    expect(aviso.tono).toBe("exito");
    expect(aviso.mensaje).toContain("conectada");
  });

  it("denegar es una respuesta legítima, no un error", () => {
    // Si esto saliera en rojo, la app estaría regañándole por decir que no.
    expect(avisoDeAlta("denegado")!.tono).toBe("aviso");
    expect(avisoDeAlta("denegado")!.reintentable).toBe(true);
  });

  it("sin alta NO se le ofrece reintentar: repetir no arregla lo que falta fuera", () => {
    const aviso = avisoDeAlta("sin-alta")!;
    expect(aviso.reintentable).toBe(false);
    // Y se le remite a lo que sí funciona hoy: los pasos manuales.
    expect(aviso.mensaje).toContain("pasos");
  });

  it("los fallos que se arreglan volviendo a darle al botón lo dicen", () => {
    for (const d of ["estado-invalido", "fallo-token", "sin-id", "fallo-guardar"]) {
      expect(avisoDeAlta(d)!.reintentable).toBe(true);
    }
  });

  it("todos los desenlaces dicen qué hacer ahora, no solo qué ha pasado", () => {
    const todos: DesenlaceAlta[] = [
      "conectado", "denegado", "estado-invalido", "sin-alta",
      "sin-atleta", "fallo-token", "sin-id", "fallo-guardar",
    ];
    for (const d of todos) {
      const aviso = avisoDeAlta(d)!;
      expect(aviso).not.toBeNull();
      expect(aviso.mensaje.length).toBeGreaterThan(20);
      // La app le habla de TÚ al atleta: ni «el usuario» ni «el atleta».
      expect(aviso.mensaje).not.toMatch(/\bel atleta\b|\bel usuario\b/i);
    }
  });

  /**
   * LA PRUEBA QUE IMPORTA, y por eso lee los ficheros de verdad: si mañana
   * alguien añade un `volver({ icu: "otra-cosa" })` a una de las dos rutas y no
   * lo traduce aquí, el atleta se vuelve a quedar sin enterarse. Esto lo caza.
   */
  it("NINGÚN desenlace que escriban las rutas del OAuth se queda sin traducir", () => {
    const raiz = join(__dirname, "..", "..");
    const fuentes = [
      join(raiz, "app", "api", "intervals-icu", "authorize", "route.ts"),
      join(raiz, "app", "api", "intervals-icu", "callback", "route.ts"),
    ].map((f) => readFileSync(f, "utf8"));

    const escritos = new Set<string>();
    for (const src of fuentes) {
      // `volver({ icu: "…" })` y `/integraciones?icu=…`
      for (const m of src.matchAll(/icu:\s*"([a-z-]+)"/g)) escritos.add(m[1]!);
      for (const m of src.matchAll(/\/integraciones\?icu=([a-z-]+)/g)) escritos.add(m[1]!);
    }

    // Si esto sale vacío es que cambió la forma de escribir el desenlace y la
    // prueba dejó de mirar nada: eso también es un fallo.
    expect(escritos.size).toBeGreaterThanOrEqual(8);
    for (const d of escritos) {
      expect(avisoDeAlta(d), `desenlace sin traducir: ${d}`).not.toBeNull();
    }
  });
});
