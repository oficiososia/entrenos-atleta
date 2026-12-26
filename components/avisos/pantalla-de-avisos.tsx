"use client";

/**
 * pantalla-de-avisos.tsx — «AVISOS», con datos: «Para hacer» (lo que te falta)
 * y los avisos por días, cada uno con su icono, su frase, su hora y a dónde
 * lleva.
 *
 *  · Sin leer: un punto y la frase en negrita. Tocarlo lo lee y abre su sitio
 *    exacto. «Leer todo» los lee todos. Entrar en la pantalla no lee nada.
 *  · Lo leído lo recuerda ESTE dispositivo (`lib/avisos/leidos.ts`); la
 *    campana de «Hoy» lee lo mismo, así que su punto y esta lista coinciden.
 *  · Todo está dibujado por defecto: ni filas, ni puntos, ni el vacío nacen
 *    ocultos tras una animación. Lo vigila `tests/e2e/graficas-en-reposo.spec.ts`
 *    por `data-contenido`.
 *  · El comentario de tu entrenador, además, se marca leído donde vive
 *    (`marcar-leido.ts`): el globo del chat deja de contarlo. Y al revés:
 *    leído en el chat, aquí llega leído (`leidoEnOrigen`).
 *  · «Ahora no» calla un pendiente 3 días (`pendientes.tsx`).
 *
 * Los grupos, las frases y las horas llegan hechos del servidor
 * (`lib/avisos/componer.ts`); aquí solo se decide qué está leído.
 */

import { useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { Award, ChevronRight, Flag } from "lucide-react";

import { IR_AL_DETALLE } from "@/components/layout/transiciones";
import { Icon, iconoNexo, type ComponenteIcono } from "@/components/ui/icon";
import type { AvisoId } from "@/components/hoy/avisos";
import type { AvisoPintado, GrupoDeAvisos } from "@/lib/avisos/componer";
import { conOrigen } from "@/lib/avisos/destinos";
import { conLeido, conTodoLeido, estaLeido, podar } from "@/lib/avisos/leidos";
import type { DisciplinaDeAviso, TipoDeAviso } from "@/lib/avisos/modelo";

import { useLeidos } from "./leidos-del-dispositivo";
import { marcarComentariosLeidos } from "./marcar-leido";
import { MarcoDeAvisos } from "./marco";
import { contenidoDe, guardarCerrado, usePendientesVisibles } from "./pendientes";
import s from "./avisos.module.css";

/* ── El icono y el color de cada aviso ──────────────────────────────────── */

const ICONO_DE_TIPO: Record<TipoDeAviso, ComponenteIcono> = {
  comentario: iconoNexo("coach"),
  plan: iconoNexo("calendario"),
  insignia: Award,
  carrera: Flag,
};

const COLOR_DE_TIPO: Record<TipoDeAviso, string> = {
  comentario: "var(--av-azul)",
  plan: "var(--av-laton)",
  insignia: "var(--av-laton)",
  carrera: "var(--av-verde)",
};

const ICONO_DE_DISCIPLINA: Record<DisciplinaDeAviso, ComponenteIcono> = {
  natacion: iconoNexo("natacion"),
  ciclismo: iconoNexo("ciclismo"),
  carrera: iconoNexo("carrera"),
  fuerza: iconoNexo("fuerza"),
};

const COLOR_DE_DISCIPLINA: Record<DisciplinaDeAviso, string> = {
  natacion: "var(--av-natacion)",
  ciclismo: "var(--av-ciclismo)",
  carrera: "var(--av-carrera)",
  fuerza: "var(--av-noche)",
};

function color(c: string): CSSProperties {
  return { "--c": c } as CSSProperties;
}

/* ── Una fila ───────────────────────────────────────────────────────────── */

function Fila({ aviso, leido, alTocar }: { aviso: AvisoPintado; leido: boolean; alTocar: () => void }) {
  // Un comentario en una sesión lleva el icono y el color de su disciplina.
  const d = aviso.tipo === "comentario" ? (aviso.disciplina ?? null) : null;
  const Icono = d ? ICONO_DE_DISCIPLINA[d] : ICONO_DE_TIPO[aviso.tipo];
  // Quien lo escucha oye el estado, la frase, su detalle, cuándo fue y qué abre.
  const dicho = [leido ? null : "Sin leer", aviso.titulo, aviso.detalle, aviso.horaDicha, aviso.accion]
    .filter(Boolean)
    .map((t) => String(t).replace(/[.…]+$/, ""))
    .join(". ");
  return (
    <li>
      <Link
        href={aviso.href}
        transitionTypes={IR_AL_DETALLE}
        className={`pulsable pulsable-fila ${s.fila}`}
        data-sin-leer={leido ? undefined : ""}
        data-contenido="fila"
        aria-label={`${dicho}.`}
        onClick={alTocar}
      >
        {leido ? null : <span className={s.punto} data-contenido="punto" aria-hidden />}
        <span className={s.icono} style={color(d ? COLOR_DE_DISCIPLINA[d] : COLOR_DE_TIPO[aviso.tipo])} aria-hidden>
          <Icono />
        </span>
        <span className={s.texto}>
          <span className={s.cabeza}>
            <span className={s.titulo}>{aviso.titulo}</span>
            <time className={s.hora} dateTime={aviso.cuando}>
              {aviso.hora}
            </time>
          </span>
          {aviso.detalle ? <span className={s.detalle}>{aviso.detalle}</span> : null}
          <span className={s.accion}>
            {aviso.accion}
            <ChevronRight aria-hidden />
          </span>
        </span>
      </Link>
    </li>
  );
}

/* ── La pantalla ────────────────────────────────────────────────────────── */

export function PantallaDeAvisos({
  atleta,
  leidosDelServidor,
  calladosDelServidor,
  grupos,
  pendientes,
  conectable,
  incompleto,
}: {
  /** De quién es lo leído (`atletaCorto`). */
  atleta: string;
  /** La cookie de lo leído tal como llegó al servidor. */
  leidosDelServidor: string;
  /** Los pendientes callados según la cookie que llegó al servidor (`calladosDelServidor`). */
  calladosDelServidor: string;
  grupos: readonly GrupoDeAvisos[];
  pendientes: readonly AvisoId[];
  conectable: boolean;
  /** Alguna fuente no contestó: puede faltar algún aviso. */
  incompleto: boolean;
}) {
  const { leidos, guardar } = useLeidos(atleta, leidosDelServidor);
  const visibles = usePendientesVisibles(pendientes, calladosDelServidor);
  // Lo que se dice a quien no ve la pantalla cuando algo cambia.
  const [dicho, setDicho] = useState("");
  const paraHacer = useRef<HTMLHeadingElement>(null);

  const todos = grupos.flatMap((g) => g.avisos);
  const sinLeer = todos.filter((a) => !estaLeido(a, leidos)).length;

  /** Las sesiones de los comentarios de `avisos` que el chat aún cuenta sin leer. */
  const hilosSinLeer = (avisos: readonly AvisoPintado[]) =>
    avisos.flatMap((a) => (a.sesionId && !a.leidoEnOrigen ? [a.sesionId] : []));

  const leerTodo = () => {
    if (sinLeer === 0) return;
    guardar(conTodoLeido(leidos, todos, Date.now()));
    marcarComentariosLeidos(hilosSinLeer(todos));
    setDicho("Todos tus avisos están leídos.");
  };

  const ahoraNo = (id: AvisoId) => {
    guardarCerrado(id);
    setDicho("Te lo recordaremos en 3 días.");
    // La fila se va: el foco no se queda en el aire.
    paraHacer.current?.focus();
  };

  const subtitulo =
    sinLeer > 0
      ? `${sinLeer} sin leer`
      : todos.length > 0
        ? "Todo leído"
        : visibles.length > 0
          ? "Nada nuevo"
          : "Estás al día";

  return (
    <MarcoDeAvisos
      subtitulo={subtitulo}
      derecha={
        todos.length > 0 ? (
          <button
            type="button"
            className={`pulsable ${s.leerTodo}`}
            aria-disabled={sinLeer === 0}
            onClick={leerTodo}
          >
            Leer todo
          </button>
        ) : null
      }
    >
      <p className="sr-only" role="status">
        {dicho}
      </p>

      {visibles.length > 0 ? (
        <section aria-labelledby="avisos-para-hacer">
          <h2 ref={paraHacer} id="avisos-para-hacer" className={s.rotulo} tabIndex={-1}>
            Para hacer
          </h2>
          <ul className={s.lista}>
            {visibles.map((id) => {
              const c = contenidoDe(id, conectable);
              return (
                <li key={id} className={s.tarea} data-contenido="fila">
                  <span className={s.icono} style={color("var(--av-laton)")} aria-hidden>
                    <c.icono />
                  </span>
                  <div className={s.texto}>
                    <h3 className={s.tareaTitulo}>{c.titulo}</h3>
                    <p className={s.tareaTexto}>{c.resumen}</p>
                    <div className={s.tareaAcciones}>
                      <Link
                        href={conOrigen(c.accion.href)}
                        transitionTypes={IR_AL_DETALLE}
                        className={`pulsable ${s.principal}`}
                      >
                        {c.accion.texto}
                      </Link>
                      <button
                        type="button"
                        className={`pulsable ${s.secundario}`}
                        onClick={() => ahoraNo(id)}
                        aria-label={`Ahora no: ${c.titulo}`}
                      >
                        Ahora no
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {grupos.map((g) => (
        <section key={g.clave} aria-labelledby={`avisos-${g.clave}`}>
          <h2 id={`avisos-${g.clave}`} className={s.rotulo}>
            {g.titulo}
          </h2>
          <ul className={s.lista}>
            {g.avisos.map((a) => {
              const leido = estaLeido(a, leidos);
              return (
                <Fila
                  key={a.id}
                  aviso={a}
                  leido={leido}
                  alTocar={() => {
                    if (!leido) guardar(podar(conLeido(leidos, a.id), todos));
                    marcarComentariosLeidos(hilosSinLeer([a]));
                  }}
                />
              );
            })}
          </ul>
        </section>
      ))}

      {todos.length === 0 && visibles.length === 0 ? (
        <div className={s.vacio} data-contenido="vacio">
          <span className={s.vacioIcono} aria-hidden>
            <Icon name="avisos" />
          </span>
          <h2>Nada nuevo</h2>
          <p>Aquí verás los comentarios de tu entrenador y los cambios de tu plan.</p>
        </div>
      ) : null}

      {incompleto ? <p className={s.nota}>Puede que falte algún aviso: una parte no ha cargado. Vuelve a entrar en un momento.</p> : null}
    </MarcoDeAvisos>
  );
}
