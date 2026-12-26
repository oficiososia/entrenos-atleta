import type { Metadata } from "next";
import Link from "next/link";

import { Page } from "@/components/layout/layouts";
import { Cielo } from "@/components/layout/cielo";
import { Pantalla, IR_AL_DETALLE } from "@/components/layout/transiciones";
import { EntradaEscalonada } from "@/components/layout/entrada-escalonada";
import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import { CLASE_FILA, CLASE_LISTA, CLASE_SECCION, ContenidoDeFila, GruposDeAjustes } from "@/components/cuenta/lista-de-ajustes";
import v from "@/components/cuenta/subpantallas.module.css";
import { recorridoSegun } from "@/components/bienvenida/recorrido";
import { leerEstadoDelReloj } from "@/lib/intervals-icu/reloj-automatico-servidor";
import { GLOSARIO, type ClaveDeTermino } from "@/lib/ayuda/glosario";
import { anclaDeTermino, guiaSegun } from "@/lib/ayuda/guia";
import { cn } from "@/lib/utils";

import { IndiceDeLaGuia } from "./indice";

export const metadata: Metadata = {
  title: "Guía de Nexo",
};

/**
 * «Guía de Nexo» (`/ayuda`): cada pantalla en llano y, al final, todas las
 * siglas. Se llega desde Ajustes (grupo «Ayuda») y desde el último paso del
 * tutorial (`components/bienvenida/recorrido.ts`, `enlace`).
 *
 * Solo PINTA. Las secciones son `lib/ayuda/guia.ts`; la frase con que abre
 * cada una es la del paso del tutorial de esa pantalla (no se copia), y las
 * siglas, `lib/ayuda/glosario.ts` entero (el mismo texto que el «?»).
 *
 * Con la base de iPhone (23-dic-2026): arriba, la tira de anclas en chips de
 * radio 8 (`indice.tsx`); cada sección es un título de sección con su tarjeta
 * lisa debajo, y dentro la frase que la abre, una fila por cosa que se puede
 * hacer (15/22), sus palabras en chips y, al pie, «Ir a…» como fila con
 * chevron. El glosario, una fila por palabra. Mientras llega, `loading.tsx`.
 *
 * Sin datos del atleta salvo el interruptor del reloj automático
 * (`leerEstadoDelReloj`), que sin alta de OAuth no lee nada de la base.
 */
export default async function AyudaPage() {
  const reloj = await leerEstadoDelReloj();
  const GUIA = guiaSegun(reloj);
  const delTutorial = new Map(recorridoSegun(reloj).map((p) => [p.ancla, p.texto]));
  const terminos = Object.keys(GLOSARIO) as ClaveDeTermino[];

  return (
    <Pantalla entrada="escalonada">
      <Cielo alto="corto">
        <Page>
          <EntradaEscalonada className="contents">
            <CabeceraDeAjustes
              volver
              titulo="Guía de Nexo"
              descripcion="Qué hay en cada pantalla y qué significa cada palabra rara."
            />

            <GruposDeAjustes>
              <IndiceDeLaGuia secciones={GUIA} />

              {GUIA.map((s) => {
                const entrada = s.recorrido ? delTutorial.get(s.recorrido) : undefined;
                return (
                  <section key={s.id} id={s.id} aria-labelledby={`guia-${s.id}`} className={v.apartado}>
                    <h2 id={`guia-${s.id}`} className={CLASE_SECCION}>
                      {s.titulo}
                    </h2>
                    <div className={CLASE_LISTA}>
                      {entrada ? <p className={v.cuerpo}>{entrada}</p> : null}
                      <ul className={v.subfilas}>
                        {s.puntos.map((punto) => (
                          <li key={punto} className={v.cuerpo}>
                            {punto}
                          </li>
                        ))}
                      </ul>
                      {s.terminos?.length ? (
                        <p className={v.palabras}>
                          <span>Palabras</span>
                          {s.terminos.map((t) => (
                            <a key={t} href={`#${anclaDeTermino(t)}`} className={v.ancla} data-clase="palabra">
                              <span>{GLOSARIO[t].nombre}</span>
                            </a>
                          ))}
                        </p>
                      ) : null}
                      {s.ruta ? (
                        <Link href={s.ruta.href} transitionTypes={IR_AL_DETALLE} className={cn(CLASE_FILA, v.accion)}>
                          <ContenidoDeFila titulo={s.ruta.texto} />
                        </Link>
                      ) : null}
                    </div>
                  </section>
                );
              })}

              {/* EL GLOSARIO entero, el mismo texto del «?» de cada métrica. */}
              <section id="palabras" aria-labelledby="guia-palabras" className={v.apartado}>
                <h2 id="guia-palabras" className={CLASE_SECCION}>
                  Palabras que verás
                </h2>
                <dl className={CLASE_LISTA}>
                  {terminos.map((clave) => {
                    const t = GLOSARIO[clave];
                    return (
                      <div key={clave} id={anclaDeTermino(clave)} className={v.termino}>
                        <dt>{t.nombre}</dt>
                        <dd>{t.definicion}</dd>
                        <dd>{t.fuente}</dd>
                      </div>
                    );
                  })}
                </dl>
              </section>
            </GruposDeAjustes>
          </EntradaEscalonada>
        </Page>
      </Cielo>
    </Pantalla>
  );
}
