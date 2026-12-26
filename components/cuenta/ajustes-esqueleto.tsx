import { Page } from "@/components/layout/layouts";
import { Cielo } from "@/components/layout/cielo";
import { CabeceraGrande } from "@/components/layout/cabecera-grande";
import { Pantalla } from "@/components/layout/transiciones";
import s from "@/components/cuenta/ajustes.module.css";
import { FilaDeAjustesEsqueleto, GrupoDeAjustes, GruposDeAjustes } from "@/components/cuenta/lista-de-ajustes";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Silueta de /ajustes: la pantalla de verdad sin sus datos, con la MISMA forma
 * (base de iPhone, 23-dic-2026). La cabecera grande con el título ya puesto,
 * la fila de la cuenta (avatar, nombre y una línea) y los tres primeros grupos
 * con sus filas en hueso: «Tu plan» (3), «Avisos y aspecto» (2) y «Cuenta»
 * (5), que llenan de sobra la primera pantalla de un iPhone. Los rótulos, que
 * no dependen de los datos, van de verdad. Al llegar la pantalla, el hueso se
 * funde con el texto y nada cambia de sitio.
 *
 * La usan `app/(app)/ajustes/(inicio)/loading.tsx` y el esqueleto del grupo
 * (`app/(app)/loading.tsx`), que sale cuando la ruta aún no se ha precargado.
 */
export function AjustesEsqueleto() {
  return (
    <Pantalla>
      <Cielo alto="corto">
        <Page className={s.paginaConCabecera}>
          <CabeceraGrande
            titulo="Ajustes"
            className={s.cabeceraGrande}
            /* Un `<span>`, no `Skeleton` (que es un `<div>`): el subtítulo de la
               cabecera es un `<p>`, y un `<div>` dentro se sale de él al pintarse
               en el servidor y baja la silueta entera 24 px. */
            subtitulo={<span aria-hidden className="esqueleto inline-block h-[11px] w-64 max-w-full rounded-md bg-[color:var(--color-surface-2)] align-middle" />}
          />
          <GruposDeAjustes>
            <GrupoDeAjustes id="ajustes-cuenta-tuya-cargando" className="pt-2!">
              <div className={s.perfil} aria-hidden>
                <Skeleton className="size-[58px] flex-none rounded-full" />
                <div className={s.perfilTexto}>
                  <div className="flex h-[25px] items-center">
                    <Skeleton className="h-4 w-36" />
                  </div>
                  <div className="mt-px flex h-[18px] items-center">
                    <Skeleton className="h-[11px] w-44" />
                  </div>
                  <div className="mt-px flex h-[18px] items-center">
                    <Skeleton className="h-[11px] w-32" />
                  </div>
                </div>
              </div>
            </GrupoDeAjustes>
            <GrupoDeAjustes id="ajustes-tu-plan-cargando" titulo="Tu plan">
              <FilaDeAjustesEsqueleto ancho="42%" />
              <FilaDeAjustesEsqueleto ancho="50%" />
              <FilaDeAjustesEsqueleto ancho="30%" />
            </GrupoDeAjustes>
            <GrupoDeAjustes id="ajustes-avisos-cargando" titulo="Avisos y aspecto">
              <FilaDeAjustesEsqueleto ancho="80%" conValor={false} />
              <FilaDeAjustesEsqueleto ancho="34%" />
            </GrupoDeAjustes>
            <GrupoDeAjustes id="ajustes-cuenta-cargando" titulo="Cuenta">
              <FilaDeAjustesEsqueleto ancho="28%" />
              <FilaDeAjustesEsqueleto ancho="46%" conValor={false} conDetalle />
              <FilaDeAjustesEsqueleto ancho="30%" conValor={false} />
              <FilaDeAjustesEsqueleto ancho="66%" />
              <FilaDeAjustesEsqueleto ancho="40%" conValor={false} conDetalle />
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
