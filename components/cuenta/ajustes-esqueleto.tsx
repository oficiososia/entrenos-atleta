import { Activity, CloudSun, MapPin, Plug, Route, Target } from "lucide-react";

import { Page } from "@/components/layout/layouts";
import { Cielo } from "@/components/layout/cielo";
import { Pantalla } from "@/components/layout/transiciones";
import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import { FilaDeAjustesEsqueleto, GrupoDeAjustes, GruposDeAjustes } from "@/components/cuenta/lista-de-ajustes";
import { Skeleton } from "@/components/ui/skeleton";
import { iconoNexo } from "@/components/ui/icon";

/**
 * Silueta de /ajustes (transiciones, 23-dic-2026). Hasta hoy la cubría el
 * esqueleto genérico del grupo —cajas grises sin cabecera—, y al llegar la
 * pantalla aparecía de golpe la cabecera verde y todo cambiaba de sitio.
 *
 * Ahora es la pantalla de verdad sin sus datos: el mismo cielo corto, la
 * cabecera «Ajustes» (el hueco de la línea de cuántas cosas faltan) y los dos
 * primeros grupos con sus filas reales —«Tu plan» y «Cuenta» llenan la
 * primera pantalla de un iPhone—, con el hueco solo en lo que viene de la base.
 * Las filas, con su línea de detalle: el caso de quien ya lo tiene todo dicho.
 *
 * La usan `app/(app)/ajustes/(inicio)/loading.tsx` y el esqueleto del grupo
 * (`app/(app)/loading.tsx`), que sale cuando la ruta aún no se ha precargado.
 */
export function AjustesEsqueleto() {
  return (
    <Pantalla>
      <Cielo alto="corto">
        <Page>
          <CabeceraDeAjustes
            titulo="Ajustes"
            descripcion={<Skeleton className="inline-block h-[0.9em] w-60 max-w-full bg-white/20 align-middle" />}
          />
          <GruposDeAjustes>
            <GrupoDeAjustes id="ajustes-tu-plan-cargando" titulo="Tu plan" className="lg:max-w-[calc((100%-16px)*2/3)]">
              <FilaDeAjustesEsqueleto icono={iconoNexo("calendario")} titulo="Disponibilidad" ancho="w-44" />
              <FilaDeAjustesEsqueleto icono={Activity} titulo="Zonas y umbrales" ancho="w-36" />
              <FilaDeAjustesEsqueleto icono={Target} titulo="Objetivos" ancho="w-40" />
            </GrupoDeAjustes>
            <GrupoDeAjustes id="ajustes-cuenta-cargando" titulo="Cuenta" className="lg:max-w-[calc((100%-16px)*2/3)]">
              <FilaDeAjustesEsqueleto icono={MapPin} titulo="Dónde entrenar" ancho="w-48" />
              <FilaDeAjustesEsqueleto icono={Route} titulo="Mis rutas" ancho="w-44" />
              <FilaDeAjustesEsqueleto icono={CloudSun} titulo="Tus sitios para el tiempo" ancho="w-20" />
              <FilaDeAjustesEsqueleto icono={Plug} titulo="Integraciones" ancho="w-52" />
            </GrupoDeAjustes>
          </GruposDeAjustes>
          <span className="sr-only" role="status">
            Cargando Ajustes…
          </span>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
