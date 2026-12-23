"use client";

import { useParams } from "next/navigation";

import { Page } from "@/components/layout/layouts";
import { Skeleton } from "@/components/ui/skeleton";
import { Compartido, Pantalla, nombreCompartido } from "@/components/layout/transiciones";
import { Cielo } from "@/components/layout/cielo";

import styles from "@/components/actividades/actividades.module.css";
import s from "@/components/actividades/pantalla.module.css";

/**
 * Esqueleto del detalle de una actividad: el MISMO cielo y la misma medida
 * (`<Page>`) que la página, y sus mismas piezas en el mismo sitio —el
 * «‹ Actividades», el día en grande, la cabeza (`.cabeza`: el héroe y, en el
 * iPad, lo que lo acompaña a su lado) y la gráfica con el techo de 760px—,
 * para que nada salte al resolverse la carga.
 *
 * Va dentro de `.documento` (`actividades.module.css`) con las mismas
 * clases-gancho (`.volver`, `.acciones`, la de acciones última en el DOM): es
 * la MISMA regla de rejilla la que coloca el botón de intervals.icu arriba a
 * la derecha en escritorio en los dos sitios.
 *
 * ELEMENTO COMPARTIDO (transiciones, 23-dic-2026): la silueta del héroe lleva
 * el MISMO nombre que la ficha de la lista y que el héroe de la página
 * (`actividad-<id>`, sacado de la URL: por eso es de cliente). Así la ficha
 * tocada viaja a su sitio en cuanto se toca, aunque los datos tarden, y al
 * llegar la página la silueta se convierte en el héroe de verdad (la misma
 * pareja). El alto, el del héroe en el móvil (251 px medidos a 375 y 430).
 */
export default function Loading() {
  const { id } = useParams<{ id: string }>();
  return (
    <Pantalla>
      <Cielo>
        <Page>
          <div className={styles.documento}>
            <Skeleton className={`-mt-3 mb-1 h-11 w-36 rounded-[var(--radio-control)] ${styles.volver}`} />
            <Skeleton className="mb-3 h-4 w-44" />
            <div className="flex flex-col gap-4">
              <div className={s.cabeza}>
                <Compartido nombre={nombreCompartido.actividad(id)}>
                  <Skeleton className="h-[251px] w-full rounded-[var(--radius-tarjeta)] sm:h-[250px]" />
                </Compartido>
                <div className={s.lado}>
                  <Skeleton className="h-[120px] w-full rounded-[var(--radius-tarjeta)]" />
                </div>
              </div>
              <Skeleton className={`h-[300px] w-full rounded-[var(--radius-tarjeta)] ${styles.grafica}`} />
            </div>
            <div className={`mt-4 flex flex-wrap items-center gap-2 lg:mt-0 ${styles.acciones}`}>
              <Skeleton className="h-11 w-48 rounded-full" />
            </div>
          </div>
          <span className="sr-only" role="status">
            Cargando la actividad…
          </span>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
