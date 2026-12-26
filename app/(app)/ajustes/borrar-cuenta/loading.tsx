import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import { FilaDeAjustesEsqueleto, GrupoDeAjustes, GruposDeAjustes, piezasDeFormulario as pf } from "@/components/cuenta/lista-de-ajustes";
import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Silueta de `/ajustes/borrar-cuenta`, con la MISMA forma que la pantalla: la
 * cabecera, los dos grupos con sus rótulos y sus pies de verdad (no dependen
 * de ningún dato) y el botón del pie en hueso, con su alto (48).
 */
export default function Loading() {
  return (
    <Pantalla>
      <Cielo alto="corto">
        <Page>
          <CabeceraDeAjustes
            volver
            titulo="Borrar mi cuenta"
            descripcion="Se borra todo: tu ficha, tus entrenos, el chat y tu acceso. No se puede deshacer."
          />
          <GruposDeAjustes>
            <GrupoDeAjustes id="borrar-antes-cargando" titulo="Antes de borrar" pie="Un fichero con todo lo tuyo. Después de borrar ya no se puede sacar.">
              <FilaDeAjustesEsqueleto conCuadrado={false} ancho="62%" />
            </GrupoDeAjustes>
            <GrupoDeAjustes id="borrar-confirmar-cargando" titulo="Confirmación" pie="En mayúsculas. Hasta que no la escribas, el botón no se enciende.">
              <FilaDeAjustesEsqueleto conCuadrado={false} ancho="40%" />
            </GrupoDeAjustes>
            <div className={pf.acciones} aria-hidden>
              <Skeleton className="h-12 w-full rounded-[var(--radio-boton)]" />
              <p className={pf.estado} />
            </div>
          </GruposDeAjustes>
          <span className="sr-only" role="status">
            Cargando…
          </span>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
