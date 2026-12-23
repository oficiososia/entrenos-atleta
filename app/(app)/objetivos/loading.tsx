import { Page } from "@/components/layout/layouts";
import { Cielo } from "@/components/layout/cielo";
import { Pantalla } from "@/components/layout/transiciones";
import ajustes from "@/components/cuenta/ajustes.module.css";
import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import {
  CLASE_LISTA,
  CLASE_ROTULO,
  GruposDeAjustes,
  piezasDeFila as p,
  piezasDeFormulario as f,
} from "@/components/cuenta/lista-de-ajustes";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import o from "./objetivos.module.css";

/**
 * Silueta de `/objetivos`: la pantalla de verdad sin sus datos, con la MISMA
 * forma (base de iPhone, 23-dic-2026). La cabecera, que no se carga, va de
 * verdad; debajo, el grupo de la carrera objetivo (nombre, dos líneas y la
 * cuenta atrás), el de «Próximas» con una fila y los dos botones del pie. Las
 * filas usan las cajas del kit, así que al llegar la pantalla el gris se cambia
 * por el texto y nada se mueve de sitio.
 */
export default function Loading() {
  return (
    <Pantalla>
      <Cielo alto="corto">
        <Page>
          <CabeceraDeAjustes
            volver
            titulo="Objetivos"
            descripcion="Las carreras hacia las que se ordena tu plan."
          />
          <GruposDeAjustes>
            <section className={ajustes.grupo} aria-hidden>
              <h2 className={CLASE_ROTULO}>Tu carrera objetivo</h2>
              <ul className={cn(CLASE_LISTA, o.listaAbierta)}>
                <FilaDeCarreraEsqueleto destacada />
              </ul>
            </section>
            <section className={ajustes.grupo} aria-hidden>
              <h2 className={CLASE_ROTULO}>Próximas</h2>
              <ul className={cn(CLASE_LISTA, o.listaAbierta)}>
                <FilaDeCarreraEsqueleto ancho="64%" />
              </ul>
            </section>
            <div className={f.acciones} aria-hidden>
              <Skeleton className="h-[var(--control-alto)] w-full rounded-[var(--radio-boton)]" />
              <Skeleton className="h-[var(--control-alto)] w-full rounded-[var(--radio-boton)]" />
              <p className={f.estado} />
            </div>
          </GruposDeAjustes>
          <span className="sr-only" role="status">
            Cargando tus objetivos…
          </span>
        </Page>
      </Cielo>
    </Pantalla>
  );
}

/**
 * La silueta de una carrera, en la caja de `<EventRow>`: el cuadrado de la
 * prioridad (la destacada no lo lleva), el nombre, la fecha y una línea más
 * (lo que es, o el aviso de que falta la distancia), y a la derecha la cuenta
 * atrás (solo la destacada) y el «⋯».
 */
function FilaDeCarreraEsqueleto({ destacada = false, ancho = "72%" }: { destacada?: boolean; ancho?: string }) {
  return (
    <li className={cn(ajustes.fila, o.carrera)} data-con-prioridad={destacada ? undefined : ""}>
      {destacada ? null : <Skeleton className="size-[29px] flex-none rounded-[7px]" />}
      <div className={p.texto}>
        <span className={cn(p.titulo, "flex h-[22px] basis-full items-center")}>
          <Skeleton className="h-[13px]" style={{ width: ancho }} />
        </span>
        <span className={cn(p.detalle, "flex h-[18px] items-center")}>
          <Skeleton className="h-[11px] w-2/5" />
        </span>
        <span className={cn(p.detalle, "flex h-[18px] items-center")}>
          <Skeleton className="h-[11px] w-1/2" />
        </span>
      </div>
      {destacada ? <Skeleton className="h-3 w-[66px] flex-none" /> : null}
      <span className={cn(o.menu, "grid size-[var(--control-chip)] place-items-center")}>
        <Skeleton className="h-1.5 w-5" />
      </span>
    </li>
  );
}
