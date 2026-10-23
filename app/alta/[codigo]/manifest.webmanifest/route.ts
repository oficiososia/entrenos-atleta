import { inicioDelAlta, respuestaManifiesto } from "@/lib/pwa/manifiesto";

/**
 * `/alta/<código>/manifest.webmanifest` — el manifiesto que enlaza la página
 * del alta: la app instalada desde aquí ARRANCA en este alta, así que el
 * enlace sobrevive a la instalación (en iOS la app instalada no comparte
 * almacenamiento con Safari: lo único que pasa de uno a otro es la URL).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  return respuestaManifiesto(inicioDelAlta(codigo), "private, max-age=0, must-revalidate");
}
