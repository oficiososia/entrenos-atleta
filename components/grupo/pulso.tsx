"use client";

import * as React from "react";
import {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
  type CSSProperties,
  type ReactNode,
} from "react";
import Link from "next/link";

import { cargarMasFeed } from "@/app/(app)/grupo/actions";
import { InvitacionACompartir } from "@/components/grupo-social/ajustes-del-grupo";
import { EntradaDeTrazos } from "@/components/forma/entrada-de-trazos";
import { useHojasDelGrupo } from "@/components/grupo-social/hojas-del-grupo";
import { detalleDeInsignia } from "@/components/insignias/catalogo";
import { Insignia } from "@/components/insignias/insignia";
import { Compartido, DIA_ANTERIOR, DIA_SIGUIENTE } from "@/components/layout/transiciones";
import { Icon } from "@/components/ui/icon";
import { LecturaFallida } from "@/components/ui/lectura-fallida";
import { Sheet, SheetTitulo } from "@/components/ui/sheet";
import type { FilaFeed } from "@/lib/grupo-social/contrato";
import { deporteDe, diaYFranja, tituloDeItemInsignia } from "@/lib/grupo-social/pantalla";
import {
  cifrasDeEntreno,
  claveDeItem,
  fraseDeHoy,
  horasYMinutos,
  nombreCompartidoGrupo as nc,
  nombreCorto,
  perfilDesdeFeed,
  personasDeHoy,
  textoDeCifras,
  type Cifra,
} from "@/lib/grupo-social/pulso";

import { Aplauso, BotonComentarios } from "./aplauso";
import { AvatarDelMiembro } from "./avatar-del-miembro";
import styles from "./pulso.module.css";

/**
 * LA PESTAÑA GRUPO · «PULSO» (dirección A del mockup del 23-dic-2026, con los
 * anillos de la B). De arriba abajo: la cabecera (título grande y
 * segmentado), «Hoy» con las caras de quien ha entrenado, los anillos del mes,
 * el mensaje fijado del entrenador y «Ahora en el grupo», el feed con cifras
 * grandes y aplausos; debajo, lo de siempre (rankings e insignias).
 *
 * Sin rutas nuevas (no hay ruta de perfil, ni RPC de perfil o de entreno
 * ajeno): todo se pinta con el feed ya cargado.
 *  · La SEMANA de un compañero (tocar su cara) es una HOJA de la casa, con su
 *    material y su blur: su avatar viaja de la fila o de la tarjeta a la
 *    cabecera de la hoja, y vuelve al cerrarla (`<Viaja>` / `<ViajaALaHoja>`).
 *  · El ENTRENO (tocar la tarjeta) es una subpantalla: viajan el avatar y el
 *    título, el resto funde con `<CambioDeVista>` (paso corto hacia dentro al
 *    entrar y hacia fuera al volver). Entra en el historial: el atrás del
 *    navegador (o el gesto de Android) vuelve.
 * Todo dentro de un `startTransition`, para que lo pinte la View Transition.
 *
 * Lo que llega del servidor ya pintado (cabecera, anillos en su `<Revelado>`,
 * el fijado y lo de abajo) entra por props: este componente solo decide dónde.
 */

export type FeedDelGrupo =
  | { estado: "ok"; datos: FilaFeed[]; pagina: number }
  | { estado: "reciprocidad" | "menor" }
  | { estado: "fallo" };

type Vista = { tipo: "inicio" } | { tipo: "detalle"; clave: string };

/** La hoja abierta: de quién es y el nombre compartido de la cara que se tocó. */
type HojaAbierta = { athleteId: string; nombre: string };

/**
 * EL AVATAR QUE VIAJA A LA HOJA. Un nombre compartido solo puede estar montado
 * una vez: mientras la hoja de alguien está abierta, su cara de origen (en la
 * fila o en la tarjeta) suelta el nombre y lo toma la de la hoja. Al abrir y
 * al cerrar, dentro de una transición, el nombre cambia de sitio y React pinta
 * el viaje. El contexto dice qué nombre tiene la hoja ahora mismo.
 */
const NombreEnLaHoja = createContext<string | null>(null);

/** El `<Compartido>` de la casa más la clase `sobre-la-hoja`: el avatar viaja por ENCIMA de la hoja (globals.css). */
function CompartidoSobreLaHoja({ nombre, children }: { nombre: string; children: ReactNode }) {
  if (!VTDeReact) return <>{children}</>;
  return (
    <VTDeReact name={nombre} share="compartido sobre-la-hoja" default="none">
      {children}
    </VTDeReact>
  );
}

function Viaja({ nombre, children }: { nombre: string; children: ReactNode }) {
  return useContext(NombreEnLaHoja) === nombre ? <>{children}</> : <CompartidoSobreLaHoja nombre={nombre}>{children}</CompartidoSobreLaHoja>;
}

function ViajaALaHoja({ nombre, children }: { nombre: string; children: ReactNode }) {
  return useContext(NombreEnLaHoja) === nombre ? <CompartidoSobreLaHoja nombre={nombre}>{children}</CompartidoSobreLaHoja> : <>{children}</>;
}

type Entrada = { vista: Vista; scroll: number };

const addTransitionType = (React as { addTransitionType?: (tipo: string) => void }).addTransitionType;

/**
 * EL CAMBIO DE VISTA (inicio ↔ perfil ↔ entreno). No es `<CambioDeContenido>`
 * a propósito: ese EMPAREJA lo viejo y lo nuevo, y el grupo viaja de una caja
 * a la otra. Aquí la vista vieja suele estar bajada (el feed, a 600 px) y la
 * nueva empieza arriba, así que el grupo arrastraría la pantalla entera por
 * delante. Sin nombre, lo viejo SALE donde estaba y lo nuevo ENTRA donde está,
 * con las mismas clases de `globals.css` (`contenido-siguiente`, `-anterior`,
 * `-fundido`): paso corto en la dirección y fundido. Los `<Compartido>` de
 * dentro (avatar, título) se emparejan igual y viajan por encima.
 */
type PropsDeVT = { children: ReactNode; name?: string; share?: unknown; enter?: unknown; exit?: unknown; default?: unknown };
const VTDeReact = (React as { ViewTransition?: (p: PropsDeVT) => ReactNode }).ViewTransition;
const CAMBIO_DE_VISTA = {
  "dia-siguiente": "contenido-siguiente", // los tipos de DIA_SIGUIENTE / DIA_ANTERIOR
  "dia-anterior": "contenido-anterior",
  default: "contenido-fundido",
};
function CambioDeVista({ children }: { children: ReactNode }) {
  if (!VTDeReact) return <>{children}</>;
  return (
    <VTDeReact enter={CAMBIO_DE_VISTA} exit={CAMBIO_DE_VISTA} default="none">
      {children}
    </VTDeReact>
  );
}

function conTipo(tipos: string[], cambio: () => void) {
  startTransition(() => {
    for (const t of tipos) addTransitionType?.(t);
    cambio();
  });
}

/** El elemento que hace scroll (el `.scroll` del shell), o el documento. */
function contenedorDeScroll(desde: Element | null): Element {
  let el = desde?.parentElement ?? null;
  while (el) {
    const oy = getComputedStyle(el).overflowY;
    if ((oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight) return el;
    el = el.parentElement;
  }
  return document.scrollingElement ?? document.documentElement;
}

export function Pulso({
  hoy,
  feed,
  cabecera,
  anillos,
  fijado,
  resto,
}: {
  hoy: string;
  feed: FeedDelGrupo;
  cabecera: ReactNode;
  anillos: ReactNode;
  fijado: ReactNode;
  resto: ReactNode;
}) {
  const inicial = feed.estado === "ok" ? feed.datos : [];
  const pagina = feed.estado === "ok" ? feed.pagina : 20;
  const [items, setItems] = useState<FilaFeed[]>(inicial);
  const [hayMas, setHayMas] = useState(inicial.length >= pagina);
  const [falloAlCargar, setFalloAlCargar] = useState(false);
  const [cargando, empezarCarga] = useTransition();
  const [pila, setPila] = useState<Entrada[]>([{ vista: { tipo: "inicio" }, scroll: 0 }]);
  const [hoja, setHoja] = useState<HojaAbierta | null>(null);
  const raiz = useRef<HTMLDivElement>(null);
  const scrollPendiente = useRef<number | null>(null);
  const { comentarios } = useHojasDelGrupo();

  const actualizar = useCallback((k: string, cambio: Partial<FilaFeed>) => {
    setItems((xs) => xs.map((x) => (claveDeItem(x) === k ? { ...x, ...cambio } : x)));
  }, []);

  const vista = pila[pila.length - 1]!.vista;

  function ir(v: Vista) {
    const scroller = contenedorDeScroll(raiz.current);
    const scroll = scroller.scrollTop;
    window.history.pushState({ grupoVista: pila.length }, "");
    scrollPendiente.current = 0;
    conTipo(DIA_SIGUIENTE, () => {
      setHoja(null); // desde la hoja se puede abrir un entreno: se cierra en la misma transición
      setPila((p) => {
        const copia = p.slice();
        copia[copia.length - 1] = { ...copia[copia.length - 1]!, scroll };
        return [...copia, { vista: v, scroll: 0 }];
      });
    });
  }

  const abrirHoja = (athleteId: string, nombre: string) => conTipo([], () => setHoja({ athleteId, nombre }));
  const cerrarHoja = () => conTipo([], () => setHoja(null));

  function volver() {
    window.history.back();
  }

  // El atrás del navegador (y el botón «‹ Grupo», que lo llama) saca una vista.
  const pilaActual = useRef(pila);
  useEffect(() => {
    pilaActual.current = pila;
  }, [pila]);
  useEffect(() => {
    function alVolver() {
      const p = pilaActual.current;
      if (p.length <= 1) return;
      scrollPendiente.current = p[p.length - 2]!.scroll;
      conTipo(DIA_ANTERIOR, () => {
        setHoja(null);
        setPila((x) => (x.length > 1 ? x.slice(0, -1) : x));
      });
    }
    window.addEventListener("popstate", alVolver);
    return () => window.removeEventListener("popstate", alVolver);
  }, []);

  // El scroll de cada vista: arriba al entrar, donde estaba al volver. En el
  // mismo commit que el cambio, para que la foto nueva de la transición ya lo tenga.
  useLayoutEffect(() => {
    if (scrollPendiente.current == null) return;
    contenedorDeScroll(raiz.current).scrollTop = scrollPendiente.current;
    scrollPendiente.current = null;
  }, [pila]);

  function cargarMas() {
    const ultima = items[items.length - 1];
    if (!ultima) return;
    setFalloAlCargar(false);
    empezarCarga(async () => {
      const r = await cargarMasFeed(ultima.cursor_feed);
      if (r.estado !== "ok") {
        setFalloAlCargar(true);
        return;
      }
      setItems((xs) => {
        const vistos = new Set(xs.map(claveDeItem));
        return [...xs, ...r.datos.filter((d) => !vistos.has(claveDeItem(d)))];
      });
      setHayMas(r.datos.length >= pagina);
    });
  }

  const abrirComentarios = (f: FilaFeed) => comentarios(f, (k, n) => actualizar(k, { n_comentarios: n }));
  const aplaudir = (f: FilaFeed) => (yo: boolean, n: number) => actualizar(claveDeItem(f), { yo_aplaudi: yo, n_aplausos: n });

  let contenido: ReactNode;
  if (vista.tipo === "detalle") {
    const f = items.find((x) => claveDeItem(x) === vista.clave);
    contenido = f ? (
      <DetalleDelEntreno
        f={f}
        hoy={hoy}
        onVolver={volver}
        onAplauso={aplaudir(f)}
        onComentarios={() => abrirComentarios(f)}
        onPerfil={() => abrirHoja(f.athlete_id, nc.autor(claveDeItem(f)))}
      />
    ) : null;
  } else {
    contenido = (
      <div className={styles.pantalla}>
        {cabecera}
        <Hoy feed={feed} items={items} hoy={hoy} onPerfil={(id) => abrirHoja(id, nc.miembro(id))} />
        {anillos}
        {fijado}
        <AhoraEnElGrupo
          feed={feed}
          items={items}
          hoy={hoy}
          hayMas={hayMas}
          cargando={cargando}
          falloAlCargar={falloAlCargar}
          onCargarMas={cargarMas}
          onAbrir={(f) => ir({ tipo: "detalle", clave: claveDeItem(f) })}
          onPerfil={(f) => abrirHoja(f.athlete_id, nc.autor(claveDeItem(f)))}
          onAplauso={aplaudir}
          onComentarios={abrirComentarios}
        />
        {resto}
      </div>
    );
  }

  const claveVista = vista.tipo === "inicio" ? "inicio" : `detalle-${vista.clave}`;
  const perfil = hoja ? perfilDesdeFeed(items, hoja.athleteId, hoy, hayMas) : null;
  return (
    <NombreEnLaHoja.Provider value={perfil ? hoja!.nombre : null}>
      <div ref={raiz} className={styles.raiz}>
        <CambioDeVista key={claveVista}>
          <div>{contenido}</div>
        </CambioDeVista>
      </div>
      <Sheet
        open={perfil != null}
        onClose={cerrarHoja}
        label={perfil ? `La semana de ${perfil.esMio ? "ti" : perfil.nombre}` : "La semana"}
        className={styles.hojaPerfil}
      >
        {perfil && hoja ? (
          <HojaDelMiembro perfil={perfil} nombreCompartido={hoja.nombre} hoy={hoy} onAbrir={(f) => ir({ tipo: "detalle", clave: claveDeItem(f) })} />
        ) : null}
      </Sheet>
    </NombreEnLaHoja.Provider>
  );
}

/* ───────────────────────────── «Hoy» ───────────────────────────── */

function Hoy({ feed, items, hoy, onPerfil }: { feed: FeedDelGrupo; items: FilaFeed[]; hoy: string; onPerfil: (athleteId: string) => void }) {
  if (feed.estado === "fallo") return null; // ya lo dice el feed
  if (feed.estado !== "ok") {
    return (
      <section className={styles.bloque} aria-labelledby="grupo-hoy">
        <div className={styles.bloqueCabecera}>
          <h2 id="grupo-hoy" className={styles.bloqueTitulo}>
            Hoy
          </h2>
        </div>
        <div className={styles.descanso}>
          <InvitacionACompartir
            titulo="Quien comparte, ve"
            texto="Las caras de quien ha entrenado hoy, sus entrenos y los rankings de la semana. Actívalo: tú también apareces."
            esMenor={feed.estado === "menor"}
          />
        </div>
      </section>
    );
  }

  const personas = personasDeHoy(items, hoy);
  return (
    <section className={styles.bloque} aria-labelledby="grupo-hoy">
      <div className={styles.bloqueCabecera}>
        <h2 id="grupo-hoy" className={styles.bloqueTitulo}>
          Hoy
        </h2>
        {personas.length > 0 ? <span className={styles.bloqueDato}>{fraseDeHoy(personas)}</span> : null}
      </div>
      {personas.length > 0 ? (
        <ul className={styles.filaHoy}>
          {personas.map((p) => (
            <li key={p.athleteId} className={styles.persona}>
              <button
                type="button"
                className={`pulsable ${styles.botonPersona}`}
                onClick={() => onPerfil(p.athleteId)}
                aria-label={`${p.esMio ? "Tú" : p.nombre}: ${deporteDe(p.deporte)?.etiqueta ?? "entreno"} hoy. ${p.esMio ? "Ver tu semana" : "Ver su semana"}`}
                aria-haspopup="dialog"
              >
                <Viaja nombre={nc.miembro(p.athleteId)}>
                  <AvatarDelMiembro nombre={p.nombre} deporte={p.deporte} tam={64} />
                </Viaja>
                <span className={styles.nombrePersona}>{p.esMio ? "Tú" : p.nombre}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className={styles.descanso}>
          <div className={styles.descansoFila} aria-hidden>
            <span className={styles.huecoVacio} />
            <span className={styles.huecoVacio} />
            <span className={styles.huecoVacio} />
          </div>
          <div>
            <p className={styles.descansoTitulo}>Hoy el grupo descansa</p>
            <p className={styles.descansoTexto}>Aún nadie ha compartido un entreno de hoy. El tuyo puede ser el primero.</p>
          </div>
          <Link href="/" className={`pulsable ${styles.botonPrincipal}`}>
            Ver mi entreno de hoy
          </Link>
        </div>
      )}
    </section>
  );
}

/* ───────────────────────────── El feed ───────────────────────────── */

function AhoraEnElGrupo({
  feed,
  items,
  hoy,
  hayMas,
  cargando,
  falloAlCargar,
  onCargarMas,
  onAbrir,
  onPerfil,
  onAplauso,
  onComentarios,
}: {
  feed: FeedDelGrupo;
  items: FilaFeed[];
  hoy: string;
  hayMas: boolean;
  cargando: boolean;
  falloAlCargar: boolean;
  onCargarMas: () => void;
  onAbrir: (f: FilaFeed) => void;
  onPerfil: (f: FilaFeed) => void;
  onAplauso: (f: FilaFeed) => (yo: boolean, n: number) => void;
  onComentarios: (f: FilaFeed) => void;
}) {
  if (feed.estado === "reciprocidad" || feed.estado === "menor") return null; // la invitación ya va en «Hoy»
  // Lo que llega con «Ver más entrenos» entra con el fundido común (`.aparecer`).
  const deInicio = feed.estado === "ok" ? feed.datos.length : 0;
  return (
    <section className={styles.bloque} aria-labelledby="grupo-feed">
      <div className={styles.bloqueCabecera}>
        <h2 id="grupo-feed" className={styles.bloqueTitulo}>
          Ahora en el grupo
        </h2>
      </div>
      {feed.estado === "fallo" ? (
        <LecturaFallida titulo="No se pudieron cargar los entrenos del grupo" />
      ) : items.length === 0 ? (
        <div className={styles.vacioFeed}>
          <p className={styles.descansoTitulo}>Aún no hay entrenos compartidos</p>
          <p className={styles.textoSuave}>Cuando alguien del grupo termine uno, saldrá aquí con sus cifras para aplaudirlo.</p>
        </div>
      ) : (
        <>
          <ul className={styles.feed}>
            {items.map((f, i) => (
              <EntradaDeTrazos como="li" key={claveDeItem(f)} className={styles.filaDelFeed} activa={i >= deInicio}>
                {f.item_tipo === "insignia" ? (
                  <TarjetaDeInsignia f={f} hoy={hoy} onAplauso={onAplauso(f)} onComentarios={() => onComentarios(f)} />
                ) : (
                  <TarjetaDeEntreno
                    f={f}
                    hoy={hoy}
                    onAbrir={() => onAbrir(f)}
                    onPerfil={() => onPerfil(f)}
                    onAplauso={onAplauso(f)}
                    onComentarios={() => onComentarios(f)}
                  />
                )}
              </EntradaDeTrazos>
            ))}
          </ul>
          {falloAlCargar ? (
            <p className={styles.textoSuave} role="alert">
              No se pudieron traer más entrenos. Comprueba tu conexión.
            </p>
          ) : null}
          {hayMas ? (
            <div className={styles.pieDeFeed}>
              <button type="button" className={`pulsable ${styles.botonSecundario}`} onClick={onCargarMas} disabled={cargando} aria-busy={cargando}>
                {cargando ? "Cargando…" : falloAlCargar ? "Reintentar" : "Ver más entrenos"}
              </button>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}

function tituloDe(f: FilaFeed): string {
  const d = deporteDe(f.deporte);
  return f.titulo?.trim() || d?.etiqueta || "Entreno";
}

function Cifras({ cifras, clase }: { cifras: Cifra[]; clase: string }) {
  if (cifras.length === 0) return null;
  return (
    <dl className={clase}>
      {cifras.map((c) => (
        <div key={c.etiqueta} className={clase === styles.cifras ? styles.cifra : styles.cifraDetalle}>
          <dt>{c.etiqueta}</dt>
          <dd>
            {c.valor}
            {c.unidad ? <span className={styles.unidad}>{c.unidad}</span> : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function TarjetaDeEntreno({
  f,
  hoy,
  onAbrir,
  onPerfil,
  onAplauso,
  onComentarios,
}: {
  f: FilaFeed;
  hoy: string;
  onAbrir: () => void;
  onPerfil: () => void;
  onAplauso: (yo: boolean, n: number) => void;
  onComentarios: () => void;
}) {
  const k = claveDeItem(f);
  const titulo = tituloDe(f);
  const cifras = cifrasDeEntreno(f);
  const quien = f.es_mio ? "Tú" : f.nombre;
  const d = deporteDe(f.deporte);
  return (
    <article className={styles.tarjeta} data-abrible aria-label={`${quien}: ${titulo}`}>
      <button type="button" className={styles.abrir} onClick={onAbrir} aria-label={`Abrir «${titulo}» de ${quien}. ${textoDeCifras(cifras)}`} />
      <div className={styles.tarjetaCuerpo}>
        <div className={styles.autor}>
          <button type="button" className={styles.botonAvatar} onClick={onPerfil} aria-label={f.es_mio ? "Ver tu semana" : `Ver la semana de ${quien}`} aria-haspopup="dialog">
            <Viaja nombre={nc.autor(k)}>
              <AvatarDelMiembro nombre={f.nombre} deporte={f.deporte} sobre="tarjeta" />
            </Viaja>
          </button>
          <div className={styles.autorTexto}>
            <p className={styles.autorNombre}>{quien}</p>
            <p className={styles.autorCuando}>
              {diaYFranja(f.dia, f.franja, hoy)}
              {d ? ` · ${d.etiqueta}` : ""}
            </p>
          </div>
        </div>
        <Compartido nombre={nc.titulo(k)}>
          <h3 className={styles.tituloEntreno}>{titulo}</h3>
        </Compartido>
        <Cifras cifras={cifras} clase={styles.cifras} />
        <div className={styles.acciones}>
          <Aplauso item={f} onCambio={onAplauso} />
          <BotonComentarios n={f.n_comentarios} onClick={onComentarios} />
        </div>
      </div>
    </article>
  );
}

function TarjetaDeInsignia({
  f,
  hoy,
  onAplauso,
  onComentarios,
}: {
  f: FilaFeed;
  hoy: string;
  onAplauso: (yo: boolean, n: number) => void;
  onComentarios: () => void;
}) {
  const titulo = tituloDeItemInsignia(f);
  const quien = f.es_mio ? "Tú" : f.nombre;
  return (
    <article className={styles.tarjeta} aria-label={`${quien} ${f.es_mio ? "ganaste" : "ganó"} «${titulo}»`}>
      <div className={styles.tarjetaCuerpo}>
        <div className={styles.insigniaFila}>
          {f.insignia_clave ? (
            <Insignia clave={f.insignia_clave} detalle={detalleDeInsignia(f.insignia_clave, f.insignia_periodo)} tamano="36" nombre={titulo} />
          ) : null}
          <div className={styles.autorTexto}>
            <p className={styles.autorNombre}>
              {quien} {f.es_mio ? "ganaste" : "ganó"} «{titulo}»
            </p>
            <p className={styles.autorCuando}>{diaYFranja(f.dia, f.franja, hoy)}</p>
          </div>
        </div>
        <div className={styles.acciones}>
          <Aplauso item={f} onCambio={onAplauso} />
          <BotonComentarios n={f.n_comentarios} onClick={onComentarios} />
        </div>
      </div>
    </article>
  );
}

/* ───────────────────────────── El entreno ───────────────────────────── */

function DetalleDelEntreno({
  f,
  hoy,
  onVolver,
  onAplauso,
  onComentarios,
  onPerfil,
}: {
  f: FilaFeed;
  hoy: string;
  onVolver: () => void;
  onAplauso: (yo: boolean, n: number) => void;
  onComentarios: () => void;
  onPerfil: () => void;
}) {
  const k = claveDeItem(f);
  const d = deporteDe(f.deporte);
  const quien = f.es_mio ? "Tú" : f.nombre;
  const casado = f.item_tipo === "sesion" && f.franja != null;
  return (
    <article className={styles.sub} aria-labelledby="grupo-detalle-titulo">
      <div className={styles.detalleArriba}>
        <button type="button" className={`pulsable ${styles.volver}`} onClick={onVolver}>
          <Icon name="atras" size={24} />
          Grupo
        </button>
        {d ? (
          <span className={styles.chipDeporte} style={{ "--barra": d.color ?? undefined } as CSSProperties}>
            {d.etiqueta}
          </span>
        ) : null}
      </div>
      <div className={styles.autor}>
        <button type="button" className={styles.botonAvatar} onClick={onPerfil} aria-label={f.es_mio ? "Ver tu semana" : `Ver la semana de ${quien}`} aria-haspopup="dialog">
          <Viaja nombre={nc.autor(k)}>
            <AvatarDelMiembro nombre={f.nombre} deporte={f.deporte} tam={52} />
          </Viaja>
        </button>
        <div className={styles.autorTexto}>
          <p className={styles.autorNombre}>{quien}</p>
          <p className={styles.autorCuando}>
            {diaYFranja(f.dia, f.franja, hoy)}
            {casado ? " · casado con su plan" : ""}
          </p>
        </div>
      </div>
      <Compartido nombre={nc.titulo(k)}>
        <h2 id="grupo-detalle-titulo" className={styles.tituloDetalle}>
          {tituloDe(f)}
        </h2>
      </Compartido>
      <Cifras cifras={cifrasDeEntreno(f)} clase={styles.cifrasDetalle} />
      <div className={styles.accionesDetalle}>
        <Aplauso item={f} onCambio={onAplauso} />
        <BotonComentarios n={f.n_comentarios} onClick={onComentarios} />
      </div>
    </article>
  );
}

/* ──────────────────────── La semana de un compañero ──────────────────────── */

/**
 * Lo que va DENTRO de la hoja: la semana de esa persona con lo que ya trae el
 * feed (sus entrenos, sus horas, sus días y sus insignias). Nada más: ni ruta
 * de perfil ni datos que el grupo no enseñara ya.
 */
function HojaDelMiembro({
  perfil: p,
  nombreCompartido,
  hoy,
  onAbrir,
}: {
  perfil: NonNullable<ReturnType<typeof perfilDesdeFeed>>;
  nombreCompartido: string;
  hoy: string;
  onAbrir: (f: FilaFeed) => void;
}) {
  const maximo = Math.max(1, ...p.semana.dias.map((x) => x.segundos));
  const alMenos = p.semana.completa ? "" : "al menos ";
  return (
    <>
      <header className={styles.hojaCabecera}>
        <ViajaALaHoja nombre={nombreCompartido}>
          <AvatarDelMiembro nombre={p.nombre} deporte={p.deporte} tam={64} />
        </ViajaALaHoja>
        <div>
          <SheetTitulo className={styles.hojaNombre}>{p.esMio ? "Tú" : p.nombre}</SheetTitulo>
          <p className={styles.perfilDeporte}>{deporteDe(p.deporte)?.etiqueta ?? "Triatlón"}</p>
        </div>
      </header>

      <dl className={styles.datos}>
        <div className={styles.dato}>
          <dt>{p.semana.entrenos === 1 ? "entreno esta semana" : "entrenos esta semana"}</dt>
          <dd>
            {alMenos ? <span className="sr-only">al menos </span> : null}
            {p.semana.entrenos}
          </dd>
        </div>
        <div className={styles.dato}>
          <dt>esta semana</dt>
          <dd>{horasYMinutos(p.semana.segundos)}</dd>
        </div>
      </dl>

      <section className={styles.bloque} aria-labelledby="grupo-perfil-semana">
        <div className={styles.bloqueCabecera}>
          <h3 id="grupo-perfil-semana" className={styles.bloqueTitulo}>
            {p.esMio ? "Tu semana" : "Su semana"}
          </h3>
        </div>
        <EntradaDeTrazos como="div" className={styles.semana} role="img" aria-label={p.semana.dias.map((x) => `${x.letra}: ${x.segundos > 0 ? horasYMinutos(x.segundos) : "nada"}`).join(", ")}>
          {p.semana.dias.map((x, i) => (
            <div key={x.dia} className={styles.diaSemana}>
              <span
                className={styles.barraDia}
                style={
                  {
                    height: `${Math.max(4, (x.segundos / maximo) * 100)}%`,
                    animationDelay: `${i * 35}ms`,
                    ...(x.segundos > 0 ? { "--barra": deporteDe(x.deporte)?.color ?? "#5b6b69" } : {}),
                  } as CSSProperties
                }
              />
              <span className={styles.letraDia} aria-hidden>
                {x.letra}
              </span>
            </div>
          ))}
        </EntradaDeTrazos>
      </section>
      <p className={styles.nota}>
        {p.semana.completa
          ? "Con lo que comparte en el grupo."
          : `Con los entrenos cargados: ${alMenos}esto. Baja en el feed para ver más.`}
      </p>

      {p.ultimos.length > 0 ? (
        <section className={styles.bloque} aria-labelledby="grupo-perfil-ultimos">
          <div className={styles.bloqueCabecera}>
            <h3 id="grupo-perfil-ultimos" className={styles.bloqueTitulo}>
              Últimos entrenos
            </h3>
          </div>
          <ul className={styles.lista}>
            {p.ultimos.map((f) => {
              const cifras = cifrasDeEntreno(f);
              return (
                <li key={claveDeItem(f)}>
                  <button type="button" className={`pulsable pulsable-fila ${styles.filaLista}`} onClick={() => onAbrir(f)}>
                    <span className={styles.puntoDeporte} style={{ "--barra": deporteDe(f.deporte)?.color ?? "#5b6b69" } as CSSProperties} aria-hidden />
                    <span className={styles.filaListaTexto}>
                      <span className={styles.filaListaTitulo}>{tituloDe(f)}</span>
                      <span className={styles.filaListaDetalle}>
                        {diaYFranja(f.dia, f.franja, hoy)}
                        {cifras[0] ? ` · ${cifras[0].valor}${cifras[0].unidad ? ` ${cifras[0].unidad}` : ""}` : ""}
                      </span>
                    </span>
                    <Icon name="atras" size={20} style={{ rotate: "180deg", color: "var(--color-fg-subtle)" }} />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {p.insignias.length > 0 ? (
        <section className={styles.bloque} aria-labelledby="grupo-perfil-insignias">
          <div className={styles.bloqueCabecera}>
            <h3 id="grupo-perfil-insignias" className={styles.bloqueTitulo}>
              Insignias recientes
            </h3>
          </div>
          <ul className={styles.lista}>
            {p.insignias.map((f) => (
              <li key={claveDeItem(f)} className={styles.filaLista}>
                {f.insignia_clave ? (
                  <Insignia clave={f.insignia_clave} detalle={detalleDeInsignia(f.insignia_clave, f.insignia_periodo)} tamano="36" nombre={tituloDeItemInsignia(f)} />
                ) : null}
                <span className={styles.filaListaTexto}>
                  <span className={styles.filaListaTitulo}>{tituloDeItemInsignia(f)}</span>
                  <span className={styles.filaListaDetalle}>{diaYFranja(f.dia, f.franja, hoy)}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {p.esMio ? null : <p className={styles.nota}>{nombreCorto(p.nombre)} ve lo mismo de ti: en el grupo, quien comparte, ve.</p>}
    </>
  );
}
