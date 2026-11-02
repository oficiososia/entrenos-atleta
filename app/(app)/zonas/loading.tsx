import { Deck, Page, Prose } from "@/components/layout/layouts";
import { Cielo } from "@/components/layout/cielo";
import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import { Skeleton } from "@/components/ui/skeleton";
import { Pantalla } from "@/components/layout/transiciones";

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
/**
 * La silueta de `/zonas` con su forma de ahora (26-oct-2026): título, las
 * zonas (en móvil, el selector de deporte y UNA tabla; desde 1024, las tres) y
 * debajo los umbrales en dos grupos de filas. Misma forma que lo que llega, para
 * que nada salte al cargar. Desde Amanecer (2-nov-2026), con el MISMO cielo y la
 * MISMA cabecera que la página (el título no se carga: ya se sabe).
 */
export default function Loading() {
  return (
    <Pantalla>
      <Cielo alto="corto">
        <Page>
          <CabeceraDeAjustes
            volver
            titulo="Zonas y umbrales"
            descripcion="A cuánto va cada zona que te prescribe tu entrenador."
          />

          <div className="flex flex-col gap-3">
            <Skeleton className="h-6 w-28" />
            <Skeleton className="h-[50px] w-full rounded-full lg:hidden" />
            <Deck>
              {Array.from({ length: 3 }, (_, i) => (
                <Skeleton
                  key={i}
                  className={
                    i === 0
                      ? "h-96 w-full rounded-[var(--radius-tarjeta)]"
                      : "h-96 w-full rounded-[var(--radius-tarjeta)] max-lg:hidden"
                  }
                />
              ))}
            </Deck>
          </div>

          <div className="mt-8 flex flex-col gap-3">
            <Skeleton className="h-6 w-36" />
            <Prose>
              <div className="flex flex-col gap-4">
                <Skeleton className="h-[13.5rem] w-full rounded-[var(--radius-tarjeta)]" />
                <Skeleton className="h-36 w-full rounded-[var(--radius-tarjeta)]" />
                <Skeleton className="h-12 w-full rounded-lg sm:ml-auto sm:w-32" />
              </div>
            </Prose>
          </div>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
