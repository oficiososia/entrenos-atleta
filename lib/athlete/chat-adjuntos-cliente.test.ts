/**
 * `comprimirFoto`: si el navegador no puede re-codificar la foto (HEIC en
 * Chrome), NO se sube el original —llevaría su EXIF con el GPS—: se rechaza
 * con un mensaje claro. Entorno `node`: `createImageBitmap` y `document` se
 * simulan.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", () => ({ createClient: vi.fn() }));

import { ErrorDeAdjunto, FOTO_NO_PREPARABLE, comprimirFoto } from "./chat-adjuntos-cliente";

afterEach(() => vi.unstubAllGlobals());

describe("comprimirFoto", () => {
  it("una foto que el navegador no sabe leer se rechaza; nunca se devuelve el original", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn(async () => Promise.reject(new Error("formato no soportado"))));
    const heic = new File([new Uint8Array([1, 2, 3])], "IMG_0001.HEIC", { type: "image/heic" });
    await expect(comprimirFoto(heic)).rejects.toThrow(FOTO_NO_PREPARABLE);
    // Un JPEG válido de tipo y tamaño tampoco pasa tal cual (antes sí: con su EXIF).
    const jpeg = new File([new Uint8Array([1, 2, 3])], "foto.jpg", { type: "image/jpeg" });
    const e = await comprimirFoto(jpeg).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ErrorDeAdjunto);
    expect((e as Error).message).toBe("Esta foto no se puede preparar; prueba con otra o haz una captura.");
  });

  it("si no hay canvas o no sale el JPEG, también se rechaza", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 100, height: 100, close: vi.fn() })));
    vi.stubGlobal("document", {
      createElement: () => ({ width: 0, height: 0, getContext: () => null, toBlob: vi.fn() }),
    });
    const png = new File([new Uint8Array([1])], "foto.png", { type: "image/png" });
    await expect(comprimirFoto(png)).rejects.toThrow(FOTO_NO_PREPARABLE);
  });

  it("si se puede leer, sale re-codificada a JPEG (sin los metadatos del original)", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 3000, height: 2000, close: vi.fn() })));
    const blob = new Blob([new Uint8Array([9])], { type: "image/jpeg" });
    const ctx = { fillStyle: "", fillRect: vi.fn(), drawImage: vi.fn() };
    vi.stubGlobal("document", {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => ctx,
        toBlob: (cb: (b: Blob | null) => void) => cb(blob),
      }),
    });
    const original = new File([new Uint8Array([1, 2, 3])], "foto.png", { type: "image/png" });
    const r = await comprimirFoto(original);
    expect(r.mime).toBe("image/jpeg");
    expect(r.blob).toBe(blob);
    expect(r.blob).not.toBe(original);
    expect(ctx.drawImage).toHaveBeenCalled();
  });
});
