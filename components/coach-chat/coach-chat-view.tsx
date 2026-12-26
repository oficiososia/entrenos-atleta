"use client";

/**
 * coach-chat-view.tsx — LA CONVERSACIÓN CON EL ENTRENADOR (`/coach`), sobre el
 * chat nuevo (`components/chat`, 23-dic-2026): pantalla empujada con su barra
 * de vidrio, burbujas con los colores de la casa, separadores de día con la
 * hora, y el campo de escribir sobre el teclado.
 *
 * El servidor (`app/(app)/coach/page.tsx`) trae la última página del hilo; aquí
 * se le suman, sin duplicar (se casa por `id`):
 *   · lo que llega EN VIVO (Realtime, INSERT y UPDATE: también el «leído»);
 *   · las páginas ANTERIORES, a demanda, de 40 en 40;
 *   · lo que MANDO: sale al momento como «Enviando», pasa a «Enviado» cuando
 *     el servidor lo acepta, y si falla se queda con su texto y «Reintentar».
 *
 * «Leído 21:05» es dato de verdad: el entrenador marca `read_at` al abrir el
 * canal. No hay «escribiendo…» ni presencia: el canal no los guarda.
 */

import * as React from "react";
import Link from "next/link";
import { CalendarDays, ChevronRight, Mic } from "lucide-react";

import { cargarMensajesAnteriores, markCoachMessagesRead, sendMessage } from "@/app/(app)/coach/actions";
import { Avatar, BarraDelChat } from "@/components/chat/barra-del-chat";
import { MarcoDelChat } from "@/components/chat/marco-del-chat";
import { EstadoDelMensaje, FilaDeMensaje, RayaDeNuevos, Reintentar, SeparadorDeDia, TextoDelMensaje } from "@/components/chat/piezas";
import { useBorrador, useEnvios, type ResultadoDeEnviar } from "@/components/chat/use-envios";
import { AdjuntoMensaje } from "@/components/coach-chat/adjunto-mensaje";
import { AvisosDelChat } from "@/components/coach-chat/avisos-del-chat";
import { Composer, type ContenidoParaElEntrenador } from "@/components/coach-chat/composer";
import { useCoachChannelRealtime } from "@/components/coach-chat/use-coach-channel-realtime";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";
import { formatearDuracion, tieneAdjunto, type AdjuntoSubido } from "@/lib/athlete/chat-adjuntos";
import { ErrorDeAdjunto, subirAdjunto } from "@/lib/athlete/chat-adjuntos-cliente";
import type { ChannelMessage } from "@/lib/athlete/messages";
import { enviosALaVista, type Envio } from "@/lib/chat/envios";
import { construirHilo, fechaEnMadrid, horaEnMadrid } from "@/lib/chat/hilo";
import type { SesionCitada } from "@/lib/chat/sesiones-citadas";
import { hrefDeLaFicha } from "@/lib/detalle-sesion/enlace";

import chat from "@/components/chat/chat.module.css";

interface CoachChatViewProps {
  /** La última página del hilo, cargada en el servidor. */
  initialMessages: ChannelMessage[];
  /** Hay mensajes más antiguos que el primero de `initialMessages`. */
  hayAnteriores?: boolean;
  /** Nombre del entrenador («Tu entrenador» si no se puede leer). */
  coachDisplayName: string;
  /** Iniciales del entrenador; «?» si no hay nombre legible. */
  coachInitials: string;
  athleteId: string;
  /** El instante en que el servidor pintó la pantalla (ISO): de él sale «hoy», igual en el servidor y al hidratar. */
  ahora: string;
  /** A dónde vuelve la barra. */
  volver: { href: string; etiqueta: string };
  /** Las sesiones que citan los mensajes de la primera página. */
  sesiones?: Record<string, SesionCitada>;
  /** El campo arranca con esto (`/coach?me-duele=1`). */
  textoInicial?: string;
}

type Item = { tipo: "real"; m: ChannelMessage } | { tipo: "envio"; e: Envio<ContenidoParaElEntrenador> };

function upsert(lista: ChannelMessage[], mensaje: ChannelMessage): ChannelMessage[] {
  const i = lista.findIndex((m) => m.id === mensaje.id);
  if (i === -1) return [...lista, mensaje];
  const siguiente = [...lista];
  // Lo que llega en vivo no trae la URL firmada: se conserva la que ya había.
  siguiente[i] = { ...mensaje, attachment_url: mensaje.attachment_url ?? lista[i].attachment_url };
  return siguiente;
}

function minutos(segundos: number): string {
  const m = Math.round(segundos / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
}

const DIA_DE_SESION = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", timeZone: "UTC" });

/** «Hoy», «Mañana», «Ayer» o «Jueves 24» (la fecha de la sesión es un día, sin hora). */
function diaDeLaSesion(fecha: string, hoy: string): string {
  const dias = Math.round((Date.parse(`${fecha}T12:00:00Z`) - Date.parse(`${hoy}T12:00:00Z`)) / 86_400_000);
  if (dias === 0) return "Hoy";
  if (dias === 1) return "Mañana";
  if (dias === -1) return "Ayer";
  const t = DIA_DE_SESION.format(new Date(`${fecha}T12:00:00Z`)).replace(",", "");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// Lo que la bandeja puede escribir en `sessionStorage`: solo el texto de un
// envío que es solo texto (una foto o un audio se quedan en memoria).
const soloTexto = (c: ContenidoParaElEntrenador) => (c.adjunto ? null : c.texto);
const deTexto = (texto: string): ContenidoParaElEntrenador => ({ texto, adjunto: null });

const IDEAS = [
  { etiqueta: "Contarle cómo fue hoy", texto: "Te cuento cómo fue hoy: " },
  { etiqueta: "Preguntar por la sesión de mañana", texto: "Una duda sobre la sesión de mañana: " },
  { etiqueta: "Decirle que algo me duele", texto: "Me duele " },
];

export function CoachChatView({
  initialMessages,
  hayAnteriores: hayAnterioresInicial = false,
  coachDisplayName,
  coachInitials,
  athleteId,
  ahora,
  volver,
  sesiones: sesionesIniciales,
  textoInicial = "",
}: CoachChatViewProps) {
  const sinNombre = coachInitials === "?";
  const nombreCorto = sinNombre ? null : (coachDisplayName.trim().split(/\s+/)[0] ?? null);

  const [messages, setMessages] = React.useState<ChannelMessage[]>(initialMessages);
  const [hayAnteriores, setHayAnteriores] = React.useState(hayAnterioresInicial);
  const [sesiones, setSesiones] = React.useState<Record<string, SesionCitada>>(sesionesIniciales ?? {});
  // Si el servidor manda otro historial (revalidación), se parte de él. Se
  // compara al pintar, no en un efecto: no hay fotograma con el hilo viejo.
  const [historialPrevio, setHistorialPrevio] = React.useState(initialMessages);
  if (historialPrevio !== initialMessages) {
    setHistorialPrevio(initialMessages);
    setMessages(initialMessages);
    setHayAnteriores(hayAnterioresInicial);
    setSesiones(sesionesIniciales ?? {});
  }

  // El borrador y la bandeja de salida son de la conversación: siguen ahí al
  // salir y volver durante la visita (`components/chat/use-envios.ts`).
  const conversacion = `coach:${athleteId}`;
  const [texto, setTexto] = useBorrador(conversacion, textoInicial);
  const campoRef = React.useRef<HTMLTextAreaElement>(null);
  const [anuncio, setAnuncio] = React.useState("");
  // «Hoy» sale del reloj del servidor, que es el que pintó el HTML: al
  // hidratar no puede salir otro día aunque el del móvil vaya por otro lado.
  const hoy = fechaEnMadrid(new Date(ahora));

  // Foto fija de cómo estaba al abrir: lo que no se había leído (la raya de
  // nuevos) y hasta dónde llegaba el hilo (lo posterior entra con su salto).
  const [alAbrir] = React.useState(() => {
    const sinLeer = initialMessages.filter((m) => m.sender_role === "coach" && !m.read_at);
    return { primerNoLeido: sinLeer[0]?.id ?? null, cuantos: sinLeer.length, ultimo: initialMessages.at(-1)?.created_at ?? "" };
  });

  /* ── Mandar ── */

  const subidos = React.useRef(new Map<string, AdjuntoSubido>());
  const enviar = React.useCallback(
    async (c: ContenidoParaElEntrenador, clave: string): Promise<ResultadoDeEnviar> => {
      try {
        const formData = new FormData();
        formData.set("body", c.texto);
        let subido: AdjuntoSubido | null = null;
        if (c.adjunto) {
          // Si la subida ya salió bien en un intento anterior, no se repite.
          subido = subidos.current.get(clave) ?? (await subirAdjunto(athleteId, c.adjunto.blob, c.adjunto.mime, c.adjunto.tipo, c.adjunto.durationS));
          subidos.current.set(clave, subido);
          formData.set("adjunto", JSON.stringify(subido));
        }
        const r = await sendMessage(formData);
        if (!r.ok) return r;
        if (!r.id) return { ok: false, error: "No se ha podido confirmar el envío." };
        // El mensaje de verdad, ya: Realtime lo traerá igual y se casa por id.
        const id = r.id;
        setMessages((prev) =>
          prev.some((m) => m.id === id)
            ? prev
            : [
                ...prev,
                {
                  id,
                  athlete_id: athleteId,
                  assignment_id: null,
                  sender_user_id: null,
                  sender_role: "athlete",
                  body: c.texto,
                  created_at: new Date().toISOString(),
                  read_at: null,
                  broadcast_id: null,
                  attachment_path: subido?.path ?? null,
                  attachment_kind: subido ? (c.adjunto?.tipo ?? null) : null,
                  attachment_mime: subido?.mime ?? null,
                  attachment_bytes: subido?.bytes ?? null,
                  attachment_duration_s: subido?.durationS ?? null,
                } as ChannelMessage,
              ],
        );
        return { ok: true, id };
      } catch (e) {
        return { ok: false, error: e instanceof ErrorDeAdjunto ? e.message : "No se ha podido enviar." };
      }
    },
    [athleteId],
  );
  // El hilo no se lee solo (`aria-live="off"`): un envío que falla se anuncia.
  const decirQueFallo = React.useCallback(() => setAnuncio("No se ha enviado el mensaje. Puedes reintentarlo."), []);
  const { envios, encolar, reintentar, esNuevo, soltarEntregados } = useEnvios<ContenidoParaElEntrenador>(enviar, {
    conversacion,
    textoDe: soloTexto,
    deTexto,
    alFallar: decirQueFallo,
  });

  /* ── En vivo ── */

  const conocidos = React.useRef(new Set(initialMessages.map((m) => m.id)));
  const alLlegar = React.useCallback(
    (m: ChannelMessage) => {
      if (m.athlete_id !== athleteId) return;
      const nuevo = !conocidos.current.has(m.id);
      conocidos.current.add(m.id);
      setMessages((prev) => upsert(prev, m));
      if (nuevo && m.sender_role === "coach") {
        setAnuncio(`${coachDisplayName}: ${m.body || (m.attachment_kind === "audio" ? "Audio" : m.attachment_kind === "image" ? "Foto" : "Mensaje nuevo")}`);
        // Con la conversación delante, lo que llega se da por leído: la
        // insignia de Hoy y la de la barra lateral no se quedan encendidas.
        if (document.visibilityState === "visible") void markCoachMessagesRead();
      }
    },
    [athleteId, coachDisplayName],
  );
  useCoachChannelRealtime({ onMessage: alLlegar, enabled: true });

  // Lo que mandé antes de salir y ya viene del servidor no hace falta en la bandeja.
  React.useEffect(() => soltarEntregados(conocidos.current), [soltarEntregados]);

  // Del más antiguo al más reciente (lo que llega en vivo puede venir desordenado).
  const ordenados = [...messages].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));

  /* ── Anteriores ── */

  const [cargandoAnteriores, setCargandoAnteriores] = React.useState(false);
  const [falloAnteriores, setFalloAnteriores] = React.useState(false);
  async function verAnteriores() {
    const primero = ordenados[0];
    if (!primero || cargandoAnteriores) return;
    setCargandoAnteriores(true);
    setFalloAnteriores(false);
    const r = await cargarMensajesAnteriores({ created_at: primero.created_at, id: primero.id });
    setCargandoAnteriores(false);
    if (!r.ok) {
      setFalloAnteriores(true);
      return;
    }
    r.messages.forEach((m) => conocidos.current.add(m.id));
    setHayAnteriores(r.hayAnteriores);
    if (r.sesiones) setSesiones((s) => ({ ...r.sesiones, ...s }));
    // Entran por arriba: el hilo (origen de scroll abajo) no se mueve.
    setMessages((prev) => {
      const ya = new Set(prev.map((m) => m.id));
      return [...r.messages.filter((m) => !ya.has(m.id)), ...prev];
    });
  }

  /* ── El hilo ── */

  const { filas, claveDe } = React.useMemo(() => {
    const ids = new Set(ordenados.map((m) => m.id));
    // Un mensaje que salió de aquí conserva la clave de su burbuja local: al
    // confirmarse no se vuelve a montar (ni repite su entrada).
    const claveDe = new Map<string, string>();
    for (const e of envios) if (e.idServidor) claveDe.set(e.idServidor, e.clave);
    const items: Item[] = [...ordenados.map((m): Item => ({ tipo: "real", m })), ...enviosALaVista(envios, ids).map((e): Item => ({ tipo: "envio", e }))];
    const filas = construirHilo(
      items,
      (i) =>
        i.tipo === "real"
          ? { id: i.m.id, cuando: i.m.created_at, autor: i.m.sender_role }
          : { id: i.e.clave, cuando: i.e.creadoEn, autor: "athlete" },
      { hoy, primerNoLeido: alAbrir.primerNoLeido, cuantosNuevos: alAbrir.cuantos },
    );
    return { filas, claveDe };
  }, [ordenados, envios, hoy, alAbrir]);

  const ultimaFila = filas.at(-1);
  const ultimoItem = ultimaFila?.tipo === "mensaje" ? ultimaFila.mensaje : null;
  const ultimoEsMio = ultimoItem ? (ultimoItem.tipo === "envio" ? true : ultimoItem.m.sender_role === "athlete") : false;
  const claveDelUltimo = ultimoItem ? (ultimoItem.tipo === "envio" ? ultimoItem.e.clave : (claveDe.get(ultimoItem.m.id) ?? ultimoItem.m.id)) : null;
  const vacio = filas.length === 0;
  // «Leído 21:05» va bajo MI último mensaje aunque el entrenador haya escrito
  // después (como en la maqueta); «Enviado» solo si además cierra el hilo.
  const miUltimoId = ordenados.findLast((m) => m.sender_role === "athlete")?.id ?? null;
  const caraDelEntrenador = <Avatar nombre={sinNombre ? null : coachDisplayName} quien="entrenador" lado={28} />;

  function proponer(t: string) {
    setTexto(t);
    requestAnimationFrame(() => {
      const el = campoRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(t.length, t.length);
    });
  }

  return (
    <MarcoDelChat
      barra={
        <BarraDelChat
          volver={volver}
          avatar={<Avatar nombre={sinNombre ? null : coachDisplayName} quien="entrenador" />}
          nombre={coachDisplayName}
          titulo={sinNombre ? "Conversación con tu entrenador" : `${coachDisplayName}, tu entrenador`}
        />
      }
      flotante={<AvisosDelChat />}
      etiqueta={sinNombre ? "Conversación con tu entrenador" : `Conversación con ${coachDisplayName}`}
      ultimo={claveDelUltimo}
      ultimoEsMio={ultimoEsMio}
      anuncio={anuncio}
      pie={<Composer texto={texto} onTexto={setTexto} onEnviar={encolar} nombreCorto={nombreCorto} campoRef={campoRef} />}
    >
      {vacio ? (
        <div className={chat.vacio}>
          <Avatar nombre={sinNombre ? null : coachDisplayName} quien="entrenador" lado={76} />
          <h2>{nombreCorto ? `Escribe a ${nombreCorto}` : "Escribe a tu entrenador"}</h2>
          <p>Cuéntale cómo te fue o pregúntale por tu plan.</p>
          <ul className={chat.ideas}>
            {IDEAS.map((i) => (
              <li key={i.etiqueta}>
                <button type="button" className={`pulsable ${chat.idea}`} onClick={() => proponer(i.texto)}>
                  {i.etiqueta}
                  <ChevronRight size={16} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <>
          {hayAnteriores ? (
            <div className={chat.anterioresFila}>
              <button type="button" className={`pulsable ${chat.anteriores}`} onClick={() => void verAnteriores()} disabled={cargandoAnteriores} aria-busy={cargandoAnteriores || undefined}>
                {cargandoAnteriores ? "Cargando…" : falloAnteriores ? "No se han podido cargar · Reintentar" : "Ver mensajes anteriores"}
              </button>
            </div>
          ) : null}
          <ol className={chat.lista}>
            {filas.map((f) => {
              if (f.tipo === "dia") return <SeparadorDeDia key={f.clave} dia={f.dia} hora={f.hora} cuando={f.cuando} />;
              if (f.tipo === "nuevos") return <RayaDeNuevos key={f.clave} cuantos={f.cuantos} />;
              const esUltima = f === ultimaFila;

              if (f.mensaje.tipo === "envio") {
                const e = f.mensaje.e;
                const adj = e.contenido.adjunto;
                return (
                  <FilaDeMensaje
                    key={e.clave}
                    mio
                    primero={f.primero}
                    ultimo={f.ultimo}
                    recien={esNuevo(e.clave)}
                    paraLector={`Tú, ${f.hora}.`}
                    texto={e.contenido.texto}
                    estado={e.estado}
                    foto={adj?.tipo === "image"}
                    debajo={
                      e.estado === "fallo" ? (
                        <Reintentar onReintentar={() => reintentar(e)} motivo={e.error} />
                      ) : esUltima ? (
                        <EstadoDelMensaje estado={e.estado === "enviado" ? "enviado" : "enviando"} />
                      ) : null
                    }
                  >
                    {adj?.tipo === "image" && adj.previewUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- la foto local (blob:) mientras sube
                      <img src={adj.previewUrl} alt="Foto que estás enviando" className={chat.fotoLocal} />
                    ) : adj?.tipo === "audio" ? (
                      <span className={chat.audioLocal}>
                        <Mic size={16} aria-hidden />
                        Audio · {formatearDuracion(adj.durationS ?? 0)}
                      </span>
                    ) : null}
                    {e.contenido.texto ? <TextoDelMensaje texto={e.contenido.texto} /> : null}
                  </FilaDeMensaje>
                );
              }

              const m = f.mensaje.m;
              const mio = m.sender_role === "athlete";
              const sesion = m.assignment_id ? sesiones[m.assignment_id] : undefined;
              const conAdjunto = tieneAdjunto(m);
              const claveLocal = claveDe.get(m.id);
              return (
                <FilaDeMensaje
                  key={claveLocal ?? m.id}
                  mio={mio}
                  primero={f.primero}
                  ultimo={f.ultimo}
                  recien={claveLocal ? esNuevo(claveLocal) : alAbrir.ultimo !== "" ? m.created_at > alAbrir.ultimo : true}
                  paraLector={`${mio ? "Tú" : coachDisplayName}, ${f.hora}.`}
                  texto={m.body}
                  foto={conAdjunto && m.attachment_kind === "image"}
                  avatar={caraDelEntrenador}
                  debajo={
                    mio && m.id === miUltimoId && (m.read_at || esUltima) ? (
                      <EstadoDelMensaje estado="enviado" leido={m.read_at ? horaEnMadrid(m.read_at) : null} />
                    ) : null
                  }
                >
                  {sesion ? (
                    <Link href={hrefDeLaFicha(sesion.fecha, { sesion: sesion.id, desde: "chat" })} transitionTypes={IR_AL_DETALLE} className={`pulsable ${chat.tarjeta}`}>
                      <span className={chat.tarjetaIcono} aria-hidden>
                        <CalendarDays size={18} />
                      </span>
                      <span>
                        <span className={chat.tarjetaTitulo}>
                          {sesion.titulo ?? "Sesión"}
                          {sesion.duracionS ? ` · ${minutos(sesion.duracionS)}` : ""}
                        </span>
                        <span className={chat.tarjetaSub}>{diaDeLaSesion(sesion.fecha, hoy)} · Sesión de tu plan</span>
                      </span>
                      <ChevronRight size={16} aria-hidden />
                    </Link>
                  ) : m.assignment_id ? (
                    <span className={chat.cita}>
                      <b>Sesión de tu plan</b>
                    </span>
                  ) : null}
                  {conAdjunto ? <AdjuntoMensaje mensaje={m} autor={mio ? "Tú" : coachDisplayName} /> : null}
                  {m.body ? <TextoDelMensaje texto={m.body} /> : null}
                </FilaDeMensaje>
              );
            })}
          </ol>
        </>
      )}
    </MarcoDelChat>
  );
}
