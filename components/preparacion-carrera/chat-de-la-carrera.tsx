"use client";

/**
 * chat-de-la-carrera.tsx — «PREGÚNTALE A TU CARRERA»: el botón «Preguntar» y
 * la hoja desde abajo (móvil primero) con las preguntas listas como botones,
 * las respuestas (las que son una lista, como tabla densa), las citas al pie
 * de cada una y el aviso del tope. Sin textos explicativos.
 *
 * Lo monta el coordinador en `/informe-carrera/[id]`; la página le pasa el
 * informe, las preguntas sugeridas (`preguntasSugeridas`, ya probadas contra
 * los datos) y, si quiere, lo ya hablado (`leerConversacion`). Pregunta a
 * `POST /api/chat-carrera`; `enviar` se puede cambiar (pruebas).
 *
 * La pregunta del atleta se queda SIEMPRE en el hilo, aunque no llegue
 * respuesta (QA 29-nov): sale marcada «sin respuesta» y, si fue un fallo,
 * con «Reintentar». Una respuesta que lo manda a su entrenador (la de
 * reglas que no lo encuentra, o «eso no lo tengo») lleva el botón a su chat.
 *
 * ENCIMA DEL CAMPO, ANTES DE LA PRIMERA PREGUNTA (VALIDACION-DATOS §5, §7, §9 y §11 cambio 7; RIA
 * art. 50.1 y 50.5): quién contesta (la IA o las reglas, según `conIa`), que
 * no escriba nada de su salud y que su entrenador puede leer la conversación.
 * Cada respuesta de la IA lleva «Redactada por IA» y, legible por máquina
 * (RIA art. 50.2), `data-ai-generated="true"`; en la base, la columna
 * `generado_por_ia`. Una pregunta de salud se queda como «[pregunta de
 * salud]» también en la pantalla: es lo único que se ha guardado.
 *
 * No sale al imprimir: el informe es el papel, el chat no.
 */

import * as React from "react";
import Link from "next/link";
import { ArrowUp, MessageCircleQuestion, MessagesSquare, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { buttonClassName } from "@/components/ui/button-clases";
import { Sheet, SheetTitulo } from "@/components/ui/sheet";
import {
  AVISO_LO_LEE_EL_ENTRENADOR,
  avisoDeQuienContesta,
  citasParaElAtleta,
  LARGO_MAXIMO_DE_PREGUNTA,
  mandaAlEntrenador,
  PREGUNTA_DE_SALUD_GUARDADA,
  redactadaPorIa,
  RESPUESTA_DE_SALUD,
  RUTA_DEL_CHAT_CON_EL_ENTRENADOR,
  TOPE_DE_PREGUNTAS,
  type Cita,
  type MensajeDelChat,
  type ResultadoDelTurno,
  type TablaDelChat,
} from "@/lib/preparacion-carrera/chat-modelo";
import { cn } from "@/lib/utils";

import s from "./chat-de-la-carrera.module.css";

type Enviar = (texto: string) => Promise<ResultadoDelTurno>;

function enviarALaRuta(informeId: string): Enviar {
  return async (texto) => {
    try {
      const r = await fetch("/api/chat-carrera", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ informeId, texto }),
      });
      const cuerpo = (await r.json().catch(() => null)) as ResultadoDelTurno | null;
      return cuerpo && typeof cuerpo === "object" && "ok" in cuerpo ? cuerpo : { ok: false, motivo: "error" };
    } catch {
      return { ok: false, motivo: "error" };
    }
  };
}

interface Turno {
  id: string;
  rol: "atleta" | "asistente";
  texto: string;
  citas: Cita[];
  tablas: TablaDelChat[];
  /** Una pregunta que se quedó sin respuesta; `reintentar`: si fue un fallo (se puede volver a mandar). */
  sinRespuesta?: { reintentar: boolean };
}

const horaLocal = (iso: string) => new Date(iso).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });

function textoDelFallo(r: Exclude<ResultadoDelTurno, { ok: true }>): string {
  switch (r.motivo) {
    case "tope":
      return r.vuelveA
        ? `Has hecho las ${TOPE_DE_PREGUNTAS} preguntas de hoy. Vuelve a las ${horaLocal(r.vuelveA)}.`
        : `Has hecho las ${TOPE_DE_PREGUNTAS} preguntas de hoy.`;
    case "tope_global":
      return "El chat está muy solicitado hoy. Prueba mañana.";
    case "sin_activar":
      return "El chat aún no está disponible.";
    case "informe_no_listo":
      return "Tu informe todavía no está listo.";
    case "texto_no_valido":
      return `Escribe una pregunta de hasta ${LARGO_MAXIMO_DE_PREGUNTA} caracteres.`;
    default:
      return "No se ha podido responder. Prueba otra vez.";
  }
}

export function ChatDeLaCarrera({
  informeId,
  sugeridas,
  conversacion = [],
  conIa = false,
  enviar,
}: {
  informeId: string;
  sugeridas: readonly string[];
  /** ¿Contesta la IA (adulto, con clave y secreto)? Si no, las reglas. Solo cambia el aviso de arriba: quien decide es el servidor. */
  conIa?: boolean;
  /** Lo ya hablado de este informe (`leerConversacion`), del más antiguo al más nuevo. */
  conversacion?: readonly MensajeDelChat[];
  enviar?: Enviar;
}) {
  const [abierta, setAbierta] = React.useState(false);
  // Una pregunta guardada sin respuesta detrás (sin el secreto no se guarda la respuesta) sale marcada, no a solas.
  const [turnos, setTurnos] = React.useState<Turno[]>(() =>
    conversacion.map(({ id, rol, texto, citas, tablas }, i) => ({
      id,
      rol,
      texto,
      citas,
      tablas,
      ...(rol === "atleta" && conversacion[i + 1]?.rol !== "asistente" ? { sinRespuesta: { reintentar: false } } : {}),
    })),
  );
  const [texto, setTexto] = React.useState("");
  const [esperando, setEsperando] = React.useState(false);
  const [aviso, setAviso] = React.useState<string | null>(null);
  const [tope, setTope] = React.useState(false);
  const [restantes, setRestantes] = React.useState<number | null>(null);
  const fin = React.useRef<HTMLLIElement>(null);
  const mandar = React.useMemo(() => enviar ?? enviarALaRuta(informeId), [enviar, informeId]);

  React.useEffect(() => {
    // Al final del hilo: se desplaza la HOJA (el campo va pegado abajo, encima del final).
    if (!abierta) return;
    const hoja = fin.current?.closest<HTMLElement>('[role="dialog"]');
    hoja?.scrollTo({ top: hoja.scrollHeight });
  }, [abierta, turnos.length, esperando]);

  async function preguntar(pregunta: string) {
    const t = pregunta.trim();
    if (!t || esperando || tope) return;
    setAviso(null);
    setTexto("");
    setTurnos((xs) => [...xs, { id: `p${Date.now()}`, rol: "atleta", texto: t, citas: [], tablas: [] }]);
    setEsperando(true);
    const r = await mandar(t);
    setEsperando(false);
    if (r.ok) {
      // De una pregunta de salud solo se guardó la marca: el hilo enseña lo mismo que verá al volver (y su entrenador).
      const deSalud = r.respuesta.texto === RESPUESTA_DE_SALUD;
      setTurnos((xs) => [
        ...xs.map((x, i) => (deSalud && i === xs.length - 1 ? { ...x, texto: PREGUNTA_DE_SALUD_GUARDADA } : x)),
        { id: `r${Date.now()}`, rol: "asistente", ...r.respuesta },
      ]);
      setRestantes(r.respuesta.restantes);
      if (r.respuesta.restantes <= 0) {
        setTope(true);
        setAviso(textoDelFallo({ ok: false, motivo: "tope", vuelveA: null }));
      }
      return;
    }
    // Sin respuesta, la pregunta SE QUEDA en el hilo, marcada; si fue un fallo, con «Reintentar».
    setTurnos((xs) => xs.map((x, i) => (i === xs.length - 1 ? { ...x, sinRespuesta: { reintentar: r.motivo === "error" } } : x)));
    if (r.motivo === "tope") setTope(true);
    setAviso(textoDelFallo(r));
  }

  function reintentar(turno: Turno) {
    if (esperando || tope) return;
    setTurnos((xs) => xs.filter((x) => x.id !== turno.id));
    void preguntar(turno.texto);
  }

  const yaPreguntadas = new Set(turnos.filter((t) => t.rol === "atleta" && !t.sinRespuesta).map((t) => t.texto));
  const quedan = sugeridas.filter((p) => !yaPreguntadas.has(p));

  return (
    <>
      <Button variant="oro" size="sm" className={s.disparador} onClick={() => setAbierta(true)}>
        <MessageCircleQuestion size={18} aria-hidden />
        Preguntar
      </Button>
      <div className={s.capa}>
        <Sheet open={abierta} onClose={() => setAbierta(false)} label="Pregúntale a tu carrera">
          <div className={s.hoja}>
            <SheetTitulo>Pregúntale a tu carrera</SheetTitulo>
            <ol className={s.hilo} aria-live="polite">
              {turnos.map((t) => (
                <li key={t.id} className={cn(s.fila, t.rol === "atleta" && s.filaMia)}>
                  {t.rol === "atleta" ? (
                    <>
                      <p className={cn(s.burbuja, s.burbujaMia)}>{t.texto}</p>
                      {t.sinRespuesta ? (
                        <p className={s.sinRespuesta}>
                          Sin respuesta
                          {t.sinRespuesta.reintentar ? (
                            <button type="button" className={s.reintentar} disabled={esperando || tope} onClick={() => reintentar(t)}>
                              <RotateCcw size={14} aria-hidden />
                              Reintentar
                            </button>
                          ) : null}
                        </p>
                      ) : null}
                    </>
                  ) : (
                    <Respuesta turno={t} />
                  )}
                </li>
              ))}
              {esperando ? (
                <li className={s.fila}>
                  <p className={cn(s.burbuja, s.escribiendo)} aria-label="Respondiendo">
                    ···
                  </p>
                </li>
              ) : null}
              <li ref={fin} aria-hidden />
            </ol>
            {quedan.length > 0 && !tope ? (
              <ul className={s.sugeridas}>
                {quedan.map((p) => (
                  <li key={p}>
                    <button type="button" className={s.sugerida} disabled={esperando} onClick={() => void preguntar(p)}>
                      {p}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className={s.pie}>
              {/* Encima del campo, siempre a la vista (también con el hilo largo): quién contesta, nada de salud y que lo lee su entrenador. */}
              <AvisosDelChat conIa={conIa} hayDeIa={turnos.some((t) => t.rol === "asistente" && redactadaPorIa(t.texto))} />
              {aviso ? (
                <p className={s.aviso} role="status">
                  {aviso}
                </p>
              ) : null}
              {!tope ? (
                <form
                  className={s.form}
                  onSubmit={(e) => {
                    e.preventDefault();
                    void preguntar(texto);
                  }}
                >
                  <input
                    className={s.campo}
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                    maxLength={LARGO_MAXIMO_DE_PREGUNTA}
                    placeholder="Escribe tu pregunta"
                    aria-label="Tu pregunta"
                    enterKeyHint="send"
                    disabled={esperando}
                  />
                  <button type="submit" className={cn("boton-oro", s.enviar)} disabled={esperando || !texto.trim()} aria-label="Enviar" aria-busy={esperando}>
                    <ArrowUp size={20} aria-hidden />
                  </button>
                </form>
              ) : null}
              {restantes !== null && restantes > 0 && restantes <= 5 ? <p className={s.quedan}>{restantes === 1 ? "Te queda 1 pregunta hoy" : `Te quedan ${restantes} preguntas hoy`}</p> : null}
            </div>
          </div>
        </Sheet>
      </div>
    </>
  );
}

/**
 * Los avisos fijos de arriba de la hoja, antes de la primera pregunta: quién contesta
 * (lo que decide el servidor AHORA y, si el hilo trae respuestas de IA de antes, que
 * esas son de antes: una sola verdad por respuesta), nada de salud y que lo lee su entrenador.
 */
export function AvisosDelChat({ conIa, hayDeIa = false }: { conIa: boolean; hayDeIa?: boolean }) {
  return (
    <div className={s.avisos} role="note">
      <p>{avisoDeQuienContesta(conIa, hayDeIa)}</p>
      <p>{AVISO_LO_LEE_EL_ENTRENADOR}</p>
    </div>
  );
}

/** Una respuesta del asistente: la de la IA, marcada para la persona y para las máquinas. */
export function Respuesta({ turno }: { turno: Pick<Turno, "texto" | "citas" | "tablas"> }) {
  // RIA art. 50.2: lo que redactó la IA, marcado también para las máquinas (atributo de datos en el bloque).
  const ia = redactadaPorIa(turno.texto);
  // Al atleta, sin el id de la regla ni su grado de evidencia (su entrenador sí los ve).
  const citas = citasParaElAtleta(turno.citas);
  return (
    <div className={s.respuesta} {...(ia ? { "data-ai-generated": "true", "data-ai-model": "Anthropic Claude" } : {})}>
      <p className={s.burbuja}>{turno.texto}</p>
      {ia ? <p className={s.ia}>Redactada por IA</p> : null}
      {mandaAlEntrenador(turno.texto) ? (
        <Link href={RUTA_DEL_CHAT_CON_EL_ENTRENADOR} className={cn(buttonClassName({ variant: "oro", size: "sm" }), s.alEntrenador)}>
          <MessagesSquare size={16} aria-hidden />
          Escribir a tu entrenador
        </Link>
      ) : null}
      {turno.tablas.map((t, i) => (
        <div key={i} className={s.tablaCaja}>
          <table className={s.tabla}>
            <caption>{t.titulo}</caption>
            <thead>
              <tr>
                {t.columnas.map((c) => (
                  <th key={c} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {t.filas.map((f, j) => (
                <tr key={j}>
                  {f.map((celda, k) => (
                    <td key={k}>{celda}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      {citas.length > 0 ? (
        <ul className={s.citas} aria-label="Fuentes">
          {citas.map((c) => (
            <li key={`${c.tipo}-${c.texto}-${c.url ?? ""}`}>
              {c.url ? (
                <a href={c.url} target="_blank" rel="noopener noreferrer">
                  {c.texto}
                </a>
              ) : (
                c.texto
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
