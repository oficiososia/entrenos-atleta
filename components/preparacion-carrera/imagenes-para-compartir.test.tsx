import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { fotosDeLaCarrera } from "@/lib/preparacion-carrera/fotos-de-la-guia";
import { creditoDeLaFoto, type DatosParaCompartir } from "@/lib/preparacion-carrera/compartir/textos";

import { respuestaDeLaHistoria, respuestaDelEnlace, ZONA_DEL_STICKER } from "./imagenes-para-compartir";

/** Ancho y alto de un PNG (cabecera IHDR). */
function medidas(png: Uint8Array): { width: number; height: number } {
  const v = new DataView(png.buffer, png.byteOffset, png.byteLength);
  return { width: v.getUint32(16), height: v.getUint32(20) };
}

const SIN_FOTO: DatosParaCompartir = {
  clave: "media-sevilla",
  carrera: "Medio Maratón de Sevilla",
  distancia: "Media maratón",
  fecha: "2026-12-13",
  ciudad: "Sevilla",
  entrenador: "Borja Langarica Gines",
  foto: null,
};

describe("las imágenes para compartir", () => {
  it("la vista previa: PNG de 1200 × 630, con caché corta", async () => {
    const r = await respuestaDelEnlace(SIN_FOTO);
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toBe("image/png");
    expect(r.headers.get("cache-control")).toMatch(/max-age=3600/);
    expect(medidas(new Uint8Array(await r.arrayBuffer()))).toEqual({ width: 1200, height: 630 });
  }, 30_000);

  it("la historia: PNG de 1080 × 1920, con su nombre al guardarla", async () => {
    const r = await respuestaDeLaHistoria(SIN_FOTO);
    expect(r.status).toBe(200);
    expect(r.headers.get("content-disposition")).toBe('inline; filename="historia-media-sevilla.png"');
    expect(medidas(new Uint8Array(await r.arrayBuffer()))).toEqual({ width: 1080, height: 1920 });
  }, 30_000);

  it("la zona del sticker cabe y queda fuera de lo que tapa Instagram (240 px arriba y abajo)", () => {
    const z = ZONA_DEL_STICKER;
    expect(z.left + z.width).toBeLessThanOrEqual(1080 - z.left);
    expect(z.top).toBeGreaterThan(240);
    expect(z.top + z.height).toBeLessThan(1920 - 240);
  });

  it("sin datos (apagado, desconocido): un 404 de verdad, sin caché", async () => {
    for (const r of [await respuestaDelEnlace(null), await respuestaDeLaHistoria(null)]) {
      expect(r.status).toBe(404);
      expect(r.headers.get("cache-control")).toBe("no-store");
    }
  });

  /**
   * Capturas para mirarlas a ojo (no corre en la suite): `CAPTURAS_COMPARTIR=1 npx vitest run
   * components/preparacion-carrera/imagenes-para-compartir.test.tsx` → `.qa-shots/compartir/`.
   * Trae las fotos de verdad de Commons.
   */
  it.runIf(process.env.CAPTURAS_COMPARTIR === "1")("capturas a .qa-shots/compartir/", async () => {
    const dir = join(process.cwd(), ".qa-shots", "compartir");
    await mkdir(dir, { recursive: true });
    const conFoto = (d: DatosParaCompartir): DatosParaCompartir => {
      const f = fotosDeLaCarrera(d.clave).portada;
      return { ...d, foto: f ? { src: f.src, credito: creditoDeLaFoto(f) } : null };
    };
    const casos: Array<[string, DatosParaCompartir]> = [
      ["sevilla", conFoto(SIN_FOTO)],
      ["sevilla-sin-foto", SIN_FOTO],
      ["valencia", conFoto({ ...SIN_FOTO, clave: "maraton-valencia", carrera: "Valencia Trinidad Alfonso Maratón", distancia: "Maratón", fecha: "2026-12-06", ciudad: "Valencia" })],
      ["vilamoura", conFoto({ ...SIN_FOTO, clave: "im703-vilamoura-algarve", carrera: "IRONMAN 70.3 Vilamoura-Algarve", distancia: "Media distancia", fecha: "2027-04-03", ciudad: "Vilamoura" })],
    ];
    for (const [nombre, d] of casos) {
      await writeFile(join(dir, `enlace-${nombre}.png`), new Uint8Array(await (await respuestaDelEnlace(d)).arrayBuffer()));
      await writeFile(join(dir, `historia-${nombre}.png`), new Uint8Array(await (await respuestaDeLaHistoria(d)).arrayBuffer()));
    }
  }, 120_000);
});
