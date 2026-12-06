/**
 * LA FOTO DEL SITIO dentro de las imágenes para compartir (`imagenes-para-compartir.tsx`):
 * la misma miniatura de Wikimedia Commons que pinta la portada (`fotos-de-la-guia.ts`, `fotosDeLaCarrera(clave).portada`),
 * traída en el servidor y metida como `data:` para que el dibujo (Satori) no la
 * pida él. Con User-Agent (lo pide Wikimedia), un tope de tiempo y de tamaño, y
 * solo JPEG/PNG. Si falla, null: la imagen sale con el cielo, nunca rota.
 * Se guarda en memoria del proceso (unas pocas): la foto de una carrera no cambia.
 */

const MAX_BYTES = 4 * 1024 * 1024;
const MAX_EN_MEMORIA = 12;
const TIEMPO_MS = 3500;
const TIPOS = new Set(["image/jpeg", "image/png"]);

const enMemoria = new Map<string, string>();

/** La foto como `data:image/…;base64,…`, o null. `pedir` se cambia en los tests. */
export async function fotoComoDato(src: string, pedir: typeof fetch = fetch): Promise<string | null> {
  if (!/^https:\/\//.test(src)) return null;
  const guardada = enMemoria.get(src);
  if (guardada) return guardada;
  try {
    const r = await pedir(src, {
      headers: { "User-Agent": "entrenos-atleta/0.1 (app de entrenamiento; contacto vía github)", Accept: "image/jpeg,image/png" },
      signal: AbortSignal.timeout(TIEMPO_MS),
      cache: "no-store",
    });
    const tipo = (r.headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase();
    if (!r.ok || !TIPOS.has(tipo)) return null;
    const bytes = await r.arrayBuffer();
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_BYTES) return null;
    const dato = `data:${tipo};base64,${Buffer.from(bytes).toString("base64")}`;
    if (enMemoria.size >= MAX_EN_MEMORIA) enMemoria.delete(enMemoria.keys().next().value!);
    enMemoria.set(src, dato);
    return dato;
  } catch {
    return null;
  }
}
