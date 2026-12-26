"use client";

/**
 * vista-del-chat.tsx — EL CHAT DEL GRUPO en Nexo (`/grupo/chat`, spec
 * `entrenos-online/docs/specs/grupo-chat/DISENO.md` §2.1), sobre el chat nuevo
 * (`components/chat`, 23-dic-2026): pantalla empujada con su barra de vidrio,
 * las mismas burbujas que el chat del entrenador y el campo sobre el teclado.
 *
 * Lo propio del grupo, que sigue todo aquí:
 *   · lo FIJADO flotando bajo la barra (próximas quedadas y el anuncio del
 *     entrenador), plegable; tocar una cita abre su hoja con el tiempo;
 *   · el AUTOR y su cara en cada tanda ajena; el entrenador, con su etiqueta;
 *   · los AVISOS del sistema (recordatorio, cambios, tiempo, logros), centrados;
 *   · RESPONDER citando y BORRAR lo tuyo (tocar la burbuja);
 *   · un menor o alguien en pausa LEE, y el pie lo dice.
 *
 * Lo que mando sale al momento como «Enviando» y, si falla, se queda con su
 * texto y «Reintentar» (`use-envios`). Tiempo real con `useTablaEnVivo`
 * filtrado al grupo y SOLO con la pantalla visible; al volver, se relee lo
 * último. Nunca sondea. El historial llega de 50 en 50.
 */

import * as React from "react";
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  CalendarX,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Ellipsis,
  Medal,
  PauseCircle,
  Pin,
  Plus,
  X,
} from "lucide-react";

import { borrarMiMensaje, cargarPaginaDelChat, enviarAlChatDelGrupo, type PaginaDelChat } from "@/app/(app)/grupo/chat/actions";
import { Avatar, BarraDelChat, PilaDeAvatares } from "@/components/chat/barra-del-chat";
import { CampoDeMensaje } from "@/components/chat/campo-de-mensaje";
import { MarcoDelChat } from "@/components/chat/marco-del-chat";
import { EstadoDelMensaje, FilaDeMensaje, RayaDeNuevos, Reintentar, SeparadorDeDia, TextoDelMensaje } from "@/components/chat/piezas";
import { useBorrador, useEnvios, type ResultadoDeEnviar } from "@/components/chat/use-envios";
import { useTablaEnVivo } from "@/components/coach-chat/use-tabla-en-vivo";
import { buttonClassName } from "@/components/ui/button-clases";
import { Sheet, SheetAcciones, SheetDescripcion, SheetTitulo } from "@/components/ui/sheet";
import { nombreLegibleDelEntrenador } from "@/lib/athlete/nombre-del-entrenador";
import { enviosALaVista, type Envio } from "@/lib/chat/envios";
import { construirHilo, fechaEnMadrid, horaEnMadrid } from "@/lib/chat/hilo";
import { enUnaLinea } from "@/lib/chat/texto";
import { cuandoCorto, horaCorta, proximas, type Ocurrencia } from "@/lib/grupo-chat/agenda";
import { PAGINA_DEL_CHAT, TABLA_MENSAJES, type AnuncioFijado, type ClaveSistema, type Cita, type ContextoDelChat, type MensajeDelChat } from "@/lib/grupo-chat/contrato";
import { autorDeLaCita, autorDelAnuncio, autorDelMensaje, lineaDelEntrenador } from "@/lib/grupo-chat/entrenador-a-la-vista";
import { subirFotoAlGrupo } from "@/lib/grupo-chat/foto-cliente";
import type { FotoDelChat } from "@/lib/grupo-chat/validar";

import chat from "@/components/chat/chat.module.css";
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

/** Lo que se manda de una vez. */
interface Contenido {
  texto: string;
  foto: { file: File; preview: string } | null;
  respuesta: MensajeDelChat | null;
}

type Item = { tipo: "real"; m: MensajeDelChat } | { tipo: "envio"; e: Envio<Contenido> };

// Lo que la bandeja puede escribir en `sessionStorage`: solo el texto de un
// envío que es solo texto (una foto se queda en memoria; una respuesta
// también, que lleva dentro el mensaje de otra persona).
const soloTexto = (c: Contenido) => (c.foto || c.respuesta ? null : c.texto);
const deTexto = (texto: string): Contenido => ({ texto, foto: null, respuesta: null });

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

/** La cara de quien escribe: sus iniciales; el entrenador sin nombre legible, su icono. */
function Cara({ m, lado }: { m: Pick<MensajeDelChat, "autorNombre" | "autorEsEntrenador">; lado?: number }) {
  return m.autorEsEntrenador ? (
    <Avatar nombre={nombreLegibleDelEntrenador(m.autorNombre)} quien="entrenador" lado={lado} />
  ) : (
    <Avatar nombre={m.autorNombre} lado={lado} />
  );
}

/** Cuántos mensajes ajenos hay que contar hacia atrás para dar con el primero sin leer. */
function primerSinLeer(mensajes: readonly MensajeDelChat[], sinLeer: number): { id: string | null; cuantos: number } {
  if (sinLeer <= 0) return { id: null, cuantos: 0 };
  let faltan = sinLeer;
  let id: string | null = null;
  let cuantos = 0;
  for (let i = mensajes.length - 1; i >= 0 && faltan > 0; i -= 1) {
    if (mensajes[i].esMio) continue;
    id = mensajes[i].id;
    cuantos += 1;
    faltan -= 1;
  }
  return { id, cuantos };
}

/* ── Lo fijado ─────────────────────────────────────────────────────────── */

function Fijado({ citas, anuncios, hoy, ahora, onCita }: { citas: Cita[]; anuncios: AnuncioFijado[]; hoy: string; ahora: Date; onCita: (o: Ocurrencia) => void }) {
  // Plegado de entrada: desplegado se come el hilo. Se abre con un toque.
  const [abierto, setAbierto] = React.useState(false);
  const proximasCitas = proximas(citas, ahora, 3);
  const anuncio = anuncios[0] ?? null;
  if (proximasCitas.length === 0 && !anuncio) return null;
  const primera = proximasCitas[0];

  return (
    <section className={`${chat.vidrio} ${chat.fijado}`} aria-label="Fijado">
      <button type="button" className={`pulsable ${chat.fijadoCabecera}`} aria-expanded={abierto} onClick={() => setAbierto((a) => !a)}>
        <Pin size={16} aria-hidden />
        <span className={chat.fijadoResumen}>
          {abierto ? (
            "Fijado"
          ) : primera ? (
            <>
              <b>Próxima:</b> {cuandoCorto(primera.fecha, hoy)} {horaCorta(primera.hora)} {primera.cita.titulo}
            </>
          ) : anuncio ? (
            <>
              <b>{autorDelAnuncio(anuncio.autorNombre)}:</b> {anuncio.cuerpo || "Foto"}
            </>
          ) : null}
        </span>
        {abierto ? <ChevronUp size={18} aria-hidden /> : <ChevronDown size={18} aria-hidden />}
      </button>
      {abierto ? (
        <div className={chat.fijadoDentro}>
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
                            <span className={styles.tachado}>{o.lugar || "Sin lugar"}</span> <span className={styles.cambio}>cancelada</span>
                          </>
                        ) : o.estado === "movida" ? (
                          <>
                            {o.lugar || "Sin lugar"} · <span className={styles.movida}>cambiada</span>
                          </>
                        ) : (
                          o.lugar || "Sin lugar"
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
        </div>
      ) : null}
    </section>
  );
}

/* ── La vista ──────────────────────────────────────────────────────────── */

export function VistaDelChat({
  contexto,
  inicial,
  citas,
  anuncios,
  volver = { href: "/grupo", etiqueta: "Grupo" },
  sinLeer = 0,
  ahora: ahoraIso,
}: {
  contexto: ContextoDelChat;
  inicial: PaginaDelChat;
  citas: Cita[];
  anuncios: AnuncioFijado[];
  /** A dónde vuelve la barra. */
  volver?: { href: string; etiqueta: string };
  /** Cuántos mensajes había sin leer al abrir (la misma cuenta que la insignia de Grupo). */
  sinLeer?: number;
  /** El instante en que el servidor pintó la pantalla (ISO): de él salen «hoy» y las próximas citas, igual en el servidor y al hidratar. */
  ahora: string;
}) {
  const [pagina, setPagina] = React.useState(inicial);
  const [hayMas, setHayMas] = React.useState(inicial.mensajes.length >= PAGINA_DEL_CHAT);
  // El borrador y la bandeja de salida son de la conversación: siguen ahí al
  // salir y volver durante la visita (`components/chat/use-envios.ts`).
  const conversacion = `grupo:${contexto.groupId}:${contexto.athleteId ?? "yo"}`;
  const [texto, setTexto] = useBorrador(conversacion);
  const [foto, setFoto] = React.useState<{ file: File; preview: string } | null>(null);
  const [respuesta, setRespuesta] = React.useState<MensajeDelChat | null>(null);
  const [abierto, setAbierto] = React.useState<string | null>(null);
  const [aBorrar, setABorrar] = React.useState<MensajeDelChat | null>(null);
  const [borrando, setBorrando] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [cita, setCita] = React.useState<Ocurrencia | null>(null);
  const [ajustes, setAjustes] = React.useState(false);
  const [anuncio, setAnuncio] = React.useState("");
  const [cargandoAnteriores, setCargandoAnteriores] = React.useState(false);
  const archivoRef = React.useRef<HTMLInputElement>(null);
  const campoRef = React.useRef<HTMLTextAreaElement>(null);
  const visible = usePantallaVisible();
  // El reloj es el del servidor, que es el que pintó el HTML: al hidratar no
  // puede salir otro «hoy» ni otra próxima cita.
  const ahora = React.useMemo(() => new Date(ahoraIso), [ahoraIso]);
  const hoy = fechaEnMadrid(ahora);

  // Foto fija de cómo estaba al abrir: la raya de nuevos y hasta dónde llegaba.
  const [alAbrir] = React.useState(() => ({ ...primerSinLeer(inicial.mensajes, sinLeer), ultimo: inicial.mensajes.at(-1)?.creadoEn ?? "" }));

  const conocidos = React.useRef(new Set(inicial.mensajes.map((m) => m.id)));
  const refrescar = React.useCallback(async () => {
    const r = await cargarPaginaDelChat(null);
    if (r.estado !== "ok") return;
    // Lo que llega de otra persona se le dice al lector de pantalla, una vez.
    const nuevos = r.datos.mensajes.filter((m) => !conocidos.current.has(m.id));
    nuevos.forEach((m) => conocidos.current.add(m.id));
    const ajeno = nuevos.filter((m) => !m.esMio && m.borradoEn === null).at(-1);
    if (ajeno) setAnuncio(ajeno.tipo === "sistema" ? ajeno.cuerpo : `${autorDelMensaje(ajeno)}: ${ajeno.cuerpo || "Foto"}`);
    setPagina((p) => mezclar(p, r.datos));
  }, []);

  const leerSenal = React.useCallback((fila: unknown) => (fila && typeof fila === "object" ? true : null), []);
  useTablaEnVivo({ tabla: TABLA_MENSAJES, filtro: `group_id=eq.${contexto.groupId}`, leer: leerSenal, alCambiar: refrescar, enabled: visible });

  const visibleAntes = React.useRef(visible);
  React.useEffect(() => {
    if (visible && !visibleAntes.current) void refrescar();
    visibleAntes.current = visible;
  }, [visible, refrescar]);

  const puedeEscribir = !contexto.esMenor && !contexto.silenciadoHasta;

  async function anteriores() {
    const primero = pagina.mensajes[0];
    if (!primero || cargandoAnteriores) return;
    setCargandoAnteriores(true);
    const r = await cargarPaginaDelChat(primero.creadoEn);
    setCargandoAnteriores(false);
    if (r.estado === "ok") {
      r.datos.mensajes.forEach((m) => conocidos.current.add(m.id));
      setPagina((p) => mezclar(r.datos, p));
      setHayMas(r.datos.mensajes.length >= PAGINA_DEL_CHAT);
    } else {
      setError("No se han podido cargar los mensajes anteriores.");
    }
  }

  /* ── Mandar ── */

  const subidas = React.useRef(new Map<string, FotoDelChat>());
  const enviar = React.useCallback(
    async (c: Contenido, clave: string): Promise<ResultadoDeEnviar> => {
      try {
        let subida: FotoDelChat | null = null;
        if (c.foto) {
          // Si la foto ya subió en un intento anterior, no se sube otra vez.
          subida = subidas.current.get(clave) ?? (await subirFotoAlGrupo(contexto.groupId, c.foto.file));
          subidas.current.set(clave, subida);
        }
        const r = await enviarAlChatDelGrupo({ groupId: contexto.groupId, cuerpo: c.texto, foto: subida, respuestaA: c.respuesta?.id ?? null });
        if (!r.ok) return r;
        conocidos.current.add(r.datos.id);
        await refrescar();
        return { ok: true, id: r.datos.id };
      } catch (e) {
        return { ok: false, error: e instanceof Error ? e.message : "No se ha podido enviar." };
      }
    },
    [contexto.groupId, refrescar],
  );
  const decirQueFallo = React.useCallback(() => setAnuncio("No se ha enviado el mensaje. Puedes reintentarlo."), []);
  const { envios, encolar, reintentar, esNuevo, soltarEntregados } = useEnvios<Contenido>(enviar, { conversacion, textoDe: soloTexto, deTexto, alFallar: decirQueFallo });
  // Lo que mandé antes de salir y ya viene del servidor no hace falta en la bandeja.
  React.useEffect(() => soltarEntregados(conocidos.current), [soltarEntregados]);

  function mandar() {
    const cuerpo = texto.trim();
    if (!cuerpo && !foto) return;
    encolar({ texto: cuerpo, foto, respuesta });
    setTexto("");
    setFoto(null);
    setRespuesta(null);
    setError(null);
    campoRef.current?.focus();
  }

  async function borrar() {
    const m = aBorrar;
    if (!m || borrando) return;
    setBorrando(true);
    const r = await borrarMiMensaje(m.id);
    setBorrando(false);
    setABorrar(null);
    setAbierto(null);
    if (!r.ok) setError(r.error);
    await refrescar();
  }

  const silencioHasta = contexto.silenciadoHasta
    ? Number.isNaN(Date.parse(contexto.silenciadoHasta)) || new Date(contexto.silenciadoHasta).getFullYear() > 9000
      ? null
      : new Date(contexto.silenciadoHasta).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", timeZone: "Europe/Madrid" })
    : null;

  /* ── El hilo ── */

  const { filas, claveDe } = React.useMemo(() => {
    const ids = new Set(pagina.mensajes.map((m) => m.id));
    const claveDe = new Map<string, string>();
    for (const e of envios) if (e.idServidor) claveDe.set(e.idServidor, e.clave);
    const items: Item[] = [...pagina.mensajes.map((m): Item => ({ tipo: "real", m })), ...enviosALaVista(envios, ids).map((e): Item => ({ tipo: "envio", e }))];
    const filas = construirHilo(
      items,
      (i) =>
        i.tipo === "envio"
          ? { id: i.e.clave, cuando: i.e.creadoEn, autor: "yo" }
          : {
              id: i.m.id,
              cuando: i.m.creadoEn,
              autor: i.m.esMio ? "yo" : i.m.autorEsEntrenador ? "entrenador" : (i.m.autorAthleteId ?? i.m.autorNombre ?? "alguien"),
              suelto: i.m.tipo === "sistema",
            },
      { hoy, primerNoLeido: alAbrir.id, cuantosNuevos: alAbrir.cuantos },
    );
    return { filas, claveDe };
  }, [pagina.mensajes, envios, hoy, alAbrir]);

  const ultimaFila = filas.at(-1);
  const ultimoItem = ultimaFila?.tipo === "mensaje" ? ultimaFila.mensaje : null;
  const ultimoEsMio = ultimoItem ? (ultimoItem.tipo === "envio" ? true : ultimoItem.m.esMio) : false;
  const claveDelUltimo = ultimoItem ? (ultimoItem.tipo === "envio" ? ultimoItem.e.clave : (claveDe.get(ultimoItem.m.id) ?? ultimoItem.m.id)) : null;

  // Las caras de la barra: las tres últimas personas distintas que han escrito.
  const caras = React.useMemo(() => {
    const vistas = new Map<string, { nombre: string; entrenador: boolean }>();
    for (let i = pagina.mensajes.length - 1; i >= 0 && vistas.size < 3; i -= 1) {
      const m = pagina.mensajes[i];
      if (m.tipo !== "texto" || m.esMio) continue;
      const clave = m.autorEsEntrenador ? "entrenador" : (m.autorAthleteId ?? m.autorNombre ?? "");
      if (!clave || vistas.has(clave)) continue;
      const nombre = m.autorEsEntrenador ? (nombreLegibleDelEntrenador(m.autorNombre) ?? "") : (m.autorNombre ?? "");
      if (nombre) vistas.set(clave, { nombre, entrenador: m.autorEsEntrenador });
    }
    return [...vistas.values()];
  }, [pagina.mensajes]);

  const linea = `${contexto.miembros === 1 ? "1 miembro" : `${contexto.miembros} miembros`} · ${lineaDelEntrenador(contexto.entrenadorNombre)}`;
  const proximasCitas = React.useMemo(() => proximas(citas, ahora, 12), [citas, ahora]);

  return (
    <>
      <MarcoDelChat
        barra={
          <BarraDelChat
            volver={volver}
            avatar={<PilaDeAvatares caras={caras} nombreDelGrupo={contexto.nombre} />}
            nombre={`${contexto.nombre} · ${contexto.miembros}`}
            titulo={`Chat de ${contexto.nombre}`}
            alTocar={() => setAjustes(true)}
            etiquetaDelBoton={`${contexto.nombre}. ${linea}. Avisos del chat`}
          />
        }
        flotante={<Fijado citas={citas} anuncios={anuncios} hoy={hoy} ahora={ahora} onCita={setCita} />}
        etiqueta={`Chat de ${contexto.nombre}`}
        ultimo={claveDelUltimo}
        ultimoEsMio={ultimoEsMio}
        anuncio={anuncio}
        pie={
          <>
            {error ? (
              <p role="alert" className={chat.aviso} data-tono="peligro">
                {error}
              </p>
            ) : null}
            {!puedeEscribir ? (
              <p className={chat.soloLee} role="status">
                <PauseCircle size={20} aria-hidden />
                {contexto.esMenor
                  ? "Puedes leer el chat del grupo y recibir sus avisos."
                  : silencioHasta
                    ? `El entrenador ha pausado tus mensajes hasta el ${silencioHasta}. Puedes seguir leyendo.`
                    : "El entrenador ha pausado tus mensajes. Puedes seguir leyendo."}
              </p>
            ) : (
              <>
                <div className={chat.adjuntos}>
                  {respuesta ? (
                    <div className={chat.pendiente}>
                      <div>
                        <b>Respuesta a {autorDelMensaje(respuesta)}</b>
                        <span>{respuesta.cuerpo ? enUnaLinea(respuesta.cuerpo, 90) : "Foto"}</span>
                      </div>
                      <button type="button" onClick={() => setRespuesta(null)} aria-label="Quitar la respuesta" className={`pulsable ${chat.quitar}`}>
                        <X size={18} aria-hidden />
                      </button>
                    </div>
                  ) : null}
                  {foto ? (
                    <div className={chat.pendiente}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- miniatura local (blob:) de la foto elegida */}
                      <img src={foto.preview} alt="" />
                      <div>
                        <b>Foto</b>
                        <span>Sale con tu mensaje</span>
                      </div>
                      <button type="button" onClick={() => setFoto(null)} aria-label="Quitar la foto" className={`pulsable ${chat.quitar}`}>
                        <X size={18} aria-hidden />
                      </button>
                    </div>
                  ) : null}
                </div>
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
                <CampoDeMensaje
                  valor={texto}
                  onCambio={setTexto}
                  onEnviar={mandar}
                  puedeEnviar={texto.trim() !== "" || foto !== null}
                  placeholder="Escribe al grupo…"
                  etiqueta={`Mensaje para ${contexto.nombre}`}
                  campoRef={campoRef}
                  mas={
                    <button type="button" onClick={() => archivoRef.current?.click()} disabled={foto !== null} aria-label="Adjuntar una foto" className={chat.mas}>
                      <span>
                        <Plus size={22} aria-hidden />
                      </span>
                    </button>
                  }
                />
              </>
            )}
          </>
        }
      >
        {filas.length === 0 ? (
          <div className={chat.vacio}>
            <PilaDeAvatares caras={[]} nombreDelGrupo={contexto.nombre} />
            <h2>Aún no hay mensajes</h2>
            <p>{puedeEscribir ? "Escribe el primero: lo verá todo el grupo." : "Cuando alguien escriba, lo verás aquí."}</p>
          </div>
        ) : (
          <>
            {hayMas ? (
              <div className={chat.anterioresFila}>
                <button type="button" className={`pulsable ${chat.anteriores}`} onClick={() => void anteriores()} disabled={cargandoAnteriores} aria-busy={cargandoAnteriores || undefined}>
                  {cargandoAnteriores ? "Cargando…" : "Ver mensajes anteriores"}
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
                  const c = e.contenido;
                  return (
                    <FilaDeMensaje
                      key={e.clave}
                      mio
                      primero={f.primero}
                      ultimo={f.ultimo}
                      recien={esNuevo(e.clave)}
                      paraLector={`Tú, ${f.hora}.`}
                      texto={c.texto}
                      estado={e.estado}
                      foto={c.foto !== null}
                      debajo={
                        e.estado === "fallo" ? (
                          <Reintentar onReintentar={() => reintentar(e)} motivo={e.error} />
                        ) : esUltima ? (
                          <EstadoDelMensaje estado={e.estado === "enviado" ? "enviado" : "enviando"} />
                        ) : null
                      }
                    >
                      {c.respuesta ? (
                        <span className={chat.cita}>
                          <b>{autorDelMensaje(c.respuesta)}</b>
                          <span>{c.respuesta.cuerpo || "Foto"}</span>
                        </span>
                      ) : null}
                      {c.foto ? (
                        // eslint-disable-next-line @next/next/no-img-element -- la foto local (blob:) mientras sube
                        <img src={c.foto.preview} alt="Foto que estás enviando" className={chat.fotoLocal} />
                      ) : null}
                      {c.texto ? <TextoDelMensaje texto={c.texto} /> : null}
                    </FilaDeMensaje>
                  );
                }

                const m = f.mensaje.m;
                if (m.tipo === "sistema") {
                  const Icono = ICONO[m.sistemaClave ?? "recordatorio"];
                  return (
                    <li key={m.id} className={chat.sistema} data-clave={m.sistemaClave ?? "recordatorio"}>
                      <Icono size={16} aria-hidden />
                      <span>
                        {m.cuerpo} <time dateTime={m.creadoEn}>{horaEnMadrid(m.creadoEn)}</time>
                      </span>
                    </li>
                  );
                }

                const borrado = m.borradoEn !== null;
                const autor = autorDelMensaje(m);
                const url = m.adjuntoPath ? (pagina.fotos[m.adjuntoPath] ?? null) : null;
                const ocurrencia = !borrado && m.citaId ? proximasCitas.find((o) => o.cita.id === m.citaId) : undefined;
                const conAcciones = !borrado && (puedeEscribir || m.esMio);
                const estaAbierto = abierto === m.id;
                const claveLocal = claveDe.get(m.id);
                return (
                  <FilaDeMensaje
                    key={claveLocal ?? m.id}
                    mio={m.esMio}
                    primero={f.primero}
                    ultimo={f.ultimo}
                    recien={claveLocal ? esNuevo(claveLocal) : alAbrir.ultimo !== "" ? m.creadoEn > alAbrir.ultimo : true}
                    avatar={<Cara m={m} lado={28} />}
                    autor={
                      <>
                        <span>{autor}</span>
                        {m.autorEsEntrenador ? <span className={chat.etiqueta}>Entrenador</span> : null}
                      </>
                    }
                    paraLector={`${autor}${m.autorEsEntrenador && !m.esMio ? ", entrenador" : ""}, ${f.hora}.`}
                    texto={borrado ? undefined : m.cuerpo}
                    foto={!borrado && !!m.adjuntoPath && !!url}
                    alTocar={conAcciones ? () => setAbierto((a) => (a === m.id ? null : m.id)) : undefined}
                    junto={
                      conAcciones ? (
                        <button
                          type="button"
                          className={chat.verAcciones}
                          aria-expanded={estaAbierto}
                          aria-label={`Acciones del mensaje de ${autor}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setAbierto((a) => (a === m.id ? null : m.id));
                          }}
                        >
                          <Ellipsis size={18} aria-hidden />
                        </button>
                      ) : null
                    }
                    debajo={
                      estaAbierto && conAcciones ? (
                        <div className={chat.acciones}>
                          {puedeEscribir ? (
                            <button
                              type="button"
                              className={`pulsable ${chat.accionDeBurbuja}`}
                              onClick={() => {
                                setRespuesta(m);
                                setAbierto(null);
                                campoRef.current?.focus();
                              }}
                            >
                              Responder
                            </button>
                          ) : null}
                          {m.esMio ? (
                            <button type="button" className={`pulsable ${chat.accionDeBurbuja}`} data-peligro onClick={() => setABorrar(m)}>
                              Borrar
                            </button>
                          ) : null}
                        </div>
                      ) : m.esMio && esUltima && !borrado ? (
                        <EstadoDelMensaje estado="enviado" />
                      ) : null
                    }
                  >
                    {borrado ? (
                      <p className={`${chat.texto} ${chat.borrado}`}>{m.borradoPorEntrenador ? "Mensaje borrado por el entrenador" : "Mensaje borrado"}</p>
                    ) : (
                      <>
                        {m.respuestaA ? (
                          <span className={chat.cita}>
                            <b>{autorDeLaCita(m.respuestaAutor, contexto.entrenadorNombre) ?? "Mensaje"}</b>
                            <span>{m.respuestaExtracto || "Mensaje borrado"}</span>
                          </span>
                        ) : null}
                        {ocurrencia ? (
                          <button
                            type="button"
                            className={`pulsable ${chat.tarjeta}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setCita(ocurrencia);
                            }}
                          >
                            <span className={chat.tarjetaIcono} aria-hidden>
                              <CalendarClock size={18} />
                            </span>
                            <span>
                              <span className={chat.tarjetaTitulo}>{ocurrencia.cita.titulo}</span>
                              <span className={chat.tarjetaSub}>
                                {cuandoCorto(ocurrencia.fecha, hoy)} · {horaCorta(ocurrencia.hora)}
                              </span>
                            </span>
                            <ChevronRight size={16} aria-hidden />
                          </button>
                        ) : null}
                        {m.adjuntoPath ? (
                          url ? (
                            // eslint-disable-next-line @next/next/no-img-element -- URL firmada de Storage (1 h): next/image pide medidas y dominio fijo
                            <img src={url} alt={`Foto de ${autor}`} className={chat.fotoDelGrupo} loading="lazy" />
                          ) : (
                            <p className={chat.nota}>No se ha podido cargar la foto</p>
                          )
                        ) : m.fotoCaducada ? (
                          <p className={chat.nota}>Foto caducada</p>
                        ) : null}
                        {m.cuerpo ? <TextoDelMensaje texto={m.cuerpo} /> : null}
                      </>
                    )}
                  </FilaDeMensaje>
                );
              })}
            </ol>
          </>
        )}
      </MarcoDelChat>

      <HojaDeLaCita ocurrencia={cita} hoy={hoy} onClose={() => setCita(null)} citas={citas} ahora={ahora} />
      <AjustesDelChat abierta={ajustes} onClose={() => setAjustes(false)} inicial={contexto.avisos ?? "todo"} esMenor={contexto.esMenor} />
      <Sheet open={aBorrar !== null} onClose={() => setABorrar(null)} label="Borrar el mensaje">
        <SheetTitulo>¿Borrar este mensaje?</SheetTitulo>
        <SheetDescripcion>Se borra para todo el grupo y no se puede recuperar.</SheetDescripcion>
        <SheetAcciones>
          <button type="button" onClick={() => void borrar()} disabled={borrando} aria-busy={borrando || undefined} className={buttonClassName({ variant: "danger", size: "grande" })}>
            {borrando ? "Borrando…" : "Borrar"}
          </button>
          <button type="button" onClick={() => setABorrar(null)} className={buttonClassName({ variant: "outline", size: "grande" })}>
            Cancelar
          </button>
        </SheetAcciones>
      </Sheet>
    </>
  );
}
