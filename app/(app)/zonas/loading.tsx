import { Deck, Page, Prose } from "@/components/layout/layouts";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Silueta de /zonas.
 *
 * Antes era esto entero: un `<div className="flex flex-1 items-center
 * justify-center p-8">` con una rueda girando dentro. Ni un `max-w-*`, ni una
 * forma, ni nada que se pareciera a la página que estaba cargando — así que al
 * resolverse la carga no había transición, había un CAMBIO DE PANTALLA: una
 * rueda centrada en mitad del monitor y de golpe una cabecera arriba a la
 * izquierda, un formulario y tres tablas.
 *
 * Un esqueleto tiene un único trabajo, y es prometer la forma correcta. De ahí
 * las tres decisiones de este fichero:
 *
 *  1. **Las mismas primitivas que la página.** `<Page>` fuera, `<Prose>` para
 *     el formulario, `<Deck>` para las tres tablas. No es que coincidan los
 *     números: es que son literalmente el mismo objeto, así que no pueden
 *     desincronizarse. Escribir el ancho dos veces es lo que produjo el salto
 *     de 96px entre el esqueleto global —768px— y las cinco páginas que cubre
 *     —672px—, y esa lección es lo único que hay que copiar de aquel fallo.
 *
 *  2. **La rejilla de campos también se calca**, con su `sm:grid-cols-2`. Si
 *     la silueta prometiera cinco renglones apilados y la página entregara
 *     tres filas de dos, la promesa sería falsa justo en el escalón donde más
 *     se nota, que es el de tablet en adelante.
 *
 *  3. **No hay hueco para los dos avisos** (mFTP y pulso máximo). Es la misma
 *     decisión que `page.tsx` toma con sus `<Suspense fallback={null}>`: los
 *     dos devuelven `null` en el caso normal, y reservarles sitio sería
 *     prometer algo que casi nunca llega — una caja que late y luego se
 *     desploma, que es exactamente el CLS de 0,0735 que se midió en 390×844.
 *
 * A 390px `<Page>` pinta el `px-4 py-6` de siempre, `<Prose>` no acota nada y
 * `<Deck>` es una columna con hueco de 12px. La silueta cae donde caerá el
 * contenido.
 */
export default function Loading() {
  return (
    <Page>
      {/* Cabecera: cuadrado de 40px, título y su descripción. */}
      <div className="mb-6 flex items-center gap-3">
        <Skeleton className="size-10 shrink-0 rounded-lg" />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="h-4 w-full sm:max-w-[var(--layout-measure-desc)]" />
        </div>
      </div>

      <Prose>
        <Card>
          <CardContent className="p-4 sm:p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              {/* Cinco campos: etiqueta corta, caja de escritura y frase de
                  ayuda. Las cinco siluetas son iguales porque los cinco campos
                  lo son — lo único que cambia entre ellos es el texto. */}
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} className="flex flex-col gap-1.5">
                  <Skeleton className="h-3 w-32" />
                  <Skeleton className="h-[42px] w-full rounded-md" />
                  <Skeleton className="h-3 w-full" />
                </div>
              ))}
            </div>
            {/* El botón vive pegado a la derecha, y mide 44px en móvil y 36 de
                640 para arriba: es el suelo táctil de la casa, no un número
                inventado por esta silueta. */}
            <div className="mt-4 flex justify-end pt-1">
              <Skeleton className="h-11 w-56 rounded-lg lg:h-9" />
            </div>
          </CardContent>
        </Card>

        <div className="mt-4 flex flex-col gap-1.5">
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-3/4" />
        </div>
      </Prose>

      {/* Las tres tablas de zona: título de sección, frase de apoyo y la
          baraja — la misma forma que arma `zones-table.tsx`. */}
      <div className="mt-6 flex flex-col gap-3">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="-mt-1 h-3 w-full sm:max-w-[var(--layout-measure-desc)]" />
        <Deck>
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-72 w-full rounded-xl" />
          ))}
        </Deck>
      </div>
    </Page>
  );
}
