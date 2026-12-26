import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import { FilaDeAjustes, FilaDeAjustesEsqueleto, GrupoDeAjustes, GruposDeAjustes } from "@/components/cuenta/lista-de-ajustes";
import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import { NOMBRE_CONSENTIMIENTO, SI_LO_RETIRAS, TIPOS_DE_CONSENTIMIENTO } from "@/lib/consentimientos/textos";

/**
 * Silueta de `/ajustes/privacidad`, con la MISMA forma que la pantalla: la
 * cabecera ya puesta y un grupo por permiso con su rótulo de verdad (no
 * depende de los datos), sus filas en hueso (el estado, «Leer el texto» y la
 * acción; los términos, ya aceptados, no llevan acción) y su pie, también de
 * verdad (lo que pasa si lo retiras no depende de nada). «Textos»
 * no depende de nada: va entero.
 */
export default function Loading() {
  return (
    <Pantalla>
      <Cielo alto="corto">
        <Page>
          <CabeceraDeAjustes volver titulo="Privacidad" descripcion="Tus permisos: los das y los retiras cuando quieras." />
          <GruposDeAjustes>
            {TIPOS_DE_CONSENTIMIENTO.map((t) => (
              <GrupoDeAjustes
                key={t}
                id={`consentimiento-${t}-cargando`}
                titulo={NOMBRE_CONSENTIMIENTO[t]}
                pie={SI_LO_RETIRAS[t]}
              >
                <FilaDeAjustesEsqueleto conCuadrado={false} ancho="66%" />
                <FilaDeAjustesEsqueleto conCuadrado={false} ancho="32%" conValor={false} />
                {t === "terminos" ? null : <FilaDeAjustesEsqueleto conCuadrado={false} ancho="20%" conValor={false} />}
              </GrupoDeAjustes>
            ))}
            <GrupoDeAjustes id="privacidad-textos-cargando" titulo="Textos">
              <FilaDeAjustes href="/terminos" titulo="Términos de uso" />
              <FilaDeAjustes href="/privacidad" titulo="Política de privacidad" />
            </GrupoDeAjustes>
          </GruposDeAjustes>
          <span className="sr-only" role="status">
            Cargando tus permisos…
          </span>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
