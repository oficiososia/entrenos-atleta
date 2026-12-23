"use client";

import { usePathname } from "next/navigation";

import { Page } from "@/components/layout/layouts";
import { CardSkeleton, Skeleton } from "@/components/ui/skeleton";
import { EsqueletoDeHoy } from "@/components/hoy/esqueletos";
import { Pantalla } from "@/components/layout/transiciones";
import { AjustesEsqueleto } from "@/components/cuenta/ajustes-esqueleto";

/**
 * Esqueleto del grupo (app).
 *
 * Este fichero cubre la página «Hoy» Y las rutas del grupo que no traen su
 * propio `loading.tsx` (/ajustes, /zonas). Por eso mira la ruta: la silueta de
 * «Hoy» es muy específica (título grande, el tiempo, la sesión y la forma) y
 * enseñarla en /ajustes sería peor que no enseñar nada. Es un componente de
 * cliente solo por `usePathname()`; no carga datos ni tiene estado.
 *
 * El grueso del tiempo de espera de «Hoy» lo cubre el `<Suspense>` de
 * `page.tsx`, que pinta el MISMO `EsqueletoDeHoy`: así el salto entre el
 * esqueleto de navegación y el de datos es invisible.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * EL SALTO DE 96px
 * ─────────────────────────────────────────────────────────────────────────
 * Este esqueleto se pintaba a `max-w-3xl` (768px) y las cinco rutas que cubre
 * —/ajustes, /perfil, /mi-semana y /donde-entrenar— se pintan a
 * `max-w-2xl` (672px). Al terminar la carga, el contenido encogía 96px de
 * golpe delante del atleta.
 *
 * La causa no era el número equivocado: era que hubiera DOS números. Ahora el
 * esqueleto usa la misma primitiva `<Page>` que van a usar las páginas, así
 * que el ancho es literalmente el mismo objeto y no puede volver a
 * desincronizarse. Lo mismo vale para el `padding`: `<Page>` a menos de 640px
 * pinta exactamente el `px-4 py-6` que había aquí escrito a mano, de modo que
 * en móvil no se mueve un píxel.
 */
export default function Loading() {
  const pathname = usePathname();

  // /ajustes tiene su silueta (`ajustes/(inicio)/loading.tsx`), pero si se
  // toca antes de que Next la haya precargado sale ESTE esqueleto: que sea la
  // misma, y no cajas grises sin cabecera (transiciones, 23-dic-2026).
  if (pathname === "/ajustes") return <AjustesEsqueleto />;

  if (pathname === "/") {
    return (
      <Pantalla>
        <EsqueletoDeHoy />
      </Pantalla>
    );
  }

  return (
    <Pantalla>
      <Page>
        <Skeleton className="mb-4 h-8 w-48" />
        <Skeleton className="mb-6 h-32 w-full" />
        <div className="flex flex-col gap-3">
          <CardSkeleton rows={3} />
          <CardSkeleton rows={3} />
          <CardSkeleton rows={2} />
        </div>
      </Page>
    </Pantalla>
  );
}
