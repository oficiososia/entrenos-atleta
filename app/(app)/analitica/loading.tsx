import { Page } from "@/components/layout/layouts";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Silueta de /analitica.
 *
 * Va envuelta en `<Page>` y no en el `mx-auto w-full max-w-3xl px-4 py-6` que
 * tenía, por el mismo motivo por el que la página lo cambió: si el esqueleto y
 * la página no comparten la MISMA medida, al resolverse la carga el contenido
 * salta. Es el fallo que la auditoría encontró en el esqueleto global —768px de
 * silueta contra 672px de página, 96px de brinco al terminar de cargar— y la
 * forma de no repetirlo es no volver a escribir el ancho aquí: se pide.
 *
 * La barra de controles encoge a partir de 1024px porque ahí sus tres grupos de
 * fichas pasan de estar apilados a ir en fila; una silueta que promete tres
 * renglones y luego entrega uno miente sobre su tamaño igual que si mintiera al
 * revés.
 */
export default function Loading() {
  return (
    <Page>
      <div className="mb-6 flex items-center gap-3">
        <Skeleton className="size-10 rounded-lg" />
        <div className="flex flex-1 flex-col gap-1.5">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-3 w-48" />
        </div>
      </div>
      <Skeleton className="mb-3 h-4 w-40" />
      <Skeleton className="mb-4 h-28 w-full rounded-xl lg:h-20" />
      <Skeleton className="h-44 w-full rounded-xl" />
    </Page>
  );
}
