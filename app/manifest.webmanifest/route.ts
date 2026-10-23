import { respuestaManifiesto } from "@/lib/pwa/manifiesto";

/** `/manifest.webmanifest` — el de siempre (arranca en `/`). Estático; el contenido vive en `lib/pwa/manifiesto.ts`. */
export function GET() {
  return respuestaManifiesto("/", "public, max-age=3600");
}
