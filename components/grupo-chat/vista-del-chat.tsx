"use client";

/**
 * vista-del-chat.tsx — EL CHAT DEL GRUPO en Nexo (`/grupo/chat`, spec
 * `entrenos-online/docs/specs/grupo-chat/DISENO.md` §2.1, maqueta
 * `maquetas/nexo-390.html`). Móvil primero (390/320).
 *
 * Es el chat con el entrenador (`coach-chat.module.css`: cielo corto,
 * cabecera, hilo con separadores de día, burbujas, compositor flotante con la
 * cámara y el enviar en oro) con lo propio del grupo:
 *   · lo FIJADO arriba (horario, próximas quedadas, el anuncio del entrenador),
 *     plegable; tocar una cita abre su hoja con el tiempo a esa hora;
 *   · el AUTOR en cada burbuja ajena; el entrenador, en su azul;
 *   · las PASTILLAS del sistema (recordatorio, cambios, tiempo, logros);
 *   · RESPONDER citando (tocar una burbuja) y BORRAR lo tuyo;
 *   · un menor o alguien silenciado LEE, y el compositor lo dice.
 *
 * Tiempo real con `useTablaEnVivo` filtrado al grupo y SOLO con la pantalla
 * visible; al volver, se relee lo último. Nunca sondea.
 */

import * as React from "react";
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  CalendarX,
  Camera,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Loader2,
  Medal,
  PauseCircle,
  Pin,
  SlidersHorizontal,
  X,
} from "lucide-react";

import { Cielo } from "@/components/layout/cielo";
import { EntradaEscalonada } from "@/components/layout/entrada-escalonada";
import { Icon } from "@/components/ui/icon";
import { useTablaEnVivo } from "@/components/coach-chat/use-tabla-en-vivo";
import { borrarMiMensaje, cargarPaginaDelChat, enviarAlChatDelGrupo, type PaginaDelChat } from "@/app/(app)/grupo/chat/actions";
import { cuandoCorto, enMadrid, horaCorta, proximas, type Ocurrencia } from "@/lib/grupo-chat/agenda";
import { TABLA_MENSAJES, type AnuncioFijado, type ClaveSistema, type Cita, type ContextoDelChat, type MensajeDelChat } from "@/lib/grupo-chat/contrato";
import { autorDeLaCita, autorDelAnuncio, autorDelMensaje, lineaDelEntrenador } from "@/lib/grupo-chat/entrenador-a-la-vista";
import { subirFotoAlGrupo } from "@/lib/grupo-chat/foto-cliente";

import chat from "@/components/coach-chat/coach-chat.module.css";
import { AjustesDelChat } from "./ajustes-del-chat";
import { HojaDeLaCita } from "./hoja-de-la-cita";
import styles from "./grupo-chat.module.css";

const ICONO: Record<ClaveSistema, React.ComponentType<{ size?: number; "aria-hidden"?: boolean }>> = {
  recordatorio: Bell,
  cita_nueva: CalendarClock,
  cita_cambiada: CalendarClock,
  cita_cancelada: CalendarX,
  tiempo_adverso: AlertTriangle,
  logro_insignia: Medal,
  logro_meta: Medal,
  silencio: PauseCircle,
};

const HORA = new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });

function diaDe(iso: string, hoy: string): string {
  const f = enMadrid(new Date(iso)).fecha;
  if (f === hoy) return "Hoy";
  const ayer = new Date(Date.parse(`${hoy}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  if (f === ayer) return "Ayer";
  return new Date(iso).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Madrid" });
}

function mezclar(a: PaginaDelChat, b: PaginaDelChat): PaginaDelChat {
  const porId = new Map<string, MensajeDelChat>();
  for (const m of [...a.mensajes, ...b.mensajes]) porId.set(m.id, m);
  return {
    mensajes: [...porId.values()].sort((x, y) => x.creadoEn.localeCompare(y.creadoEn) || x.id.localeCompare(y.id)),
    fotos: { ...a.fotos, ...b.fotos },
  };
}

function usePantallaVisible(): boolean {
  const [visible, setVisible] = React.useState(true);
  React.useEffect(() => {
    const f = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, []);
  return visible;
}

function iniciales(nombre: string): string {
  return (
    nombre
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "G"
  );
}

/* ── Lo fijado ─────────────────────────────────────────────────────────── */

function Fijado({ citas, anuncios, hoy, ahora, onCita }: { citas: Cita[]; anuncios: AnuncioFijado[]; hoy: string; ahora: Date; onCita: (o: Ocurrencia) => void }) {
  // Plegado de entrada: a 320/390 desplegado se come el hilo. Se abre con un toque.
  const [abierto, setAbierto] = React.useState(false);
  const proximasCitas = proximas(citas, ahora, 3);
  const anuncio = anuncios[0] ?? null;
  if (proximasCitas.length === 0 && !anuncio) return null;
  const primera = proximasCitas[0];
  const resumen = primera
    ? `Próxima: ${cuandoCorto(primera.fecha, hoy)} ${horaCorta(primera.hora)} ${primera.cita.titulo}`
    : "Anuncio del entrenador";

  return (
    <section className={`vidrio concentrica ${styles.fijado}`} aria-label="Fijado">
      <button type="button" className={`pulsable ${styles.fijadoCabecera}`} aria-expanded={abierto} onClick={() => setAbierto((a) => !a)}>
        <Pin size={16} aria-hidden />
        <span className={styles.fijadoResumen}>{abierto ? "Fijado" : resumen}</span>
        <span className={styles.fijadoVer}>
          {abierto ? "Plegar" : "Ver"}
          {abierto ? <ChevronUp size={16} aria-hidden /> : <ChevronDown size={16} aria-hidden />}
        </span>
      </button>
      {abierto ? (
        <>
          {proximasCitas.length > 0 ? (
            <ul className={styles.citas}>
              {proximasCitas.map((o) => (
                <li key={`${o.cita.id}-${o.fecha}`}>
                  <button type="button" className={`pulsable ${styles.cita}`} onClick={() => onCita(o)}>
                    <span className={styles.barra} data-deporte={o.cita.deporte} aria-hidden />
                    <span>
                      <span className={styles.citaTitulo}>
                        {o.cita.titulo} · {cuandoCorto(o.fecha, hoy)} · {horaCorta(o.hora)}
                      </span>
                      <span className={styles.citaDetalle}>
                        {o.estado === "cancelada" ? (
                          <>
                            <span className={styles.tachado}>{o.lugar || "—"}</span> <span className={styles.cambio}>cancelada</span>
                          </>
                        ) : o.estado === "movida" ? (
                          <>
                            {o.lugar || "—"} · <span className={styles.movida}>cambiada</span>
                          </>
                        ) : (
                          o.lugar || "—"
                        )}
                      </span>
                    </span>
                    <ChevronRight size={16} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {anuncio ? (
            <p className={styles.anuncio}>
              <Pin size={16} aria-hidden />
              <span>
                <b>{autorDelAnuncio(anuncio.autorNombre)}:</b> {anuncio.cuerpo || "Foto"}
              </span>
            </p>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

/* ── Un mensaje ────────────────────────────────────────────────────────── */

function Pastilla({ m }: { m: MensajeDelChat }) {
  const clave = m.sistemaClave ?? "recordatorio";
  const Icono = ICONO[clave];
  return (
    <li className={styles.sistema}>
      <span className={`vidrio-pastilla ${styles.pastilla}`} data-clave={clave}>
        <Icono size={16} aria-hidden />
        <span className={styles.pastillaTexto}>{m.cuerpo}</span>
        <time className={styles.pastillaHora} dateTime={m.creadoEn}>
          {HORA.format(new Date(m.creadoEn))}
        </time>
      </span>
    </li>
  );
}

function Mensaje({
  m,
  foto,
  enTanda,
  abierto,
  onAbrir,
  onResponder,
  onBorrar,
  puedeEscribir,
  entrenadorNombre,
}: {
  m: MensajeDelChat;
  foto: string | null;
  enTanda: boolean;
  abierto: boolean;
  onAbrir: () => void;
  onResponder: () => void;
  onBorrar: () => void;
  puedeEscribir: boolean;
  /** El nombre crudo del entrenador del grupo: para saber si la cita es suya. */
  entrenadorNombre: string;
}) {
  const borrado = m.borradoEn !== null;
  const autor = autorDelMensaje(m);
  const claseBurbuja = m.esMio ? chat.bubbleMine : m.autorEsEntrenador ? styles.burbujaEntrenador : `vidrio ${chat.bubbleTheirs}`;
  return (
    <li className={`${chat.row} ${m.esMio ? chat.rowMine : chat.rowTheirs}${enTanda ? ` ${chat.rowEnTanda}` : ""}`}>
      <span className={enTanda ? "sr-only" : chat.meta}>
        <span className={styles.autor}>{autor}</span>
        {m.autorEsEntrenador && !m.esMio ? <span className={styles.etiquetaEntrenador}>Entrenador</span> : null}
        {` · ${HORA.format(new Date(m.creadoEn))}`}
      </span>
      <button
        type="button"
        className={styles.burbujaBoton}
        onClick={onAbrir}
        aria-expanded={abierto}
        aria-label={`Mensaje de ${autor}${borrado ? " (borrado)" : ""}. Acciones`}
        disabled={borrado}
      >
        <div className={`${chat.bubble} ${claseBurbuja}`}>
          {borrado ? (
            <p className={`${chat.body} ${styles.borrado}`}>{m.borradoPorEntrenador ? "Mensaje borrado por el entrenador" : "Mensaje borrado"}</p>
          ) : (
            <>
              {m.respuestaA ? (
                <span className={styles.respuesta}>
                  <span className={styles.respuestaAutor}>{autorDeLaCita(m.respuestaAutor, entrenadorNombre) ?? "Mensaje"}</span>
                  <span className={styles.respuestaTexto}>{m.respuestaExtracto || "Mensaje borrado"}</span>
                </span>
              ) : null}
              {m.adjuntoPath ? (
                foto ? (
                  // eslint-disable-next-line @next/next/no-img-element -- URL firmada de Storage (1 h): next/image pide medidas y dominio fijo
                  <img src={foto} alt={`Foto de ${autor}`} className={styles.fotoChat} loading="lazy" />
                ) : (
                  <p className={styles.nota}>No se pudo cargar la foto</p>
                )
              ) : m.fotoCaducada ? (
                <p className={styles.nota}>Foto caducada</p>
              ) : null}
              {m.cuerpo ? <p className={chat.body}>{m.cuerpo}</p> : null}
            </>
          )}
        </div>
      </button>
      {abierto && !borrado ? (
        <div className={styles.acciones}>
          {puedeEscribir ? (
            <button type="button" className={`pulsable vidrio-pastilla ${chat.dayLabel}`} onClick={onResponder}>
              Responder
            </button>
          ) : null}
          {m.esMio ? (
            <button type="button" className={`pulsable vidrio-pastilla ${chat.dayLabel}`} onClick={onBorrar}>
              Borrar
            </button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

/* ── La vista ──────────────────────────────────────────────────────────── */

export function VistaDelChat({
  contexto,
  inicial,
  citas,
  anuncios,
  arriba,
}: {
  contexto: ContextoDelChat;
  inicial: PaginaDelChat;
  citas: Cita[];
  anuncios: AnuncioFijado[];
  arriba?: React.ReactNode;
}) {
  const [pagina, setPagina] = React.useState(inicial);
  const [hayMas, setHayMas] = React.useState(inicial.mensajes.length >= 50);
  const [texto, setTexto] = React.useState("");
  const [foto, setFoto] = React.useState<{ file: File; preview: string } | null>(null);
  const [respuesta, setRespuesta] = React.useState<MensajeDelChat | null>(null);
  const [abierto, setAbierto] = React.useState<string | null>(null);
  const [enviando, setEnviando] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [cita, setCita] = React.useState<Ocurrencia | null>(null);
  const [ajustes, setAjustes] = React.useState(false);
  const archivoRef = React.useRef<HTMLInputElement>(null);
  const finRef = React.useRef<HTMLLIElement>(null);
  const visible = usePantallaVisible();
  const [ahora] = React.useState(() => new Date());
  const hoy = enMadrid(ahora).fecha;

  const refrescar = React.useCallback(async () => {
    const r = await cargarPaginaDelChat(null);
    if (r.estado === "ok") setPagina((p) => mezclar(p, r.datos));
  }, []);

  const leerSenal = React.useCallback((fila: unknown) => (fila && typeof fila === "object" ? true : null), []);
  useTablaEnVivo({ tabla: TABLA_MENSAJES, filtro: `group_id=eq.${contexto.groupId}`, leer: leerSenal, alCambiar: refrescar, enabled: visible });

  const visibleAntes = React.useRef(visible);
  React.useEffect(() => {
    if (visible && !visibleAntes.current) void refrescar();
    visibleAntes.current = visible;
  }, [visible, refrescar]);

  const ultimo = pagina.mensajes.at(-1)?.id;
  React.useEffect(() => {
    finRef.current?.scrollIntoView({ block: "end" });
  }, [ultimo]);

  const puedeEscribir = !contexto.esMenor && !contexto.silenciadoHasta;

  async function anteriores() {
    const primero = pagina.mensajes[0];
    if (!primero) return;
    const r = await cargarPaginaDelChat(primero.creadoEn);
    if (r.estado === "ok") {
      setPagina((p) => mezclar(r.datos, p));
      setHayMas(r.datos.mensajes.length >= 50);
    }
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando || (texto.trim() === "" && !foto)) return;
    setEnviando(true);
    setError(null);
    try {
      const subida = foto ? await subirFotoAlGrupo(contexto.groupId, foto.file) : null;
      const r = await enviarAlChatDelGrupo({ groupId: contexto.groupId, cuerpo: texto, foto: subida, respuestaA: respuesta?.id ?? null });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setTexto("");
      setFoto(null);
      setRespuesta(null);
      await refrescar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo enviar.");
    } finally {
      setEnviando(false);
    }
  }

  async function borrar(m: MensajeDelChat) {
    if (!window.confirm("¿Borrar este mensaje para todo el grupo?")) return;
    const r = await borrarMiMensaje(m.id);
    if (!r.ok) setError(r.error);
    setAbierto(null);
    await refrescar();
  }

  const silencioHasta = contexto.silenciadoHasta
    ? Number.isNaN(Date.parse(contexto.silenciadoHasta)) || new Date(contexto.silenciadoHasta).getFullYear() > 9000
      ? null
      : new Date(contexto.silenciadoHasta).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", timeZone: "Europe/Madrid" })
    : null;

  return (
    <div className={chat.view}>
      <Cielo alto="corto" />
      {arriba ? <div className={chat.arriba}>{arriba}</div> : null}

      <EntradaEscalonada className={chat.head}>
        <div aria-hidden="true" className={chat.avatar}>
          {iniciales(contexto.nombre)}
        </div>
        <div className={chat.identity}>
          <h1 className={`${chat.name} ${styles.nombreDelGrupo}`}>{contexto.nombre}</h1>
          <span className={chat.status}>
            {contexto.miembros} miembros · {lineaDelEntrenador(contexto.entrenadorNombre)}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setAjustes(true)}
          aria-label="Avisos del chat"
          className={`pulsable vidrio-pastilla diana ${chat.accion} ${styles.ajustesBoton}`}
        >
          <SlidersHorizontal size={20} aria-hidden />
        </button>
      </EntradaEscalonada>

      <Fijado citas={citas} anuncios={anuncios} hoy={hoy} ahora={ahora} onCita={setCita} />

      <div className={chat.desliza}>
        <div role="log" aria-label={`Chat de ${contexto.nombre}`} aria-live="polite" className={chat.log}>
          {pagina.mensajes.length === 0 ? (
            <div className="flex flex-1 items-center justify-center p-6 text-center" role="status">
              <p className={chat.emptyText}>Aún no hay mensajes en el grupo.</p>
            </div>
          ) : (
            <ol className={chat.list}>
              {hayMas ? (
                <li className={styles.masAntiguos}>
                  <button type="button" className={`pulsable vidrio-pastilla ${chat.dayLabel}`} onClick={() => void anteriores()}>
                    Ver anteriores
                  </button>
                </li>
              ) : null}
              {pagina.mensajes.map((m, i) => {
                const previo = i > 0 ? pagina.mensajes[i - 1] : null;
                const dia = diaDe(m.creadoEn, hoy);
                const nuevoDia = !previo || diaDe(previo.creadoEn, hoy) !== dia;
                const enTanda =
                  !nuevoDia &&
                  !!previo &&
                  previo.tipo === "texto" &&
                  m.tipo === "texto" &&
                  previo.autorAthleteId === m.autorAthleteId &&
                  previo.esMio === m.esMio &&
                  Date.parse(m.creadoEn) - Date.parse(previo.creadoEn) < 10 * 60_000;
                return (
                  <React.Fragment key={m.id}>
                    {nuevoDia ? (
                      <li className={chat.daySep} aria-hidden="true">
                        <span className={`vidrio-pastilla ${chat.dayLabel}`}>{dia}</span>
                      </li>
                    ) : null}
                    {m.tipo === "sistema" ? (
                      <Pastilla m={m} />
                    ) : (
                      <Mensaje
                        m={m}
                        foto={m.adjuntoPath ? (pagina.fotos[m.adjuntoPath] ?? null) : null}
                        enTanda={enTanda}
                        abierto={abierto === m.id}
                        onAbrir={() => setAbierto((a) => (a === m.id ? null : m.id))}
                        onResponder={() => {
                          setRespuesta(m);
                          setAbierto(null);
                        }}
                        onBorrar={() => void borrar(m)}
                        puedeEscribir={puedeEscribir}
                        entrenadorNombre={contexto.entrenadorNombre}
                      />
                    )}
                  </React.Fragment>
                );
              })}
              <li ref={finRef} className={chat.fin} aria-hidden="true" />
            </ol>
          )}
        </div>

        <div className={chat.bar}>
          {error ? (
            <p role="alert" className={chat.error}>
              {error}
            </p>
          ) : null}
          {!puedeEscribir ? (
            <p className={styles.soloLee} role="status">
              <PauseCircle size={20} aria-hidden />
              {contexto.esMenor
                ? "Puedes leer el chat del grupo y recibir sus avisos."
                : silencioHasta
                  ? `El entrenador ha pausado tus mensajes hasta el ${silencioHasta}. Puedes seguir leyendo.`
                  : "El entrenador ha pausado tus mensajes. Puedes seguir leyendo."}
            </p>
          ) : (
            <>
              {respuesta ? (
                <div className={`vidrio-pastilla ${styles.respondiendo}`}>
                  <div>
                    <span className={styles.respuestaAutor}>{autorDelMensaje(respuesta)}</span>
                    <span className={styles.respuestaTexto}>{respuesta.cuerpo || "Foto"}</span>
                  </div>
                  <button type="button" onClick={() => setRespuesta(null)} aria-label="Quitar la respuesta" className="pulsable diana">
                    <X size={16} aria-hidden />
                  </button>
                </div>
              ) : null}
              {foto ? (
                <div className={chat.pendiente}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- miniatura local (blob:) de la foto elegida */}
                  <img src={foto.preview} alt="Foto que vas a enviar" className={chat.pendienteFoto} />
                  <button type="button" onClick={() => setFoto(null)} disabled={enviando} aria-label="Quitar la foto" className={`pulsable ${chat.pendienteQuitar}`}>
                    <X size={18} aria-hidden />
                  </button>
                </div>
              ) : null}
              <form onSubmit={enviar} className={chat.form}>
                <input
                  ref={archivoRef}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  tabIndex={-1}
                  aria-hidden="true"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setFoto({ file: f, preview: URL.createObjectURL(f) });
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => archivoRef.current?.click()}
                  disabled={enviando || foto !== null}
                  aria-label="Adjuntar una foto"
                  className={`pulsable vidrio-pastilla ${chat.accion}`}
                >
                  <Camera size={20} aria-hidden />
                </button>
                <input
                  type="text"
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  placeholder="Escribe al grupo"
                  disabled={enviando}
                  maxLength={2000}
                  autoComplete="off"
                  aria-label={`Mensaje para ${contexto.nombre}`}
                  className={`vidrio-pastilla ${chat.input}`}
                />
                <button
                  type="submit"
                  disabled={enviando || (texto.trim() === "" && !foto)}
                  aria-busy={enviando || undefined}
                  aria-label="Enviar mensaje"
                  className={`pulsable boton-oro ${chat.send}`}
                >
                  <Icon name="enviar" aria-hidden className={chat.sendIcon} />
                  <Loader2 aria-hidden className={`animate-spin ${chat.sendSpinner}`} />
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      <HojaDeLaCita ocurrencia={cita} hoy={hoy} onClose={() => setCita(null)} citas={citas} ahora={ahora} />
      <AjustesDelChat abierta={ajustes} onClose={() => setAjustes(false)} inicial={contexto.avisos ?? "todo"} esMenor={contexto.esMenor} />
    </div>
  );
}
