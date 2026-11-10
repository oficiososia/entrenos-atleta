import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  CONSENTIMIENTO_VERSION,
  cuestionarioSchema,
  cuestionarioVacio,
  envioAltaSchema,
  esquemaDelCuestionario,
  esquemaDelEnvio,
} from "./cuestionario";

/**
 * El esquema del cuestionario es UNO para las dos apps: este fichero es el
 * espejo de `entrenos-online/lib/altas/cuestionario.ts`. Con los dos repos en
 * la misma carpeta (donde se trabaja), tienen que ser iguales carácter a
 * carácter, quitada la línea «ESPEJO». En CI/Vercel el hermano no está y la
 * comparación se salta (como `npm run espejo:check`).
 */
const AQUI = path.resolve(__dirname, "cuestionario.ts");
const ORIGINAL = path.resolve(__dirname, "../../../entrenos-online/lib/altas/cuestionario.ts");
const sinCr = (s: string) => s.replace(/\r\n/g, "\n");

describe("el cuestionario de alta (espejo)", () => {
  it.skipIf(!existsSync(ORIGINAL))("es idéntico al de la app del entrenador", () => {
    const [cabecera, ...resto] = sinCr(readFileSync(AQUI, "utf8")).split("\n");
    expect(cabecera).toMatch(/^\/\/ ESPEJO de entrenos-online\/lib\/altas\/cuestionario\.ts — idéntico\./);
    expect(resto.join("\n")).toBe(sinCr(readFileSync(ORIGINAL, "utf8")));
  });

  it("el vacío no se envía; con lo mínimo y la casilla, sí", () => {
    expect(cuestionarioSchema.safeParse(cuestionarioVacio()).success).toBe(false);
    const datos = {
      ...cuestionarioVacio(),
      first_name: "Ana",
      last_name: "Ruiz",
      email: "ana@example.com",
      birthdate: "1995-06-01",
      gender: "female",
      available_days: [2, 4, 6],
      modality: "triathlon",
      body_weight_kg: 58,
    };
    const v = CONSENTIMIENTO_VERSION;
    expect(envioAltaSchema.safeParse({ codigo: "a1b2c3d4e5f6", datos, consentimiento: true, version_consentimiento: v, terminos: true, ia_salud: false }).success).toBe(true);
    expect(envioAltaSchema.safeParse({ codigo: "a1b2c3d4e5f6", datos, consentimiento: false, version_consentimiento: v, terminos: true, ia_salud: false }).success).toBe(false);
  });
});

describe("en un grupo manda el grupo", () => {
  const base = {
    ...cuestionarioVacio(),
    first_name: "Ana",
    last_name: "Ruiz",
    email: "ana@example.com",
    birthdate: "1995-06-01",
    gender: "female" as const,
    modality: "triathlon" as const,
    body_weight_kg: 58,
  };

  it("sin días vale para un atleta de grupo y no para uno suelto", () => {
    expect(esquemaDelCuestionario(true).safeParse(base).success).toBe(true);
    expect(esquemaDelCuestionario(false).safeParse(base).success).toBe(false);
  });

  it("lo que manda el grupo se ignora (sale vacío) y lo demás se queda", () => {
    const r = esquemaDelCuestionario(true).safeParse({
      ...base,
      available_days: [1, 2],
      includes_gym: true,
      material_gym: ["barra"],
      pool_length_m: 50,
      pool_days: [3],
      material: ["rodillo", "potenciometro"],
    });
    expect(r.success).toBe(true);
    expect(r.data).toMatchObject({
      available_days: [],
      includes_gym: false,
      material_gym: [],
      pool_length_m: null,
      pool_days: [],
      material: ["rodillo", "potenciometro"],
    });
  });

  it("lo demás se valida igual", () => {
    expect(esquemaDelCuestionario(true).safeParse({ ...base, email: "x" }).success).toBe(false);
    const envio = { codigo: "a1b2c3d4e5f6", datos: base, consentimiento: true, version_consentimiento: CONSENTIMIENTO_VERSION, terminos: true, ia_salud: false };
    expect(esquemaDelEnvio(true).safeParse(envio).success).toBe(true);
    expect(esquemaDelEnvio(true).safeParse({ ...envio, consentimiento: false }).success).toBe(false);
  });
});
