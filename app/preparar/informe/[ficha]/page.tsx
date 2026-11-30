import { redirect } from "next/navigation";

import { exigirPaginaPublica, FICHA } from "@/lib/preparacion-carrera/pagina-publica";

/** Bloquea a propósito: apagada tiene que ser un 404 de verdad (`exigirPaginaPublica`). */
export const instant = false;

/**
 * `/preparar/informe/<ficha>` — la dirección de antes del plan de una petición
 * pública. Desde el formulario sin correo (30-nov-2026) el plan vive en SU
 * ENLACE PERSONAL (`/preparar/mis-datos/<ficha>`: el estado, el plan con la
 * calculadora y «Guardar en PDF», y sus datos): aquí solo se redirige, para que
 * un enlace viejo siga valiendo. Apagada la página, 404.
 */
export default async function InformePublicoPage({ params }: { params: Promise<{ ficha: string }> }) {
  await exigirPaginaPublica();
  const { ficha } = await params;
  redirect(FICHA.test(ficha) ? `/preparar/mis-datos/${ficha}` : "/");
}
