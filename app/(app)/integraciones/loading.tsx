import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import { VueltaDeLaDireccion } from "@/components/cuenta/vuelta-de-la-direccion";
import { LineasEnHueso } from "@/components/cuenta/subpantallas-esqueleto";
import { FilaDeAjustesEsqueleto, GrupoDeAjustes, GruposDeAjustes } from "@/components/cuenta/lista-de-ajustes";
import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";

/**
 * Silueta de `/integraciones`, con la forma de lo que hay hoy (sin alta de
 * OAuth, `components/integraciones/reloj-a-mano.tsx`): la cabecera con su
 * descripción en hueso (depende de si el reloj es conectable), el grupo «Tu
 * reloj» con su fila y su pie de tres líneas, y «Mientras tanto» con sus dos
 * filas. Con alta de OAuth lo que llega es el asistente, que ya pinta su
 * propio hueso mientras lee lo marcado en el navegador.
 */
export default function Loading() {
  return (
    <Pantalla>
      <Cielo alto="corto">
        <Page>
          <CabeceraDeAjustes
            vuelta={<VueltaDeLaDireccion />}
            titulo="Integraciones"
            descripcion={<LineasEnHueso alto={20} anchos={["100%", "92%", "60%"]} />}
          />
          <GruposDeAjustes>
            <GrupoDeAjustes
              id="integraciones-reloj-cargando"
              titulo="Tu reloj"
              pie={<LineasEnHueso anchos={["100%", "92%", "40%"]} />}
            >
              <FilaDeAjustesEsqueleto ancho="56%" />
            </GrupoDeAjustes>
            <GrupoDeAjustes id="integraciones-mientras-cargando" titulo="Mientras tanto">
              <FilaDeAjustesEsqueleto ancho="62%" conValor={false} conDetalle />
              <FilaDeAjustesEsqueleto ancho="40%" conValor={false} conDetalle />
            </GrupoDeAjustes>
          </GruposDeAjustes>
          <span className="sr-only" role="status">
            Cargando Integraciones…
          </span>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
