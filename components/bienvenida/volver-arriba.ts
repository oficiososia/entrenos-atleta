/**
 * Al cerrar el tutorial, la pantalla vuelve a su principio: cada paso la bajó
 * para centrar su elemento y se quedaba ahí, con el título plegado (TUT-2,
 * 26-dic-2026).
 *
 * Lo que desplaza NO es la ventana: es el `.scroll` de la carcasa
 * (`components/ui/app-shell.tsx`), el padre de `<main id="contenido">`. Fuera de
 * la carcasa, el documento.
 */
export function volverArriba(suave: boolean, doc: Pick<Document, "getElementById" | "scrollingElement"> = document): void {
  const desplaza = doc.getElementById("contenido")?.parentElement ?? doc.scrollingElement;
  desplaza?.scrollTo({ top: 0, behavior: suave ? "smooth" : "auto" });
}
