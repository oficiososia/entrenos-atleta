import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { CSSProperties } from "react";

import { SportIcon } from "@/components/icons/sport";
import { Compartido, IR_AL_DETALLE, nombreCompartido } from "@/components/layout/transiciones";
import { Icon } from "@/components/ui/icon";
import type { ActividadLite } from "@/lib/athlete/queries";
import {
  cifraEscrita,
  filaDeActividad,
  lineaDeSinPlan,
  totalesDelDia,
  type FilaDeActividad,
  type IconoDeActividad,
} from "@/lib/detalle-sesion/actividades-del-dia";
import { hrefDeLaActividad } from "@/lib/detalle-sesion/enlace";
import { disciplineColor } from "@/lib/design/tokens";
import { cn } from "@/lib/utils";

import { conMayuscula } from "./sesion-de-hoy";
import s from "./pantalla.module.css";

/**
 * LO QUE HAS HECHO HOY (27-dic-2026). «Hoy» decía «Descanso» a quien había
 * salido por su cuenta: las actividades se leían para casarlas con una sesión
 * y la que no casaba con ninguna no salía. Ahora salen todas:
 *   · sin sesión ese día, ocupan el sitio de la sesión (`HechoSinSesion`):
 *     una, con la misma tarjeta; varias, en lista;
 *   · con sesión, van en filas DEBAJO de ella (`HechoAdemas`): lo pendiente
 *     sigue siendo lo primero.
 * Cada una abre su detalle, y su tarjeta viaja hasta él (`actividad-<id>`, el
 * mismo nombre que pone allí la cabecera y su esqueleto).
 *
 * De servidor: el navegador no recibe las actividades, solo lo pintado.
 */

const fila = (a: ActividadLite): FilaDeActividad => ({ ...filaDeActividad(a), href: hrefDeLaActividad(a.id, { desde: "hoy" }) });

const colorDe = (i: IconoDeActividad): CSSProperties | undefined =>
  i.disciplina && !i.fuerza ? ({ "--c": disciplineColor(i.disciplina) } as CSSProperties) : undefined;

function Deporte({ de }: { de: IconoDeActividad }) {
  return de.fuerza ? <Icon name="fuerza" size={17} /> : <SportIcon discipline={de.disciplina} size={17} />;
}

/** Hay sesión ese día: lo demás que se ha hecho, en filas. */
export function HechoAdemas({ actividades, rotulo }: { actividades: readonly ActividadLite[]; rotulo: string }) {
  if (actividades.length === 0) return null;
  return (
    <div className={s.otras}>
      <h3 className={s.rotuloDeLista} id="hoy-hecho">
        {rotulo}
      </h3>
      <Filas actividades={actividades} />
    </div>
  );
}

/** No hay sesión y sí actividades: son el asunto del día. */
export function HechoSinSesion({
  actividades,
  fecha,
  hoy,
}: {
  actividades: readonly ActividadLite[];
  fecha: string;
  hoy: string;
}) {
  const totales = totalesDelDia(actividades);
  return (
    <div data-tour="hoy-entreno">
      {actividades.length === 1 ? (
        <Tarjeta a={actividades[0]!} />
      ) : (
        <>
          <h3 className={s.rotuloDeLista} id="hoy-hecho">
            {fecha === hoy ? "Hecho hoy" : "Hecho ese día"}
            {totales.length > 0 ? <span>{totales.map(cifraEscrita).join(" · ")}</span> : null}
          </h3>
          <Filas actividades={actividades} />
        </>
      )}
      <p className={s.sinPlan}>{lineaDeSinPlan(fecha, hoy)}</p>
    </div>
  );
}

function Filas({ actividades }: { actividades: readonly ActividadLite[] }) {
  return (
    <ul className={s.filas} aria-labelledby="hoy-hecho">
      {actividades.map(fila).map((f) => (
        <li key={f.id}>
          <Compartido nombre={nombreCompartido.actividad(f.id)}>
            <Link href={f.href} transitionTypes={IR_AL_DETALLE} className={s.fila} aria-label={f.leido}>
              <span className={s.icono} style={colorDe(f)} aria-hidden>
                <Deporte de={f} />
              </span>
              <span className={s.filaTexto}>
                <b className={s.unaLinea}>{f.nombre}</b>
                <small className={s.unaLinea}>{[f.hora, ...f.cifras.map(cifraEscrita)].filter(Boolean).join(" · ")}</small>
              </span>
              <ChevronRight className={s.chevron} aria-hidden />
            </Link>
          </Compartido>
        </li>
      ))}
    </ul>
  );
}

/** Una sola: la forma de la tarjeta de la sesión, con lo hecho. */
function Tarjeta({ a }: { a: ActividadLite }) {
  const f = fila(a);
  return (
    <Compartido nombre={nombreCompartido.actividad(f.id)}>
      <Link href={f.href} transitionTypes={IR_AL_DETALLE} className={cn(s.tarjeta, s.sesion, s.pulsable)} aria-label={`${f.leido}. Hecho`}>
        <div className={s.cabezaSesion}>
          <span className={s.deporte} style={{ "--c": "var(--color-fg-subtle)", ...colorDe(f) } as CSSProperties} aria-hidden>
            <Deporte de={f} />
          </span>
          <span className={s.rotulo}>
            {f.deporte}
            {f.hora ? <span className={s.horario}> · {f.hora}</span> : null}
          </span>
          <span className={s.chipSitio}>
            <span className={cn(s.chip, s.chipHecho)}>
              <Icon name="hecho" size={13} />
              Hecho
            </span>
          </span>
        </div>
        {/* Sin nombre propio, el deporte ya está arriba. */}
        <h3 className={s.tituloSesion}>{f.nombre}</h3>
        {f.cifras.length > 0 ? (
          <dl className={cn(s.cifras, s.cifrasSolas)}>
            {f.cifras.map((c) => (
              <div key={c.etiqueta}>
                <dt>
                  <small>{conMayuscula(c.etiqueta)}</small>
                </dt>
                <dd>
                  <b>
                    {c.valor}
                    {c.unidad ? <em>{c.unidad}</em> : null}
                  </b>
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
      </Link>
    </Compartido>
  );
}
