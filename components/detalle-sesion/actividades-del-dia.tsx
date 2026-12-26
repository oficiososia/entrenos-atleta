import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, Link as IconoDeEnlace } from "lucide-react";

import { PairModal } from "@/components/actividades/pair-modal";
import { CabeceraDeFicha } from "@/components/detalle/cabecera-de-ficha";
import { ChipDeFicha, CifrasDeCabecera, CuerpoDeFicha, LienzoDeFicha, TarjetaDeFicha } from "@/components/detalle/piezas";
import { SportIcon } from "@/components/icons/sport";
import { Compartido, IR_AL_DETALLE, nombreCompartido } from "@/components/layout/transiciones";
import { Icon } from "@/components/ui/icon";
import { disciplineColor } from "@/lib/design/tokens";
import {
  filaDeActividad,
  lineaDeSinPlan,
  titularDelDia,
  totalesDelDia,
  type ActividadDelDia,
  type FilaDeActividad,
  type IconoDeActividad,
} from "@/lib/detalle-sesion/actividades-del-dia";
import { fechaLarga } from "@/lib/detalle-sesion/ficha";

import s from "./ficha.module.css";

/**
 * LO QUE EL ATLETA HIZO POR SU CUENTA, en la ficha del día (25-dic-2026).
 *
 * El caso real: días sin plan y con una, dos o tres actividades. Antes se
 * abrían con una luna, «Sin plan» de titular, una tarjeta diciendo que no
 * había entreno y, al fondo, las actividades en la tarjeta vieja (ocho cifras,
 * calorías incluidas). Se leía como un descanso con restos, cuando el atleta
 * había entrenado dos veces.
 *
 * Ahora las actividades son el asunto: van primero, el titular dice lo que se
 * hizo y la luna queda para el descanso de verdad. Cada actividad es una fila
 * con el lenguaje de la ficha (el icono de su disciplina en su color, su
 * nombre, la hora del reloj y tres cifras como mucho) que abre su detalle.
 * «No había entreno planificado» es una línea, no una tarjeta.
 *
 * La lógica (qué cifras, qué titular, qué suma) es pura y está probada en
 * `lib/detalle-sesion/actividades-del-dia.ts`.
 */

function icono(i: IconoDeActividad, clave?: string) {
  return i.fuerza ? <Icon key={clave} name="fuerza" /> : <SportIcon key={clave} discipline={i.disciplina} />;
}

/** El tinte de una fila o del titular: el de su disciplina; la fuerza y lo demás, el neutro. */
function tinteDe(i: IconoDeActividad): CSSProperties | undefined {
  if (i.fuerza || !i.disciplina) return undefined;
  const color = disciplineColor(i.disciplina);
  return { "--tinte": color, "--tinte-texto": color } as CSSProperties;
}

/**
 * Las filas, dentro de una tarjeta. `emparejar` solo cuando ese día hay una
 * sesión planificada sin actividad: entonces cada fila lleva debajo su
 * «Emparejar con un entreno» (el mismo diálogo de siempre, con un blanco de
 * 44). Sin sesión con la que casar, el botón no dice nada y no sale; emparejar
 * con un entreno de otro día sigue en el detalle de la actividad.
 */
export function ActividadesDelDia({
  filas,
  emparejar = false,
  etiqueta,
  className,
}: {
  filas: readonly FilaDeActividad[];
  emparejar?: boolean;
  /** El nombre de la lista para el lector de pantalla, si no la titula una sección. */
  etiqueta?: string;
  className?: string;
}) {
  if (filas.length === 0) return null;
  return (
    <TarjetaDeFicha className={className}>
      <ul className={s.actividades} aria-label={etiqueta}>
        {filas.map((f) => (
          <li key={f.id} className={s.actividad}>
            <Compartido nombre={nombreCompartido.actividad(f.id)}>
              <Link href={f.href} transitionTypes={IR_AL_DETALLE} className={s.actividadFila} aria-label={f.leido}>
                <span className={s.tramoIcono} style={tinteDe(f)} aria-hidden>
                  {icono(f)}
                </span>
                <span className={s.actividadTexto}>
                  <span className={s.actividadCabeza}>
                    <b>{f.nombre}</b>
                    {f.hora ? <time>{f.hora}</time> : null}
                  </span>
                  {f.cifras.length > 0 ? (
                    <span className={s.actividadCifras}>
                      {f.cifras.map((c) => (
                        <span key={c.etiqueta}>
                          <b>{c.valor}</b>
                          {c.unidad.startsWith("/") ? c.unidad : ` ${c.unidad}`}
                        </span>
                      ))}
                    </span>
                  ) : null}
                </span>
                <ChevronRight aria-hidden />
              </Link>
            </Compartido>
            {emparejar && f.emparejable ? (
              <PairModal
                activityId={f.id}
                activityDateIso={f.inicio}
                currentAssignmentId={f.emparejadaCon}
                isManual={f.manual}
                claseDelDisparador={s.actividadAccion}
              >
                <IconoDeEnlace aria-hidden />
                Emparejar con un entreno
              </PairModal>
            ) : null}
          </li>
        ))}
      </ul>
    </TarjetaDeFicha>
  );
}

/** Un día sin plan en el que el atleta entrenó: lo que hizo, primero. */
export function FichaDeLoHecho({
  fecha,
  hoy,
  volver,
  actividades,
  pie,
}: {
  fecha: string;
  hoy: string;
  volver: { href: string; texto: string };
  /** Las actividades del día, en el orden en que se hicieron. */
  actividades: readonly ActividadDelDia[];
  pie?: ReactNode;
}) {
  const filas = actividades.map(filaDeActividad);
  const { titulo, iconos } = titularDelDia(filas);
  const primero = iconos[0];
  const tinte = primero && !primero.fuerza && primero.disciplina ? disciplineColor(primero.disciplina) : undefined;
  const totales = totalesDelDia(actividades);

  return (
    <LienzoDeFicha>
      <CabeceraDeFicha
        volver={volver}
        titulo={titulo}
        icono={iconos.map((i, n) => icono(i, String(n)))}
        iconoDoble={iconos.length > 1}
        tinte={tinte}
        tinteDelTexto={tinte}
        linea={
          <>
            <span>{fechaLarga(fecha)}</span>
            {fecha === hoy ? <ChipDeFicha tono="acento">Hoy</ChipDeFicha> : null}
          </>
        }
      />
      <CuerpoDeFicha>
        <CifrasDeCabecera cifras={totales} />
        <ActividadesDelDia filas={filas} etiqueta="Actividades del día" className={totales.length > 0 ? s.bloque : s.trasLaCabecera} />
        <p className={s.sinPlan}>{lineaDeSinPlan(fecha, hoy)}</p>
        {pie}
      </CuerpoDeFicha>
    </LienzoDeFicha>
  );
}
