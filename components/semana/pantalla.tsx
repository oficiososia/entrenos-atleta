import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import { hrefSemanaDeLaAgenda } from "@/components/calendario/agenda-url";
import { fechaCorta, rangoDeLaSemana } from "@/components/calendario/fecha";
import { DIA_LARGO } from "@/components/calendario/labels";
import { CabeceraDeFicha } from "@/components/detalle/cabecera-de-ficha";
import {
  CifrasDeCabecera,
  CuerpoDeFicha,
  HuecoDeFicha,
  LienzoDeFicha,
  SeccionDeFicha,
  TarjetaDeFicha,
  type CifraDeCabecera,
} from "@/components/detalle/piezas";
import { EntradaDeTrazos } from "@/components/forma/entrada-de-trazos";
import { SportIcon } from "@/components/icons/sport";
import { CambioDeContenido, IR_AL_DETALLE, PERIODO_ANTERIOR, PERIODO_SIGUIENTE } from "@/components/layout/transiciones";
import { Icon } from "@/components/ui/icon";
import { formatDistance } from "@/lib/actividades/format";
import { duracion, frasesDeLaSemana, type DeporteDeLaSemana, type ResumenSemanal } from "@/lib/athlete/resumen-semanal";
import { hrefDeLaSemana, TU_SEMANA } from "@/lib/athlete/semana-url";
import { lunesDe, sumarDias } from "@/lib/athlete/vista-del-calendario";
import { disciplineColor } from "@/lib/design/tokens";
import { partesDeDuracion } from "@/lib/duracion";
import { cn } from "@/lib/utils";

import { BarrasDeLaSemana } from "./barras";
import { Esperando } from "./esperando";
import s from "./pantalla.module.css";

/**
 * LA PANTALLA DE UNA SEMANA (`/calendario/semana`, 27-dic-2026): lo previsto y
 * lo hecho. Primero, dos o tres frases (`frasesDeLaSemana`: reglas, no una
 * IA); después las cifras, los siete días y cada deporte. Las flechas llevan a
 * las semanas anteriores, cada una con su dirección.
 *
 * Los números son los del Calendario (`resumen-semanal.ts`). Lo que no se sabe
 * no sale: ni ceros por datos que no han llegado ni una carga que no se pudo
 * leer.
 */
export function PantallaDeLaSemana({
  lunes,
  hoy,
  volver,
  desde,
  children,
}: {
  lunes: string;
  hoy: string;
  volver: { href: string; texto: string };
  /** `?desde=` conocido: viaja con las flechas. */
  desde: string | null;
  children: ReactNode;
}) {
  const estaSemana = lunesDe(hoy);
  const cual = lunes === estaSemana ? "Esta semana" : lunes === sumarDias(estaSemana, -7) ? "La semana pasada" : null;
  const anterior = sumarDias(lunes, -7);
  const siguiente = sumarDias(lunes, 7);
  const rango = `${rangoDeLaSemana(lunes, sumarDias(lunes, 6))}${lunes.slice(0, 4) === hoy.slice(0, 4) || cual ? "" : ` ${lunes.slice(0, 4)}`}`;
  return (
    <LienzoDeFicha>
      <CabeceraDeFicha volver={volver} titulo="Tu semana" icono={<Icon name="calendario" />} compartido={TU_SEMANA} />
      <CuerpoDeFicha>
        <nav className={s.semanas} aria-label="Semanas">
          <Flecha
            href={hrefDeLaSemana({ lunes: anterior, hoy, desde })}
            tipos={PERIODO_ANTERIOR}
            texto={`Semana anterior, ${rangoDeLaSemana(anterior, sumarDias(anterior, 6))}`}
          >
            <ChevronLeft aria-hidden />
          </Flecha>
          <p className={s.cual} aria-live="polite">
            {cual ? (
              <>
                {cual} <small>{rango}</small>
              </>
            ) : (
              rango
            )}
          </p>
          <Flecha
            href={lunes < estaSemana ? hrefDeLaSemana({ lunes: siguiente, hoy, desde }) : null}
            tipos={PERIODO_SIGUIENTE}
            texto={`Semana siguiente, ${rangoDeLaSemana(siguiente, sumarDias(siguiente, 6))}`}
          >
            <ChevronRight aria-hidden />
          </Flecha>
        </nav>
        <CambioDeContenido clave={lunes} nombre="semana-que-se-ve">
          <div className={s.contenido}>{children}</div>
        </CambioDeContenido>
      </CuerpoDeFicha>
    </LienzoDeFicha>
  );
}

function Flecha({ href, tipos, texto, children }: { href: string | null; tipos: string[]; texto: string; children: ReactNode }) {
  if (!href) {
    return (
      <span className={s.flecha} data-apagada aria-hidden>
        {children}
      </span>
    );
  }
  return (
    // Sin precarga: serían dos semanas de lecturas que casi nadie pide. La
    // semana que se ve se queda hasta que llega la otra.
    <Link href={href} replace scroll={false} prefetch={false} transitionTypes={tipos} className={s.flecha} aria-label={texto}>
      <Esperando>{children}</Esperando>
    </Link>
  );
}

export function ContenidoDeLaSemana({
  resumen: r,
  hoy,
  sinLeer = false,
}: {
  resumen: ResumenSemanal;
  hoy: string;
  /** Las actividades no se pudieron leer: se enseña el plan y se dice. */
  sinLeer?: boolean;
}) {
  const faltan = sinLeer || r.datos.tipo !== "al-dia";
  const frases = sinLeer ? ["No hemos podido leer tus actividades. Esto es solo lo previsto; vuelve a abrir la semana en un rato."] : frasesDeLaSemana(r, hoy);
  const hayHecho = r.dias.some((d) => (d.hecho ?? 0) > 0);
  const cifras = cifrasDeLaSemana(r, faltan);
  const hayDias = hayHecho || r.dias.some((d) => d.plan > 0);
  return (
    <>
      <div className={s.frases}>
        {frases.map((f) => (
          <p key={f}>{f}</p>
        ))}
      </div>
      {cifras.length > 0 ? <CifrasDeCabecera cifras={cifras} /> : null}

      {hayDias ? (
        <SeccionDeFicha titulo="Día a día" id="semana-dias">
          <TarjetaDeFicha className={s.grafica}>
            {r.conPlan ? (
              <p className={s.leyenda} aria-hidden>
                {hayHecho ? (
                  <span>
                    <i data-hecho />
                    Hecho
                  </span>
                ) : null}
                <span>
                  <i />
                  Previsto
                </span>
              </p>
            ) : null}
            <BarrasDeLaSemana dias={r.dias} grande />
            <TablaDeLosDias r={r} />
          </TarjetaDeFicha>
        </SeccionDeFicha>
      ) : null}

      {r.deportes.length > 0 ? (
        <SeccionDeFicha
          titulo="Por deporte"
          detalle={r.carga?.plan && r.carga.hecho > 0 ? `${Math.round(r.carga.plan)}\u00a0TSS previstos` : undefined}
          id="semana-deportes"
        >
          <TarjetaDeFicha>
            <ul className={s.deportes}>
              {r.deportes.map((d) => (
                <Deporte key={d.clave} d={d} faltan={faltan} />
              ))}
            </ul>
          </TarjetaDeFicha>
        </SeccionDeFicha>
      ) : null}

      <TarjetaDeFicha className={s.salidas}>
        <Link href={hrefSemanaDeLaAgenda(r.enCurso ? hoy : r.lunes)} transitionTypes={IR_AL_DETALLE} className={s.salida}>
          Ver la semana en el calendario
          <ChevronRight aria-hidden />
        </Link>
        {faltan || r.actividades === 0 ? (
          <Link href="/actividades?subir=1" transitionTypes={IR_AL_DETALLE} className={s.salida}>
            Subir una actividad
            <ChevronRight aria-hidden />
          </Link>
        ) : null}
      </TarjetaDeFicha>
    </>
  );
}

/**
 * Tiempo, sesiones y carga. Con datos que pueden faltar y nada hecho, el
 * tiempo es el previsto y se llama así: un «0 min» diría lo que no se sabe.
 * Sin plan y sin nada, ninguna: ya lo dicen las frases.
 */
export function cifrasDeLaSemana(r: ResumenSemanal, faltan: boolean): CifraDeCabecera[] {
  const nada = r.tiempo.hecho === 0 && r.sesiones.hechas === 0;
  const cifras: CifraDeCabecera[] = [];
  if (nada && !r.conPlan) return cifras;
  const tiempo = (etiqueta: string, segundos: number) => cifras.push({ etiqueta, ...partesDeDuracion(segundos, true) });
  if (nada && faltan) {
    if (r.tiempo.plan > 0) tiempo("Previsto", r.tiempo.plan);
    if (r.conPlan) cifras.push({ etiqueta: "Sesiones", valor: String(r.sesiones.previstas) });
    if (r.carga?.plan) cifras.push({ etiqueta: "Carga prevista", valor: String(Math.round(r.carga.plan)), unidad: "TSS" });
    return cifras;
  }
  tiempo("Tiempo", r.tiempo.hecho);
  cifras.push(
    r.conPlan
      ? { etiqueta: "Sesiones", valor: String(r.sesiones.hechas), unidad: `de ${r.sesiones.previstas}` }
      : { etiqueta: "Actividades", valor: String(r.actividades) },
  );
  if (r.carga) {
    // La prevista va en «Por deporte»: aquí «416 de 470» no cabe en un tercio de 360.
    cifras.push({ etiqueta: "Carga", valor: String(Math.round(r.carga.hecho)), unidad: "TSS" });
  }
  return cifras;
}

function Deporte({ d, faltan }: { d: DeporteDeLaSemana; faltan: boolean }) {
  const color = d.clave === "otros" ? "var(--color-fg-subtle)" : disciplineColor(d.clave);
  const { plan, hecho } = d.tiempo;
  // Nada registrado y pueden faltar datos: lo previsto, no un cero.
  const soloPrevisto = faltan && hecho === 0 && plan > 0;
  return (
    <li className={s.deporte} style={{ "--c": color } as CSSProperties}>
      <span className={s.icono} aria-hidden>
        {d.clave === "otros" ? (
          d.nombre.startsWith("Fuerza") ? (
            <Icon name="fuerza" size={17} />
          ) : (
            <SportIcon discipline={null} size={17} />
          )
        ) : (
          <SportIcon discipline={d.clave} size={17} />
        )}
      </span>
      <div className={s.fila}>
        <span>{d.nombre}</span>
        <span className={s.tiempo}>
          {soloPrevisto ? (
            <>{`${duracion(plan)} ${duracion(plan).endsWith("h") ? "previstas" : "previstos"}`}</>
          ) : (
            <>
              <b>{duracion(hecho)}</b>
              {plan > 0 ? ` de ${duracion(plan)}` : null}
            </>
          )}
        </span>
      </div>
      {plan > 0 && !soloPrevisto ? (
        <EntradaDeTrazos como="div" className={s.raya} aria-hidden>
          {hecho > 0 ? <i data-trazo="barra" style={{ width: `${Math.min(100, (hecho / plan) * 100)}%` }} /> : null}
        </EntradaDeTrazos>
      ) : null}
      <Mas d={d} />
    </li>
  );
}

/** «82 km de 110 km · 145 TSS de 180». Lo que no consta no se escribe. */
function Mas({ d }: { d: DeporteDeLaSemana }) {
  const metros = (m: number) => formatDistance(m, d.clave === "otros" ? null : d.clave).replace(" ", "\u00a0");
  const partes: string[] = [];
  if (d.distancia && d.distancia.hecho > 0) {
    partes.push(`${metros(d.distancia.hecho)}${d.distancia.plan ? ` de ${metros(d.distancia.plan)}` : ""}`);
  } else if (d.distancia?.plan) partes.push(`${metros(d.distancia.plan)} previstos`);
  if (d.carga && d.carga.hecho > 0) {
    partes.push(`${Math.round(d.carga.hecho)}${d.carga.plan ? ` de ${Math.round(d.carga.plan)}` : ""}\u00a0TSS`);
  } else if (d.carga?.plan) partes.push(`${Math.round(d.carga.plan)}\u00a0TSS previstos`);
  return partes.length > 0 ? <p className={s.mas}>{partes.join(" · ")}</p> : null;
}

function TablaDeLosDias({ r }: { r: ResumenSemanal }) {
  return (
    <table className="sr-only">
      <caption>Tiempo de cada día</caption>
      <thead>
        <tr>
          <th scope="col">Día</th>
          {r.conPlan ? <th scope="col">Previsto</th> : null}
          <th scope="col">Hecho</th>
        </tr>
      </thead>
      <tbody>
        {r.dias.map((d, i) => (
          <tr key={d.iso}>
            <th scope="row">
              {DIA_LARGO[i]} {fechaCorta(d.iso)}
            </th>
            {r.conPlan ? <td>{d.plan > 0 ? duracion(d.plan) : "Nada previsto"}</td> : null}
            <td>{d.hecho === null ? "Aún no ha llegado" : d.hecho > 0 ? duracion(d.hecho) : "Nada registrado"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** La semana no se ha podido leer: se dice, y no se parece a una semana vacía. */
export function SemanaSinLeer() {
  return (
    <TarjetaDeFicha className={s.fallo} role="status">
      No hemos podido cargar esta semana. Vuelve a abrirla en un rato.
    </TarjetaDeFicha>
  );
}

/** La misma pantalla, sin datos: la vuelta y el título ya son los de verdad. */
export function EsqueletoDeLaSemana() {
  return (
    <LienzoDeFicha>
      <div role="status" aria-busy="true">
        <span className="sr-only">Cargando la semana…</span>
        <CabeceraDeFicha
          volver={{ href: "/calendario", texto: "Atrás" }}
          titulo="Tu semana"
          icono={<Icon name="calendario" />}
          compartido={TU_SEMANA}
        />
        <CuerpoDeFicha>
          <div className={s.semanas} style={{ justifyContent: "center" }}>
            <HuecoDeFicha style={{ width: 180, height: 18, borderRadius: 6 }} />
          </div>
          <div className={s.contenido}>
            <div className={s.frases} aria-hidden>
              {["96%", "58%", "72%"].map((w) => (
                <span key={w} style={{ display: "flex", alignItems: "center", height: 24 }}>
                  <HuecoDeFicha style={{ width: w, height: 16, borderRadius: 6 }} />
                </span>
              ))}
            </div>
            <HuecoDeFicha className={s.huesoDeTarjeta} style={{ height: 82, marginTop: 16 }} />
            <SeccionDeFicha titulo="Día a día">
              <HuecoDeFicha className={s.huesoDeTarjeta} style={{ height: 209 }} />
            </SeccionDeFicha>
            <SeccionDeFicha titulo="Por deporte">
              <HuecoDeFicha className={cn(s.huesoDeTarjeta)} style={{ height: 258 }} />
            </SeccionDeFicha>
          </div>
        </CuerpoDeFicha>
      </div>
    </LienzoDeFicha>
  );
}
