import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import { LineasEnHueso } from "@/components/cuenta/subpantallas-esqueleto";
import k from "@/components/cuenta/ajustes.module.css";
import { FilaDeAjustesEsqueleto, GrupoDeAjustes, GruposDeAjustes, piezasDeFila as f } from "@/components/cuenta/lista-de-ajustes";
import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Silueta de `/ajustes/tiempo`, con la MISMA forma que la pantalla
 * (`gestor.tsx`): la cabecera ya puesta (no depende de los datos) y los tres
 * grupos, «Tus sitios» con un sitio y su pie, la fila de la ubicación y
 * «Añadir» con sus dos filas. Los rótulos van de verdad. Al llegar los
 * sitios, el hueso se funde con el texto y nada cambia de sitio (con un solo
 * sitio guardado, que es lo normal).
 */
export default function Loading() {
  return (
    <Pantalla>
      <Cielo alto="corto">
        <Page>
          <CabeceraDeAjustes
            volver
            titulo="Tus sitios para el tiempo"
            descripcion="El principal es el de Hoy y el calendario; los demás, para mirarlos en El tiempo."
          />
          <GruposDeAjustes>
            <GrupoDeAjustes
              id="tiempo-sitios-cargando"
              titulo="Tus sitios"
              pie={<LineasEnHueso anchos={["52%"]} />}
            >
              <FilaDeAjustesEsqueleto conCuadrado={false} ancho="38%" conValor={false} conDetalle />
            </GrupoDeAjustes>
            {/* La fila de la ubicación, con su texto de verdad (a 390 parte en
                dos líneas) y el interruptor en hueso: si está activado solo lo
                sabe el navegador. */}
            <GrupoDeAjustes
              id="tiempo-ubicacion-cargando"
              pie="Solo en este dispositivo. Activado, si estás lejos de tu sitio principal ves el tiempo de donde estés."
            >
              <div className={k.fila} aria-hidden>
                <span className={f.texto}>
                  <span className={f.titulo}>Usar mi ubicación en este dispositivo</span>
                </span>
                <Skeleton className="h-[31px] w-[51px] flex-none rounded-full" />
              </div>
            </GrupoDeAjustes>
            <GrupoDeAjustes id="tiempo-anadir-cargando" titulo="Añadir" pie="Solo municipios de España.">
              <FilaDeAjustesEsqueleto conCuadrado={false} ancho="40%" />
              <FilaDeAjustesEsqueleto conCuadrado={false} ancho="46%" conValor={false} />
            </GrupoDeAjustes>
          </GruposDeAjustes>
          <span className="sr-only" role="status">
            Cargando tus sitios…
          </span>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
