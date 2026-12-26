import type { ReactNode } from "react";

import { Page } from "@/components/layout/layouts";
import { Cielo } from "@/components/layout/cielo";
import { Pantalla } from "@/components/layout/transiciones";
import k from "@/components/cuenta/ajustes.module.css";
import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import { VueltaDeLaDireccion } from "@/components/cuenta/vuelta-de-la-direccion";
import {
  FilaDeAjustesEsqueleto,
  GrupoDeAjustes,
  GruposDeAjustes,
  piezasDeFila,
  piezasDeFormulario,
} from "@/components/cuenta/lista-de-ajustes";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import e from "./disponibilidad.module.css";
import { DIAS, MATERIAL_CAMPO, MATERIAL_GIMNASIO, VASOS } from "./opciones";

/**
 * Silueta de /ajustes/disponibilidad: la pantalla de verdad sin sus datos, con
 * la MISMA forma (base de iPhone, 23-dic-2026). Todo lo que no depende de los
 * datos va de verdad: la cabecera, los rótulos, las preguntas y los pies. Lo
 * que se marca o se escribe va en hueso, y cada hueso es la caja de su control
 * (las opciones llevan su texto invisible dentro, así miden y parten de línea
 * igual que las de verdad). Al llegar la pantalla, el hueso se funde con el
 * control y nada cambia de sitio.
 *
 * Dos cosas SÍ dependen de los datos y aquí se elige una forma:
 *
 *  · El primer grupo es el del atleta de grupo (una fila: «Los marca tu
 *    grupo»). A quien va por libre le llegan en su lugar los días y las horas.
 *  · «Gimnasio» va desplegado (hace fuerza). A quien no la hace le llega solo
 *    la fila del interruptor.
 *
 * Hasta el 23-dic esta ruta no tenía silueta propia y salía la del grupo
 * (`app/(app)/loading.tsx`).
 */
export default function Loading() {
  return (
    <Pantalla>
      <Cielo alto="corto">
        <Page>
          <CabeceraDeAjustes vuelta={<VueltaDeLaDireccion />} titulo="Disponibilidad" descripcion="Cuánto y cuándo puedes entrenar." />

          <div className={e.formulario}>
            <GruposDeAjustes>
              <GrupoDeAjustes id="disponibilidad-del-grupo-cargando" titulo="Tus días y tus horas">
                <FilaDeAjustesEsqueleto conCuadrado={false} conValor={false} conDetalle ancho="52%" />
              </GrupoDeAjustes>

              <GrupoDeAjustes
                id="disponibilidad-gimnasio-cargando"
                titulo="Gimnasio"
                pie="Sin marcarlo, tu plan no lleva fuerza."
              >
                <div className={k.fila}>
                  <span className={piezasDeFila.texto}>
                    <span className={piezasDeFila.titulo}>Hago fuerza</span>
                  </span>
                  <Skeleton className="h-[31px] w-[51px] flex-none rounded-full" />
                </div>
                <Bloque pregunta="¿Qué días vas?">
                  <DiasEnHueso />
                </Bloque>
                <Bloque pregunta="¿Qué material tienes?">
                  <OpcionesEnHueso textos={MATERIAL_GIMNASIO.map((o) => o.texto)} />
                </Bloque>
              </GrupoDeAjustes>

              <GrupoDeAjustes
                id="disponibilidad-piscina-cargando"
                titulo="Piscina"
                pie="Para que el nado caiga en día de piscina."
              >
                <Bloque pregunta="¿Qué días tienes acceso?">
                  <DiasEnHueso />
                  <p className={piezasDeFormulario.ayuda}>Déjalo vacío si puedes cualquier día.</p>
                </Bloque>
                <Bloque pregunta="¿De cuánto es el vaso?">
                  <OpcionesEnHueso textos={VASOS.map((m) => `${m} m`)} />
                </Bloque>
              </GrupoDeAjustes>

              <GrupoDeAjustes
                id="disponibilidad-material-cargando"
                titulo="Material"
                pie="Lo que tienes para bici y carrera."
              >
                <Bloque>
                  <OpcionesEnHueso textos={MATERIAL_CAMPO.map((o) => o.texto)} />
                </Bloque>
              </GrupoDeAjustes>

              <GrupoDeAjustes
                id="disponibilidad-peso-cargando"
                titulo="Tu peso"
                pie="Para pasar tu FTP a vatios por kilo."
              >
                <div className={k.fila}>
                  <span className={piezasDeFila.texto}>
                    <span className={piezasDeFila.titulo}>Peso</span>
                  </span>
                  <Skeleton className="h-3 w-[54px] flex-none" />
                </div>
              </GrupoDeAjustes>
            </GruposDeAjustes>

            <Skeleton className={cn(e.guardar, "h-[var(--control-alto)] w-full rounded-[var(--radio-boton)]")} />
            <div className={cn(piezasDeFormulario.estado, e.estado)} aria-hidden />
          </div>

          <span className="sr-only" role="status">
            Cargando Disponibilidad…
          </span>
        </Page>
      </Cielo>
    </Pantalla>
  );
}

/** La fila de bloque de verdad: la pregunta (que no se carga) y su control en hueso. */
function Bloque({ pregunta, children }: { pregunta?: string; children: ReactNode }) {
  return (
    <div className={piezasDeFormulario.bloque}>
      {pregunta ? <p className={piezasDeFormulario.etiqueta}>{pregunta}</p> : null}
      {children}
    </div>
  );
}

/** Los siete días, cada uno la caja de su opción. */
function DiasEnHueso() {
  return (
    <div className={cn(piezasDeFormulario.opciones, e.dias)} data-siete="" aria-hidden>
      {DIAS.map((dia) => (
        <span key={dia.n} className={cn(piezasDeFormulario.opcion, e.hueso, "esqueleto")} />
      ))}
    </div>
  );
}

/** Las opciones con su texto invisible dentro: el mismo ancho y los mismos saltos de línea. */
function OpcionesEnHueso({ textos }: { textos: readonly string[] }) {
  return (
    <div className={piezasDeFormulario.opciones} aria-hidden>
      {textos.map((texto) => (
        <span key={texto} className={cn(piezasDeFormulario.opcion, e.hueso, "esqueleto")}>
          <span className="invisible">{texto}</span>
        </span>
      ))}
    </div>
  );
}
