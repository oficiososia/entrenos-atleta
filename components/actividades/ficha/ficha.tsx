import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Check, HandHeart, Info, MapPinOff, MessageCircle, Pencil, TriangleAlert, X } from "lucide-react";

import { CabeceraDeFicha } from "@/components/detalle/cabecera-de-ficha";
import {
  BarraDeAccion,
  ChipDeFicha,
  CifrasDeCabecera,
  CuerpoDeFicha,
  LienzoDeFicha,
  SeccionDeFicha,
  TarjetaDeFicha,
} from "@/components/detalle/piezas";
import type { FeedbackTarget } from "@/components/hoy/feedback-sheet";
import { SportIcon } from "@/components/icons/sport";
import { Icon } from "@/components/ui/icon";
import { IR_AL_DETALLE, nombreCompartido } from "@/components/layout/transiciones";
import { buttonClassName } from "@/components/ui/button-clases";
import {
  filasDeLasRepeticiones,
  fraseDeAplausos,
  indiceInicialDelCursor,
  mediaDeLasRepeticiones,
  resumenDeLaBanda,
  textoDeRepeticion,
  type CifraDeFicha,
  type FilaDelPlan,
  type OrigenDeLaFicha,
  type RepeticionesDeLaFicha,
  type SeriesDeLaFicha,
} from "@/lib/actividades/ficha";
import { inicialesDe } from "@/lib/athlete/nota-del-entrenador";
import { disciplineColor, zoneColor, type DisciplineCode } from "@/lib/design/tokens";

import { TiraDeMultideporte, type DatosDeLaTira } from "../multideporte";
import { CursorDeLaFicha } from "./cursor";
import s from "./ficha.module.css";
import { GraficasDeLaFicha } from "./graficas";
import { MapaConCursor } from "./mapa-con-cursor";
import { MenuDeLaFicha, type OpcionDelMenu } from "./menu";
import { BotonDeSensaciones, HojaDeSensaciones } from "./sensaciones";
import { VueltasDeLaFicha, type FilaDeVuelta } from "./vueltas";
import { ZonasDeLaFicha, type FilaDeZona } from "./zonas";

/** El `id` del título grande: lo observa la barra para plegarse. */
export const ID_DEL_TITULO = "titulo-de-ficha";

export interface ChipDeEstado {
  texto: string;
  estado: "bien" | "aviso" | "mal" | "neutro";
}

/** Todo lo que pinta la ficha, ya leído y formateado por la página. */
export interface DatosDeLaFicha {
  id: string;
  titulo: string;
  disciplina: DisciplineCode | null;
  /** Una sesión de gimnasio: lleva su icono (la mancuerna), no el genérico. */
  esFuerza?: boolean;
  /** «Martes 22 de diciembre, 7:10» */
  fecha: string;
  chip: ChipDeEstado | null;
  /** Avisos cortos junto a la fecha («Interior», «Potencia estimada»). */
  notas: string[];
  /** Hecha por su cuenta: no hay sesión del plan con la que compararla. */
  sinPlan: { titulo: string; texto: string } | null;
  volver: OrigenDeLaFicha;
  /** Si es un deporte de un triatlón: los demás, con sus transiciones. */
  multideporte?: DatosDeLaTira | null;
  cifras: CifraDeFicha[];
  mapa: { traza: string; etiquetas: string[] } | null;
  /** Sin mapa: por qué, dicho llano. */
  /** Por qué no hay mapa. `null` si lo hay o si el deporte no tiene recorrido (el gimnasio). */
  sinRecorrido: string | null;
  series: SeriesDeLaFicha | null;
  conPotencia: boolean;
  plan: { titulo: string; href: string; filas: FilaDelPlan[]; repeticiones: RepeticionesDeLaFicha | null } | null;
  zonas: { potencia: FilaDeZona[] | null; pulso: FilaDeZona[] | null } | null;
  vueltas: { titulo: string; filas: FilaDeVuelta[]; columna: string | null; conPulso: boolean } | null;
  sensaciones: { rpe: number | null; frase: string | null; nota: string | null; deDonde: string | null } | null;
  /** La sesión del plan donde se guarda «cómo te ha ido»; `null` = no se puede apuntar aquí. */
  sesionParaLaHoja: FeedbackTarget | null;
  /** `responderA`: como se le nombra en el botón («Borja», «tu entrenador»). */
  comentario: { nombre: string; responderA: string; iniciales: string; cuando: string | null; texto: string } | null;
  aplausos: { nombres: string[]; n: number } | null;
  menu: { opciones: OpcionDelMenu[]; origen: string | null };
}

/** El chip de estado, con su icono y su palabra: el color nunca va solo. */
export function Chip({ chip }: { chip: ChipDeEstado }) {
  if (chip.estado === "mal") {
    return (
      <span className={s.chipMal}>
        <X aria-hidden />
        {chip.texto}
      </span>
    );
  }
  return (
    <ChipDeFicha tono={chip.estado === "bien" ? "hecho" : chip.estado === "aviso" ? "aviso" : undefined}>
      {chip.estado === "bien" ? <Check aria-hidden /> : chip.estado === "aviso" ? <TriangleAlert aria-hidden /> : null}
      {chip.texto}
    </ChipDeFicha>
  );
}

/**
 * Una sección de la ficha: el título compartido (`SeccionDeFicha`) y, dentro,
 * su tarjeta. `data-seccion` es el gancho de las pruebas y de las capturas.
 */
export function Seccion({
  id,
  titulo,
  alLado,
  tarjeta = true,
  className,
  children,
}: {
  id: string;
  titulo: string;
  alLado?: ReactNode;
  tarjeta?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div data-seccion={id}>
      <SeccionDeFicha titulo={titulo} detalle={alLado} id={`seccion-${id}`}>
        {tarjeta ? <TarjetaDeFicha className={className}>{children}</TarjetaDeFicha> : children}
      </SeccionDeFicha>
    </div>
  );
}

const BOTON_DE_ACCION = buttonClassName({ variant: "oro", size: "grande", className: "pulsable" });

function LoQueTocaba({ plan }: { plan: NonNullable<DatosDeLaFicha["plan"]> }) {
  const r = plan.repeticiones;
  const filas = [...plan.filas, ...filasDeLasRepeticiones(r)];
  // La tira va de un poco por debajo del mínimo a un poco por encima del máximo.
  const valores = r ? r.repeticiones.map((x) => x.valor).concat(r.banda ? [r.banda.min, r.banda.max] : []) : [];
  const suelo = valores.length ? Math.min(...valores) * 0.8 : 0;
  const techo = valores.length ? Math.max(...valores) * 1.04 : 1;
  const alto = (v: number) => Math.max(4, Math.min(100, ((v - suelo) / (techo - suelo)) * 100));
  const muchas = !!r && r.repeticiones.length > 12;
  return (
    <Seccion
      id="plan"
      titulo="Lo que tocaba"
      className={s.plan}
      alLado={
        <Link href={plan.href} transitionTypes={IR_AL_DETALLE} className={s.enlaceDeSeccion} aria-label={`Ver la sesión: ${plan.titulo}`}>
          Ver la sesión
        </Link>
      }
    >
      {filas.length > 0 ? (
        <table className={s.tablaDelPlan}>
          <thead>
            <tr>
              <th scope="col">
                <span className="sr-only">Medida</span>
              </th>
              <th scope="col">Plan</th>
              <th scope="col">Hecho</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.concepto}>
                <th scope="row">{f.concepto}</th>
                <td>{f.plan}</td>
                <td>
                  <span className={s.hecho} data-estado={f.estado}>
                    {f.estado === "bien" ? <Check aria-hidden /> : f.estado === "aviso" ? <TriangleAlert aria-hidden /> : null}
                    {f.hecho}
                    {f.estado === "bien" ? <span className="sr-only">, dentro del plan</span> : null}
                    {f.estado === "aviso" ? <span className="sr-only">, lejos del plan</span> : null}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {r ? (
        <div className={s.repeticiones} data-sin-tabla={filas.length === 0 || undefined}>
          <div
            className={s.tira}
            style={r.zona ? ({ "--barra": zoneColor(r.zona) } as CSSProperties) : undefined}
            data-muchas={muchas || undefined}
            role="img"
            aria-label={`Las ${r.repeticiones.length} series: ${r.repeticiones.map((x) => `${x.n}ª ${textoDeRepeticion(r, x.valor)}`).join(", ")}.`}
          >
            {r.banda ? <span className={s.banda} style={{ bottom: `${alto(r.banda.min)}%`, top: `${100 - alto(r.banda.max)}%` }} /> : null}
            {r.repeticiones.map((x) => (
              <i key={x.n} style={{ height: `${alto(x.valor)}%` }} data-fuera={x.enBanda === false || undefined} />
            ))}
          </div>
          {muchas ? null : (
            <div className={s.numerosDeTira} aria-hidden>
              {r.repeticiones.map((x) => (
                <span key={x.n}>{x.n}</span>
              ))}
            </div>
          )}
          <p className={s.pieDeTira}>
            <span>{r.banda ? `Banda del plan${r.zona ? ` (${r.zona})` : ""}: ${r.banda.min}-${textoDeRepeticion(r, r.banda.max)}` : `${r.repeticiones.length} series, media ${textoDeRepeticion(r, mediaDeLasRepeticiones(r))}`}</span>
            {r.banda ? <span>{resumenDeLaBanda(r)}</span> : null}
          </p>
        </div>
      ) : null}
    </Seccion>
  );
}

function Sensaciones({ d }: { d: DatosDeLaFicha }) {
  const v = d.sensaciones;
  if (!v && !d.sesionParaLaHoja) return null;
  return (
    <Seccion
      id="sensaciones"
      titulo="Cómo te ha ido"
      alLado={v && d.sesionParaLaHoja ? (
          <BotonDeSensaciones className={s.enlaceDeSeccion}>
            Editar<span className="sr-only"> cómo te ha ido</span>
          </BotonDeSensaciones>
        ) : undefined}
    >
      <div className={s.sensaciones}>
        {v?.rpe != null ? (
          <span className={s.rpe} aria-hidden>
            {v.rpe}
          </span>
        ) : null}
        <div>
          {v ? (
            <>
              {v.frase ? <b>{v.frase}</b> : null}
              {v.nota ? <p>{v.nota}</p> : null}
              {v.deDonde ? <p className={s.deDonde}>{v.deDonde}</p> : null}
            </>
          ) : (
            <p>Todavía no lo has contado. Tu entrenador lo lee junto a los datos del reloj.</p>
          )}
        </div>
      </div>
    </Seccion>
  );
}

function Aplausos({ aplausos }: { aplausos: NonNullable<DatosDeLaFicha["aplausos"]> }) {
  const frase = fraseDeAplausos(aplausos.nombres, aplausos.n);
  if (!frase) return null;
  return (
    <Seccion id="aplausos" titulo="Aplausos del grupo">
      <div className={s.aplausos}>
        {aplausos.nombres.length > 0 ? (
          <span className={s.caras} aria-hidden>
            {aplausos.nombres.slice(0, 3).map((n, i) => (
              <span key={`${n}-${i}`}>{inicialesDe(n)}</span>
            ))}
          </span>
        ) : null}
        <p>
          {frase.quienes ? <b>{frase.quienes} </b> : null}
          {frase.resto}
        </p>
        <HandHeart aria-hidden />
      </div>
    </Seccion>
  );
}

/**
 * LA FICHA. `extra` va al final, tras lo de la maqueta (los segmentos por los
 * que pasó la salida y lo demás que la maqueta no dibuja).
 */
export function FichaDeLaActividad({ d, extra }: { d: DatosDeLaFicha; extra?: ReactNode }) {
  const accion: ReactNode = d.comentario ? (
    <Link href="/coach" transitionTypes={IR_AL_DETALLE} className={BOTON_DE_ACCION}>
      <MessageCircle aria-hidden className="size-5" />
      Responder a {d.comentario.responderA}
    </Link>
  ) : d.sesionParaLaHoja && !d.sensaciones ? (
    <BotonDeSensaciones className={BOTON_DE_ACCION}>
      <Pencil aria-hidden className="size-5" />
      Contar cómo te ha ido
    </BotonDeSensaciones>
  ) : null;
  const tinte = d.disciplina ? disciplineColor(d.disciplina) : undefined;

  return (
    <LienzoDeFicha className={s.ficha}>
      <CursorDeLaFicha inicial={indiceInicialDelCursor(d.series, d.conPotencia)}>
        <HojaDeSensaciones sesion={d.sesionParaLaHoja}>
          <CabeceraDeFicha
            volver={{ href: d.volver.href, texto: d.volver.etiqueta }}
            titulo={d.titulo}
            idDelTitulo={ID_DEL_TITULO}
            compartido={nombreCompartido.actividad(d.id)}
            tinte={tinte}
            tinteDelTexto={tinte}
            icono={d.esFuerza ? <Icon name="fuerza" /> : <SportIcon discipline={d.disciplina} />}
            linea={
              <>
                <span>{d.fecha}</span>
                {d.chip ? <Chip chip={d.chip} /> : null}
                {d.notas.map((n) => (
                  <Chip key={n} chip={{ texto: n, estado: "neutro" }} />
                ))}
              </>
            }
            acciones={<MenuDeLaFicha opciones={d.menu.opciones} origen={d.menu.origen} />}
          />
          <CuerpoDeFicha>
            <CifrasDeCabecera cifras={d.cifras} className={d.cifras.length > 3 || d.cifras.some((c) => c.unidad === "/100m") ? s.seisCifras : undefined} />

            {d.multideporte ? <TiraDeMultideporte d={d.multideporte} actual={d.id} /> : null}

            {d.mapa ? (
              <div className={s.mapa}>
                <MapaConCursor traza={d.mapa.traza} disciplina={d.disciplina} lat={d.series?.lat ?? null} lng={d.series?.lng ?? null} etiquetas={d.mapa.etiquetas} />
              </div>
            ) : d.sinRecorrido ? (
              <div className={s.sinRecorrido} role="note" data-sin-recorrido>
                <MapPinOff aria-hidden />
                <b>Sin recorrido</b>
                <p>{d.sinRecorrido}</p>
              </div>
            ) : null}

            {d.plan ? (
              <LoQueTocaba plan={d.plan} />
            ) : d.sinPlan ? (
              <p className={s.nota} role="note" data-sin-plan>
                <Info aria-hidden />
                <span>
                  <b>{d.sinPlan.titulo}</b>
                  {d.sinPlan.texto}
                </span>
              </p>
            ) : null}

            {d.series ? (
              <Seccion id="graficas" titulo="Gráficas" alLado={<span className={s.pista}>Desliza el dedo</span>}>
                <GraficasDeLaFicha series={d.series} disciplina={d.disciplina} conPotencia={d.conPotencia} />
              </Seccion>
            ) : null}

            {d.zonas ? (
              <Seccion id="zonas" titulo="Tiempo en zonas">
                <ZonasDeLaFicha potencia={d.zonas.potencia} pulso={d.zonas.pulso} />
              </Seccion>
            ) : null}

            {d.vueltas ? (
              <Seccion id="vueltas" titulo={d.vueltas.titulo} alLado={
                  <>
                    {d.vueltas.filas.length}
                    <span className="sr-only"> en total</span>
                  </>
                } className={s.tarjetaDeTabla}>
                <VueltasDeLaFicha filas={d.vueltas.filas} columnaDeEsfuerzo={d.vueltas.columna} conPulso={d.vueltas.conPulso} />
              </Seccion>
            ) : null}

            <Sensaciones d={d} />

            {d.comentario ? (
              <Seccion id="entrenador" titulo={d.comentario.nombre}>
                <div className={s.comentario}>
                  {d.comentario.iniciales ? (
                    <span className={s.avatar} aria-hidden>
                      {d.comentario.iniciales}
                    </span>
                  ) : null}
                  <p className={s.globo}>
                    <small>
                      <b>{d.comentario.nombre}</b>
                      {d.comentario.cuando ? `, ${d.comentario.cuando}` : ""}
                    </small>
                    {d.comentario.texto}
                  </p>
                </div>
              </Seccion>
            ) : null}

            {d.aplausos ? <Aplausos aplausos={d.aplausos} /> : null}

            {extra}
          </CuerpoDeFicha>
          {accion ? <BarraDeAccion etiqueta="Acción principal">{accion}</BarraDeAccion> : null}
        </HojaDeSensaciones>
      </CursorDeLaFicha>
    </LienzoDeFicha>
  );
}
