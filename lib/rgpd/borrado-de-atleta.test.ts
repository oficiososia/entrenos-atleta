import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { borrarAtletaPorCompleto, type ClienteDelBorrado } from "./borrado-de-atleta";

/**
 * El borrado completo es UNO para las dos apps: este fichero es el espejo de
 * `entrenos-online/lib/rgpd/borrado-de-atleta.ts`, donde viven sus pruebas
 * completas. Con los dos repos en la misma carpeta tienen que ser iguales
 * carácter a carácter, quitada la línea «ESPEJO». En CI/Vercel el hermano no
 * está y la comparación se salta (como `npm run espejo:check`).
 */
const AQUI = path.resolve(__dirname, "borrado-de-atleta.ts");
const ORIGINAL = path.resolve(__dirname, "../../../entrenos-online/lib/rgpd/borrado-de-atleta.ts");
const sinCr = (s: string) => s.replace(/\r\n/g, "\n");

describe("el borrado completo (espejo)", () => {
  it.skipIf(!existsSync(ORIGINAL))("es idéntico al de la app del entrenador", () => {
    const [cabecera, ...resto] = sinCr(readFileSync(AQUI, "utf8")).split("\n");
    expect(cabecera).toMatch(/^\/\/ ESPEJO de entrenos-online\/lib\/rgpd\/borrado-de-atleta\.ts — idéntico\./);
    expect(resto.join("\n")).toBe(sinCr(readFileSync(ORIGINAL, "utf8")));
  });

  it("borra con la RPC y quita sus ficheros por la API de Storage", async () => {
    const quitados: string[] = [];
    const cliente: ClienteDelBorrado = {
      rpc: async () => ({
        data: { athlete_id: "a", borrado: true, usuario: "borrado", ficheros: [{ bucket: "chat-adjuntos", path: "a/1.jpg" }] },
        error: null,
      }),
      storage: { from: (b) => ({ remove: async (p) => (quitados.push(`${b}:${p.join(",")}`), { data: null, error: null }) }) },
    };
    expect(await borrarAtletaPorCompleto(cliente, "a")).toMatchObject({ ok: true, ficherosPendientes: 0 });
    expect(quitados).toEqual(["chat-adjuntos:a/1.jpg"]);
  });
});
