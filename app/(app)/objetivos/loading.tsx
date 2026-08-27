import { Deck, Page, Prose } from "@/components/layout/layouts";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Esqueleto de `/objetivos`.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * POR QUÉ ESTE FICHERO SE TOCA EN EL REDISEÑO
 * ─────────────────────────────────────────────────────────────────────────
 * Su página ya se había migrado a `<Page>` + `<Prose>` + `<Deck>` y este
 * esqueleto se quedó con el `mx-auto w-full max-w-2xl px-4 py-6` escrito a
 * mano. El resultado medido a 1440px de ventana: el esqueleto se pintaba a
 * 672px y, al llegar los datos, la pantalla saltaba de golpe a los 1136px
 * útiles que da `<Page>` — un salto de 464px delante del atleta, hermano del
 * salto de 96px que el informe de auditoría (HALLAZGOS §6) documentó en el
 * esqueleto del grupo.
 *
 * La causa no es el número equivocado, es que haya DOS números. Por eso este
 * fichero no copia las medidas de su página: usa LAS MISMAS PRIMITIVAS, que
 * son el mismo objeto CSS. Así no puede volver a desincronizarse.
 *
 * La silueta espeja pieza por pieza lo que va a aparecer:
 *
 *  · `<Prose>` para el hueco del formulario de alta — la página lo mete ahí
 *    (68ch ≈ 605px a partir de 1024px) porque un formulario se lee a medida
 *    de lectura, no a ancho de monitor.
 *  · `<Deck>` para las carreras — tres siluetas, que es justo lo que cabe en
 *    la primera fila de la baraja a 1440px (3 columnas de 363px).
 *
 * A 390px no se mueve un píxel: `<Page>` pinta el mismo `px-4 py-6` de antes,
 * `<Prose>` no acota nada por debajo de 1024 y el hueco del `<Deck>` en móvil
 * (12px) es exactamente el `gap-3` que tenía la columna de siluetas.
 */
export default function Loading() {
  return (
    <Page>
      <header className="mb-6 flex items-center gap-3">
        <Skeleton className="size-10 rounded-lg" />
        <div className="flex flex-col gap-1.5">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-3 w-64" />
        </div>
      </header>

      <Prose className="mb-6">
        <Skeleton className="h-48 w-full rounded-xl" />
      </Prose>

      <Skeleton className="mb-3 h-3 w-20" />
      <Deck>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-24 w-full rounded-lg" />
        ))}
      </Deck>
    </Page>
  );
}
