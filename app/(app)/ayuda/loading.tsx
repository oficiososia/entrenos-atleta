import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import { CLASE_LISTA, CLASE_SECCION, GruposDeAjustes } from "@/components/cuenta/lista-de-ajustes";
import { LineasEnHueso } from "@/components/cuenta/subpantallas-esqueleto";
import v from "@/components/cuenta/subpantallas.module.css";
import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import { GUIA } from "@/lib/ayuda/guia";

import { IndiceDeLaGuia } from "./indice";

/**
 * Silueta de `/ayuda`, con la MISMA forma que la pantalla en lo que se ve al
 * entrar: la cabecera y la tira de anclas, de verdad (los títulos de las
 * secciones no dependen de ningún dato), y la primera sección con su título y
 * su tarjeta en hueso, tan larga como para llenar la pantalla. El resto queda
 * por debajo y llega con el texto.
 */
export default function Loading() {
  const primera = GUIA[0];
  return (
    <Pantalla>
      <Cielo alto="corto">
        <Page>
          <CabeceraDeAjustes volver titulo="Guía de Nexo" descripcion="Qué hay en cada pantalla y qué significa cada palabra rara." />
          <GruposDeAjustes>
            <IndiceDeLaGuia secciones={GUIA} />
            <section className={v.apartado}>
              <h2 className={CLASE_SECCION}>{primera.titulo}</h2>
              <div className={CLASE_LISTA} aria-hidden>
                {["94%", "78%", "88%", "70%", "92%", "64%", "84%", "74%"].map((ancho, i) => (
                  <div key={i} className={v.cuerpo}>
                    <LineasEnHueso alto={22} anchos={["100%", ancho]} />
                  </div>
                ))}
              </div>
            </section>
          </GruposDeAjustes>
          <span className="sr-only" role="status">
            Cargando la guía…
          </span>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
