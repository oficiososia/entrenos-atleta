"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { EntradaDeTrazos } from "@/components/forma/entrada-de-trazos";
import { CabeceraGrande } from "@/components/layout/cabecera-grande";
import {
  startTransition,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as KeyboardEventDeReact,
  type PointerEvent as PointerEventDeReact,
  type ReactNode,
} from "react";
import {
  Activity,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Flag,
  Plus,
  TriangleAlert,
  Upload,
  Wind,
  X,
} from "lucide-react";

import {
  CambioDeContenido,
  Compartido,
  IR_AL_DETALLE,
  PERIODO_ANTERIOR,
  PERIODO_SIGUIENTE,
  nombreCompartido,
} from "@/components/layout/transiciones";
import { Icon } from "@/components/ui/icon";
import { sinMovimiento } from "@/components/ui/usar-lupa";
import { IconoDelTiempoVista } from "@/components/meteo/icono-del-tiempo";
import { lunesDe, sumarDias } from "@/lib/athlete/vista-del-calendario";
import { empiezaEnElBorde } from "@/lib/ui/gesto-horizontal";
import { aumento, ESPERA_DE_LA_LUPA } from "@/lib/ui/lupa";

import { textoDelDiaVacio, type Deporte, type DiaDeLaAgenda, type Marca, type PuntoDelDia, type SesionDeLaAgenda, type TiempoDeLaAgenda } from "./agenda";
import {
  hrefMesDeLaAgenda,
  hrefSemanaDeLaAgenda,
  mesAnterior,
  mesSiguiente,
  type ModoDeLaAgenda,
} from "./agenda-url";
import { diaDeLaSemana, diaDelMes, fechaCorta, nombreDelMes, titularDelDia } from "./fecha";
import type { PuntoDeLaPmc } from "@/components/forma/forma";
import { INICIALES, MONTH_NAMES } from "./labels";
import { FormaDelDia } from "./forma-del-dia";
import { hrefDeLaSesionSinHacer } from "@/lib/actividades/sin-hacer";
import { hrefDeLaFicha } from "@/lib/detalle-sesion/enlace";
import styles from "./agenda.module.css";

/**
 * agenda-del-mes.tsx — el Calendario del atleta en el móvil, dirección
 * «A · Agenda» del mockup del 23-dic-2026: UNA página que se desplaza, con el
 * mes arriba, el día elegido debajo y la forma al final, como TrainingPeaks y
 * con la base del Calendario de iOS.
 *
 *  · TÍTULO GRANDE que, al bajar, se encoge en una barra con blur que se queda
 *    con la fila L–D (la rejilla sigue legible debajo). Es una capa flotante:
 *    blur solo ahí, opaca con `prefers-reduced-transparency`.
 *  · LA REJILLA: un punto por sesión, del color del deporte, con la forma del
 *    estado (`agenda.ts`). Tocar un día lo elige y cambia la lista de debajo
 *    con un fundido. Mantener pulsado pasa la LUPA por la rejilla como el Dock
 *    y suelta en el día que queda debajo. Deslizar rápido a los lados (o las
 *    flechas, o el teclado) cambia de mes con su fundido.
 *  · MES ↔ SEMANA: el botón de filas o el asa de debajo de la rejilla. La fila
 *    de la semana viaja a su sitio y las demás se funden; debajo sale la
 *    semana (volumen, los siete días con el tiempo y «Descargar para mi
 *    reloj»), que pinta el servidor (`semana-de-la-agenda.tsx`).
 *  · ELEMENTO COMPARTIDO: cada sesión del día viaja a la cabecera de su ficha
 *    (`components/detalle-sesion/ficha-de-sesion.tsx`, mismo nombre).
 *
 * Elegir día o modo no pide nada al servidor: todo el mes llega de una vez y
 * la dirección se reescribe en el sitio (`?ym&dia`, `?vista=semana&sem`), así
 * que recargar o compartir deja lo mismo. Cambiar de mes sí navega.
 *
 * De 1200 px para arriba la rejilla se queda a la izquierda, con fichas en las
 * casillas, y el día y la forma van en una columna a la derecha (el CSS).
 */

export interface ObjetivoDeLaAgenda {
  nombre: string;
  fecha: string;
  dias: number;
  /** Es la carrera A; si no, la siguiente que viene. */
  objetivo: boolean;
}

const CURVA = "cubic-bezier(.32,.72,0,1)";

const COLOR: Record<Deporte, string> = {
  natacion: "var(--color-discipline-natacion)",
  ciclismo: "var(--color-discipline-ciclismo)",
  carrera: "var(--color-discipline-carrera)",
  fuerza: "var(--color-fg-muted)",
  otro: "var(--color-fg-muted)",
};

/* ───────────────────────────────────────────── Puntos de la casilla */

function FormaDelPunto({ marca }: { marca: Marca }) {
  if (marca === "hecho") return <circle cx="4" cy="4" r="3.5" fill="currentColor" />;
  if (marca === "plan") return <circle cx="4" cy="4" r="2.9" fill="none" stroke="currentColor" strokeWidth="1.4" />;
  if (marca === "sin-plan") return <rect x="0.6" y="0.6" width="6.8" height="6.8" rx="1.6" fill="currentColor" />;
  return (
    <>
      <circle cx="4" cy="4" r="2.9" fill="none" stroke="currentColor" strokeWidth="1.3" opacity="0.55" />
      <path d="M1.2 6.8 6.8 1.2" stroke="var(--color-danger-text)" strokeWidth="1.5" strokeLinecap="round" />
    </>
  );
}

function Punto({ p }: { p: PuntoDelDia }) {
  if (p.tipo === "encadenado") {
    return (
      <svg width="17" height="8" viewBox="0 0 17 8" aria-hidden className={styles.punto}>
        <path d="M7 4h3" stroke="var(--color-fg-subtle)" strokeWidth="1.4" strokeLinecap="round" />
        <g style={{ color: COLOR.ciclismo }}>
          <FormaDelPunto marca={p.marca} />
        </g>
        <g transform="translate(9 0)" style={{ color: COLOR.carrera }}>
          <FormaDelPunto marca={p.marca} />
        </g>
      </svg>
    );
  }
  return (
    <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden className={styles.punto} style={{ color: COLOR[p.deporte] }}>
      <FormaDelPunto marca={p.marca} />
    </svg>
  );
}

/* ───────────────────────────────────────────── La lista del día */

function IconoDelDeporte({ deporte, size = 21 }: { deporte: Deporte; size?: number }) {
  if (deporte === "otro") return <Activity size={size} strokeWidth={1.75} aria-hidden />;
  return <Icon name={deporte} size={size} aria-hidden />;
}

function IconoDeSesion({ s }: { s: SesionDeLaAgenda }) {
  if (s.tipo === "encadenado") {
    return (
      <span className={styles.sesIcono} data-encadenado="" data-hueco={s.hueco || undefined} aria-hidden>
        <span style={{ color: COLOR.ciclismo }}>
          <Icon name="ciclismo" size={17} />
        </span>
        <span style={{ color: COLOR.carrera }}>
          <Icon name="carrera" size={17} />
        </span>
      </span>
    );
  }
  return (
    <span
      className={styles.sesIcono}
      data-hueco={s.hueco || undefined}
      style={{ "--c": COLOR[s.deporte] } as CSSProperties}
      aria-hidden
    >
      <IconoDelDeporte deporte={s.deporte} />
    </span>
  );
}

const ICONO_DEL_ESTADO = {
  ok: Check,
  parcial: Check,
  fuera: TriangleAlert,
  mal: X,
  pendiente: Clock,
  "sin-plan": Plus,
  neutro: null,
} as const;

function ChipDeEstado({ estado }: { estado: SesionDeLaAgenda["estado"] }) {
  const I = ICONO_DEL_ESTADO[estado.tono];
  return (
    <span className={styles.chip} data-tono={estado.tono}>
      {I ? <I className={styles.chipIcono} aria-hidden /> : null}
      {estado.texto}
    </span>
  );
}

function Medidas({ s }: { s: SesionDeLaAgenda }) {
  if (s.medidas.length === 0 && !s.antetitulo) return null;
  return (
    <span className={styles.sesMeta}>
      {s.antetitulo ? <span>{s.antetitulo}</span> : null}
      {s.antetitulo && s.medidas.length > 0 ? <span aria-hidden> · </span> : null}
      {s.medidas.map((m, i) => (
        <span key={i} className={styles.medida}>
          {i > 0 ? <span aria-hidden>, </span> : null}
          {m.hecho ? <span className={styles.medidaHecha}>{m.hecho}</span> : null}
          {m.hecho && m.plan ? " de " : null}
          {m.plan ? <span>{m.plan}</span> : null}
        </span>
      ))}
    </span>
  );
}

function FilaDeSesion({ s, fecha }: { s: SesionDeLaAgenda; fecha: string }) {
  const cuerpo = (
    <span className={styles.sesCuerpo}>
      <IconoDeSesion s={s} />
      <span className={styles.sesTexto}>
        <span className={styles.sesTitulo}>{s.titulo}</span>
        <Medidas s={s} />
      </span>
    </span>
  );
  return (
    <li>
      {/* El día ENTERO precargado, como en «Hoy»: con el destino ya en caché se
       * pinta en el mismo commit y la sesión viaja a su tarjeta (`<Compartido>`);
       * sin precarga sale antes el esqueleto del detalle y no hay pareja. */}
      {/* `?sesion=`: la ficha abre la sesión que se pulsó, no la primera del día.
       * La que no consta que hiciera abre su pantalla («No realizado»), con la
       * misma pareja: su cabecera lleva el mismo nombre compartido. */}
      <Link
        href={s.sinHacer && s.compartido ? hrefDeLaSesionSinHacer(fecha, s.compartido) : hrefDeLaFicha(fecha, { sesion: s.compartido })}
        transitionTypes={IR_AL_DETALLE}
        prefetch
        className={styles.ses}
      >
        {s.compartido ? <Compartido nombre={nombreCompartido.sesion(s.compartido)}>{cuerpo}</Compartido> : cuerpo}
        <ChipDeEstado estado={s.estado} />
      </Link>
    </li>
  );
}

function TiempoDelDia({ t }: { t: TiempoDeLaAgenda }) {
  return (
    <span className={styles.tiempo} data-llueve={t.llueve || undefined}>
      <span className="sr-only">{t.dicho}</span>
      <span aria-hidden className={styles.tiempoVisible}>
        <IconoDelTiempoVista icono={t.icono} className={styles.tiempoIcono} />
        {t.max}°<span className={styles.tiempoSuave}>{t.min}°</span>
        {t.llueve && t.lluvia != null ? <span className={styles.tiempoSuave}>{t.lluvia} %</span> : null}
        {t.viento ? (
          <span className={styles.tiempoSuave}>
            <Wind className={styles.tiempoViento} />
            {t.viento} km/h
          </span>
        ) : null}
      </span>
    </span>
  );
}

/** Un día sin nada: hoy, «Sin plan para hoy» y subir lo que entrenes; si pasó, en pasado; si viene, «Aún sin plan». */
function DiaVacio({ fecha, hoy }: { fecha: string; hoy: string }) {
  const v = textoDelDiaVacio(fecha, hoy);
  return (
    <div className={`${styles.tarjeta} ${styles.vacioDia}`}>
      <span className={styles.sesIcono} data-hueco="" style={{ "--c": "var(--color-fg-subtle)" } as CSSProperties} aria-hidden>
        <Icon name="calendario" size={20} />
      </span>
      <p>
        <b>{v.titulo}</b>
        {v.texto}
      </p>
      {v.subir ? (
        // El mismo destino que el «+» de la cabecera.
        <Link href="/actividades?subir=1" className={styles.vacioSubir}>
          <Upload aria-hidden />
          Subir
        </Link>
      ) : null}
    </div>
  );
}

function DiaElegido({
  d,
  hoy,
  month,
  tiempo,
}: {
  d: DiaDeLaAgenda;
  hoy: string;
  month: number;
  tiempo: TiempoDeLaAgenda | undefined;
}) {
  const t = titularDelDia(d.fecha, month);
  const esHoy = d.fecha === hoy;
  const vacio = d.sesiones.length === 0 && d.carreras.length === 0;
  const idTitulo = useId();
  return (
    <section className={styles.dia} aria-labelledby={idTitulo}>
      <div className={styles.secCabecera}>
        <h2 id={idTitulo} className={styles.secTitulo}>
          {esHoy ? (
            <>
              <em>Hoy</em>, {t.texto.charAt(0).toLowerCase() + t.texto.slice(1)}
            </>
          ) : (
            t.texto
          )}
        </h2>
        {tiempo ? <TiempoDelDia t={tiempo} /> : null}
      </div>
      {vacio ? (
        <DiaVacio fecha={d.fecha} hoy={hoy} />
      ) : (
        <ul className={`${styles.tarjeta} ${styles.lista}`}>
          {d.carreras.map((c) => (
            <li key={c.nombre}>
              <Link href="/objetivos" className={styles.ses}>
                <span className={styles.sesCuerpo}>
                  <span className={styles.sesIcono} data-carrera="" aria-hidden>
                    <Flag size={20} strokeWidth={1.75} />
                  </span>
                  <span className={styles.sesTexto}>
                    <span className={styles.sesTitulo}>{c.nombre}</span>
                    {c.detalle ? <span className={styles.sesMeta}>{c.detalle}</span> : null}
                  </span>
                </span>
                <span className={styles.chip} data-tono="laton">
                  {c.prioridad === "A" ? "Objetivo" : `Carrera ${c.prioridad}`}
                </span>
              </Link>
            </li>
          ))}
          {d.sesiones.map((s) => (
            <FilaDeSesion key={s.clave} s={s} fecha={d.fecha} />
          ))}
        </ul>
      )}
      {d.reloj ? (
        <Link
          href={`/calendario/dia/${d.fecha}`}
          transitionTypes={IR_AL_DETALLE}
          className={styles.reloj}
          aria-label={`Descargar para mi reloj: abre el día, con el .FIT de cada sesión`}
        >
          <Download className={styles.relojIcono} aria-hidden />
          Descargar para mi reloj
        </Link>
      ) : null}
    </section>
  );
}

/* ───────────────────────────────────────────── La agenda */

export function AgendaDelMes({
  hoy,
  year,
  month,
  modoInicial,
  diaInicial,
  semanas,
  dias,
  tiempo,
  forma,
  formaHasta = null,
  objetivo,
  bloquesDeSemana,
  avisoDelMes,
}: {
  hoy: string;
  year: number;
  month: number;
  modoInicial: ModoDeLaAgenda;
  diaInicial: string;
  /** Los lunes de las semanas que tocan el mes. */
  semanas: string[];
  /** Cada casilla de la rejilla, ya escrita (`agenda.ts`). */
  dias: Record<string, DiaDeLaAgenda>;
  /** El tiempo de los días que caen en la previsión. */
  tiempo: Record<string, TiempoDeLaAgenda>;
  /** El PMC del rango; `null` = no se pudo leer. */
  forma: PuntoDeLaPmc[] | null;
  /** El último día con datos, si después puede faltar algo; `null` = la forma llega a hoy. */
  formaHasta?: string | null;
  objetivo: ObjetivoDeLaAgenda | null;
  /** La semana de cada lunes (volumen, días y reloj), pintada en el servidor. */
  bloquesDeSemana: Record<string, ReactNode>;
  /** «Sin entrenos en enero…» si el mes está vacío. */
  avisoDelMes: ReactNode;
}) {
  const router = useRouter();
  const [dia, setDia] = useState(diaInicial);
  const [modo, setModo] = useState<ModoDeLaAgenda>(modoInicial);
  const [compacta, setCompacta] = useState(false);

  const rejillaRef = useRef<HTMLDivElement>(null);
  const cuerpoRef = useRef<HTMLDivElement>(null);
  const cabeceraRef = useRef<HTMLDivElement>(null);
  const flip = useRef<{ lunes: string; top: number; hacia: ModoDeLaAgenda } | null>(null);
  const enfocar = useRef(false);
  /** Hacia dónde entra la fila al cambiar de semana en el modo semana. */
  const [entra, setEntra] = useState<1 | -1 | 0>(0);

  const ym = `${year}-${String(month).padStart(2, "0")}`;
  const lunesElegido = lunesDe(dia);
  const filas = modo === "semana" ? [lunesElegido] : semanas;
  // La casilla a la que llega el tabulador: la elegida o, si no se ve, el día 1.
  const enfocable = filas.some((l) => dia >= l && dia <= sumarDias(l, 6)) ? dia : `${year}-${String(month).padStart(2, "0")}-01`;
  const ultimoDia = sumarDias(semanas[semanas.length - 1], 6);
  const enRejilla = (f: string) => f >= semanas[0] && f <= ultimoDia;
  const prev = mesAnterior(year, month);
  const next = mesSiguiente(year, month);

  // Si llega otra dirección (el botón atrás, otro mes), manda la dirección.
  // Se ajusta al pintar (el patrón de React para «props que cambian»), no en
  // un efecto: así no hay un fotograma con el día viejo.
  const [origen, setOrigen] = useState({ diaInicial, modoInicial });
  if (origen.diaInicial !== diaInicial || origen.modoInicial !== modoInicial) {
    setOrigen({ diaInicial, modoInicial });
    setDia(diaInicial);
    setModo(modoInicial);
    setEntra(0);
  }

  function escribirDireccion(m: ModoDeLaAgenda, f: string) {
    const href = m === "semana" ? hrefSemanaDeLaAgenda(f) : `/calendario?ym=${ym}&dia=${f}`;
    window.history.replaceState(window.history.state, "", href);
  }

  function elegir(f: string, opciones: { foco?: boolean } = {}) {
    if (!dias[f]) return;
    if (opciones.foco) enfocar.current = true;
    setEntra(modo === "semana" && lunesDe(f) !== lunesElegido ? (f > dia ? 1 : -1) : 0);
    startTransition(() => setDia(f));
    escribirDireccion(modo, f);
  }

  // El foco sigue al día elegido con el teclado.
  useEffect(() => {
    if (!enfocar.current) return;
    enfocar.current = false;
    rejillaRef.current?.querySelector<HTMLElement>(`[data-f="${dia}"]`)?.focus();
  }, [dia]);

  /* ── La barra compacta (la de la agenda, pegada a la fila L–D) aparece cuando
   * la cabecera entera sale por arriba: lo dice la cabecera compartida. */

  /* ── Cambiar de periodo: el mes navega; la semana, dentro del mes, no. */
  function irAPeriodo(dir: 1 | -1) {
    const tipos = dir > 0 ? PERIODO_SIGUIENTE : PERIODO_ANTERIOR;
    if (modo === "semana") {
      const destino = sumarDias(dia, 7 * dir);
      if (enRejilla(destino) && dias[destino]) {
        elegir(destino);
        return;
      }
      router.push(hrefSemanaDeLaAgenda(destino), { scroll: false, transitionTypes: tipos });
      return;
    }
    const m = dir > 0 ? next : prev;
    router.push(hrefMesDeLaAgenda(m.year, m.month), { scroll: false, transitionTypes: tipos });
  }

  /* ── Mes ↔ semana: la fila viaja a su sitio y las demás se funden (FLIP). */
  function cambiarModo(nuevo?: ModoDeLaAgenda) {
    const destino = nuevo ?? (modo === "mes" ? "semana" : "mes");
    if (destino === modo) return;
    const contenedor = rejillaRef.current;
    const fila = contenedor?.querySelector<HTMLElement>(`[data-lunes="${lunesElegido}"]`) ?? null;
    const quieto = sinMovimiento();
    const aplicar = () => {
      flip.current = fila && !quieto ? { lunes: lunesElegido, top: fila.getBoundingClientRect().top, hacia: destino } : null;
      setModo(destino);
      escribirDireccion(destino, dia);
    };
    if (destino === "semana" && fila && contenedor && !quieto) {
      const otras = Array.from(contenedor.querySelectorAll<HTMLElement>("[data-lunes]")).filter((f) => f !== fila);
      const animaciones = otras.map((o) =>
        o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: "ease-out", fill: "forwards" }),
      );
      Promise.all(animaciones.map((a) => a.finished)).then(aplicar, aplicar);
    } else {
      aplicar();
    }
  }

  useLayoutEffect(() => {
    const f = flip.current;
    if (!f) return;
    flip.current = null;
    const contenedor = rejillaRef.current;
    const fila = contenedor?.querySelector<HTMLElement>(`[data-lunes="${f.lunes}"]`);
    if (!contenedor || !fila) return;
    const dy = f.top - fila.getBoundingClientRect().top;
    fila.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 420, easing: CURVA });
    if (f.hacia === "mes") {
      contenedor.querySelectorAll<HTMLElement>("[data-lunes]").forEach((o) => {
        if (o !== fila) o.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 140, easing: "ease-out", fill: "backwards" });
      });
    }
    cuerpoRef.current?.animate(
      [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }],
      { duration: 320, delay: 80, easing: CURVA, fill: "backwards" },
    );
  }, [modo]);

  /* ── Gestos en la rejilla: toque, lupa al mantener y deslizar, y barrido. */
  const gesto = useRef<{
    x: number;
    y: number;
    t: number;
    id: number;
    modo: "toque" | "lupa" | "barrido" | "nada";
    timer: number;
    /** Empezó pegado al borde: ese gesto es del navegador (atrás), no del barrido. */
    borde: boolean;
    sobre: HTMLElement | null;
  } | null>(null);

  /** Cuándo se soltó el último gesto: el `click` que lo sigue no vuelve a elegir. */
  const soltadoEn = useRef(-Infinity);

  const celdas = () => Array.from(rejillaRef.current?.querySelectorAll<HTMLElement>("[data-f]") ?? []);

  function lupa(x: number, y: number): HTMLElement | null {
    let mejor: HTMLElement | null = null;
    let dmin = Infinity;
    for (const c of celdas()) {
      const r = c.getBoundingClientRect();
      const d = Math.hypot(r.left + r.width / 2 - x, (r.top + 22 - y) * 1.3);
      c.style.setProperty("--z", aumento(d, { radio: 64, maximo: 0.42 }).toFixed(3));
      if (d < dmin) {
        dmin = d;
        mejor = c;
      }
    }
    return mejor;
  }

  function soltarLupa() {
    for (const c of celdas()) c.style.removeProperty("--z");
  }

  function alPulsar(e: PointerEventDeReact<HTMLDivElement>) {
    if (e.button > 0) return;
    const wrap = e.currentTarget;
    const id = e.pointerId;
    const g = {
      x: e.clientX,
      y: e.clientY,
      t: e.timeStamp,
      id,
      modo: "toque" as const,
      timer: 0,
      borde: e.pointerType !== "mouse" && empiezaEnElBorde(e.clientX, window.innerWidth),
      sobre: null,
    };
    gesto.current = g;
    if (sinMovimiento()) return;
    g.timer = window.setTimeout(() => {
      const actual = gesto.current;
      if (actual && actual.modo === "toque") {
        actual.modo = "lupa";
        try {
          wrap.setPointerCapture(id);
        } catch {
          /* el puntero ya se fue */
        }
        actual.sobre = lupa(actual.x, actual.y);
      }
    }, ESPERA_DE_LA_LUPA);
    // Con ratón, la lupa sale al momento sobre la casilla pulsada.
    if (e.pointerType === "mouse") lupa(e.clientX, e.clientY);
  }

  function alMover(e: PointerEventDeReact<HTMLDivElement>) {
    const g = gesto.current;
    if (!g) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (g.modo === "toque" && g.borde && Math.abs(dx) > 10) {
      window.clearTimeout(g.timer);
      g.modo = "nada";
      soltarLupa();
    } else if (g.modo === "toque" && Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.2 && e.timeStamp - g.t < ESPERA_DE_LA_LUPA) {
      g.modo = "barrido";
      window.clearTimeout(g.timer);
      soltarLupa();
    } else if (g.modo === "toque" && Math.abs(dy) > 10) {
      window.clearTimeout(g.timer);
      g.modo = "nada";
      soltarLupa();
    }
    if (g.modo === "lupa") g.sobre = lupa(e.clientX, e.clientY);
    if (g.modo === "barrido" && rejillaRef.current) {
      rejillaRef.current.style.transform = `translateX(${dx * 0.35}px)`;
      rejillaRef.current.style.opacity = String(1 - Math.min(0.5, Math.abs(dx) / 400));
    }
  }

  function alSoltar(e: PointerEventDeReact<HTMLDivElement>) {
    const g = gesto.current;
    if (!g) return;
    gesto.current = null;
    window.clearTimeout(g.timer);
    // El clic que sigue a este soltar ya está atendido (o era un barrido).
    soltadoEn.current = e.timeStamp;
    const dx = e.clientX - g.x;
    if (g.modo === "barrido") {
      if (rejillaRef.current) {
        rejillaRef.current.style.transform = "";
        rejillaRef.current.style.opacity = "";
      }
      if (Math.abs(dx) > 50 && e.type !== "pointercancel") irAPeriodo(dx < 0 ? 1 : -1);
      return;
    }
    if (g.modo === "lupa" || g.modo === "toque") {
      const c =
        g.modo === "lupa"
          ? (g.sobre ?? lupa(e.clientX, e.clientY))
          : (e.target as HTMLElement).closest<HTMLElement>("[data-f]");
      soltarLupa();
      if (c && e.type !== "pointercancel") {
        const n = c.querySelector<HTMLElement>("[data-numero]");
        if (n && !sinMovimiento()) {
          n.animate([{ transform: "scale(1.28)" }, { transform: "scale(1)" }], { duration: 420, easing: CURVA });
        }
        const f = c.dataset.f;
        if (f) elegir(f);
      }
      return;
    }
    soltarLupa();
  }

  // Con la lupa puesta, el dedo no desplaza la página (el resto del tiempo, sí).
  useEffect(() => {
    const el = rejillaRef.current?.parentElement;
    if (!el) return;
    const frenar = (ev: TouchEvent) => {
      if (gesto.current?.modo === "lupa" || gesto.current?.modo === "barrido") ev.preventDefault();
    };
    el.addEventListener("touchmove", frenar, { passive: false });
    return () => el.removeEventListener("touchmove", frenar);
  }, []);

  function alTeclear(e: KeyboardEventDeReact<HTMLButtonElement>, f: string) {
    if (e.key === "PageUp" || e.key === "PageDown") {
      e.preventDefault();
      irAPeriodo(e.key === "PageDown" ? 1 : -1);
      return;
    }
    const enLaSemana = diaDeLaSemana(f);
    const paso = (
      { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -enLaSemana, End: 6 - enLaSemana } as Record<string, number>
    )[e.key];
    if (paso == null) return;
    e.preventDefault();
    const destino = sumarDias(f, paso);
    if (dias[destino] && (modo === "mes" || lunesDe(destino) === lunesElegido)) elegir(destino, { foco: true });
  }

  /* ── El asa: tocar cambia de modo; arrastrar hacia arriba, semana; hacia abajo, mes. */
  const asa = useRef<{ y: number } | null>(null);

  function irAHoy() {
    if (enRejilla(hoy)) {
      elegir(hoy);
      cabeceraRef.current?.scrollIntoView({ behavior: sinMovimiento() ? "auto" : "smooth", block: "start" });
    }
  }

  const diaActual = dias[dia];
  const mesTitulo = nombreDelMes(month);
  const objetivoEnRejilla = objetivo ? enRejilla(objetivo.fecha) : false;

  // «Hoy» solo cuando hace falta: otro mes a la vista u otro día elegido.
  const verHoy = dia !== hoy || !hoy.startsWith(ym);
  const botonHoy = !verHoy ? null : enRejilla(hoy) ? (
    <button type="button" className={styles.botonTexto} onClick={irAHoy}>
      Hoy
    </button>
  ) : (
    <Link href="/calendario" className={styles.botonTexto} transitionTypes={hoy < semanas[0] ? PERIODO_ANTERIOR : PERIODO_SIGUIENTE}>
      Hoy
    </Link>
  );
  // «+»: lo que se puede añadir hoy desde aquí, subir una actividad (.FIT).
  const botonMas = (
    <Link href="/actividades?subir=1" className={styles.botonIcono} aria-label="Subir actividad" title="Subir actividad">
      <Plus aria-hidden />
    </Link>
  );
  let sesionesDelMes = 0;
  for (const [f, d] of Object.entries(dias)) if (f.startsWith(ym)) sesionesDelMes += d.sesiones.length;
  const etiquetaPeriodo =
    modo === "semana"
      ? { anterior: "Semana anterior", siguiente: "Semana siguiente" }
      : { anterior: `Mes anterior: ${MONTH_NAMES[prev.month - 1]}`, siguiente: `Mes siguiente: ${MONTH_NAMES[next.month - 1]}` };

  return (
    <div className={styles.agenda} data-modo={modo}>
      <div ref={cabeceraRef} className={styles.cabecera}>
        <CabeceraGrande
          titulo={mesTitulo}
          // «Hoy» junto a las flechas aprieta la fila: un mes largo baja a 28.
          largoDelTitulo={verHoy ? (month === 9 || month === 11 ? 2 : month === 12 ? 1 : undefined) : undefined}
          plegarCon="cabecera"
          conBarra={false}
          alPlegarse={setCompacta}
          subtitulo={
            <span className={styles.cifras}>
              {year}
              {sesionesDelMes > 0 ? ` · ${sesionesDelMes} ${sesionesDelMes === 1 ? "sesión" : "sesiones"}` : ""}
            </span>
          }
          acciones={
            <div className={styles.acciones} data-con-hoy={verHoy || undefined}>
              {botonHoy}
              <div className={styles.flechas} role="group" aria-label={modo === "semana" ? "Cambiar de semana" : "Cambiar de mes"}>
                <button type="button" className={styles.botonIcono} aria-label={etiquetaPeriodo.anterior} onClick={() => irAPeriodo(-1)}>
                  <ChevronLeft aria-hidden />
                </button>
                <button type="button" className={styles.botonIcono} aria-label={etiquetaPeriodo.siguiente} onClick={() => irAPeriodo(1)}>
                  <ChevronRight aria-hidden />
                </button>
              </div>
              {botonMas}
            </div>
          }
        >
          {objetivo ? (
            objetivoEnRejilla ? (
              <button type="button" className={`diana ${styles.objetivo}`} onClick={() => elegir(objetivo.fecha)}>
                <Flag className={styles.objetivoIcono} aria-hidden />
                <TextoDelObjetivo o={objetivo} />
                <ChevronRight className={styles.objetivoFlecha} aria-hidden />
              </button>
            ) : (
              <Link href={`/calendario?ym=${objetivo.fecha.slice(0, 7)}&dia=${objetivo.fecha}`} className={`diana ${styles.objetivo}`}>
                <Flag className={styles.objetivoIcono} aria-hidden />
                <TextoDelObjetivo o={objetivo} />
                <ChevronRight className={styles.objetivoFlecha} aria-hidden />
              </Link>
            )
          ) : (
            // Sin carrera objetivo, la misma fila: dónde ponerla. Así el esqueleto
            // (que no sabe si la hay) siempre acierta el alto y nada salta.
            <Link href="/objetivos" className={`diana ${styles.objetivo}`} data-tono="neutro">
              <Flag className={styles.objetivoIcono} aria-hidden />
              <span>Añade tu carrera objetivo</span>
              <ChevronRight className={styles.objetivoFlecha} aria-hidden />
            </Link>
          )}
          <div className={styles.centinela} aria-hidden />
        </CabeceraGrande>
      </div>

      <div className={styles.pegajosa}>
        <div className={styles.compacta} data-ver={compacta || undefined} inert={!compacta} aria-hidden={!compacta}>
          <span className={styles.compactaLado}>{botonHoy}</span>
          <span className={styles.compactaTitulo}>
            {mesTitulo} {year}
          </span>
          {botonMas}
        </div>
        <div className={styles.semhdr} aria-hidden>
          {INICIALES.map((l, i) => (
            <span key={l} data-finde={i > 4 || undefined}>
              {l}
            </span>
          ))}
        </div>
      </div>

      <div
        className={styles.rejillaWrap}
        onPointerDown={alPulsar}
        onPointerMove={alMover}
        onPointerUp={alSoltar}
        onPointerCancel={alSoltar}
      >
        <div
          ref={rejillaRef}
          className={styles.rejilla}
          role="group"
          aria-label={modo === "semana" ? `Semana del ${fechaCorta(lunesElegido)}` : `${mesTitulo} de ${year}`}
        >
          {filas.map((lunes) => (
            <EntradaDeTrazos
              como="div"
              key={lunes}
              className={styles.fila}
              activa={modo === "semana" && entra !== 0}
              data-lunes={lunes}
              data-tour={lunes === lunesDe(hoy) ? "calendario-semana-actual" : undefined}
              data-entra={modo === "semana" && entra !== 0 ? entra : undefined}
            >
              {Array.from({ length: 7 }, (_, i) => {
                const f = sumarDias(lunes, i);
                const d = dias[f];
                const fuera = !f.startsWith(ym);
                const n = diaDelMes(f);
                return (
                  <button
                    key={f}
                    type="button"
                    className={styles.celda}
                    data-f={f}
                    data-fuera={(fuera && modo === "mes") || undefined}
                    data-hoy={f === hoy || undefined}
                    data-finde={diaDeLaSemana(f) > 4 || undefined}
                    data-carrera={(d?.carreras.length ?? 0) > 0 || undefined}
                    data-elegido={f === dia || undefined}
                    aria-label={`${d?.etiqueta ?? fechaCorta(f)}${f === dia ? ", elegido" : ""}`}
                    aria-current={f === hoy ? "date" : undefined}
                    tabIndex={f === enfocable ? 0 : -1}
                    onClick={(e) => {
                      // El dedo y el ratón ya eligieron al soltar (`alSoltar`, con la lupa);
                      // cualquier otro clic (teclado, lector, acceso por botones) elige aquí.
                      if (e.timeStamp - soltadoEn.current < 600) return;
                      elegir(f);
                    }}
                    onKeyDown={(e) => alTeclear(e, f)}
                  >
                    <span className={styles.numero} data-numero="">
                      {fuera && n === 1 ? <small>{MONTH_NAMES[Number(f.slice(5, 7)) - 1].slice(0, 3)}</small> : null}
                      {n}
                    </span>
                    {d ? (
                      <>
                        <span className={styles.puntos} aria-hidden>
                          {d.carreras.length > 0 ? <Flag className={styles.bandera} strokeWidth={2.6} /> : null}
                          {d.puntos.map((p) => (
                            <Punto key={p.clave} p={p} />
                          ))}
                          {d.mas ? <span className={styles.mas}>+</span> : null}
                        </span>
                        <span className={styles.fichas} aria-hidden>
                          {d.carreras.map((c) => (
                            <span key={c.nombre} className={styles.ficha} data-carrera="">
                              {c.nombre}
                            </span>
                          ))}
                          {d.sesiones.slice(0, 3).map((s) => (
                            <span
                              key={s.clave}
                              className={styles.ficha}
                              data-hueco={s.hueco || undefined}
                              style={{ "--c": COLOR[s.deporte] } as CSSProperties}
                            >
                              {s.titulo}
                            </span>
                          ))}
                          {d.sesiones.length > 3 ? <span className={styles.fichaMas}>+{d.sesiones.length - 3}</span> : null}
                        </span>
                      </>
                    ) : null}
                  </button>
                );
              })}
            </EntradaDeTrazos>
          ))}
        </div>
      </div>

      <div className={styles.asa}>
        <button
          type="button"
          aria-label="Ver solo la semana"
          aria-pressed={modo === "semana"}
          onPointerDown={(e) => {
            asa.current = { y: e.clientY };
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              /* el puntero ya se fue */
            }
          }}
          onPointerCancel={() => {
            asa.current = null;
          }}
          onPointerUp={(e) => {
            const a = asa.current;
            asa.current = null;
            if (!a) return;
            soltadoEn.current = e.timeStamp;
            const dy = e.clientY - a.y;
            if (dy < -24) cambiarModo("semana");
            else if (dy > 24) cambiarModo("mes");
            else cambiarModo();
          }}
          onClick={(e) => {
            if (e.timeStamp - soltadoEn.current < 600) return;
            cambiarModo();
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowUp") {
              e.preventDefault();
              cambiarModo("semana");
            }
            if (e.key === "ArrowDown") {
              e.preventDefault();
              cambiarModo("mes");
            }
          }}
        >
          <i aria-hidden />
        </button>
      </div>

      <div ref={cuerpoRef} className={styles.cuerpo}>
        {modo === "semana" ? (
          <div className={styles.bloqueSemana}>{bloquesDeSemana[lunesElegido] ?? null}</div>
        ) : diaActual ? (
          <CambioDeContenido clave={dia} nombre="agenda-dia">
            <div>
              <DiaElegido d={diaActual} hoy={hoy} month={month} tiempo={tiempo[dia]} />
            </div>
          </CambioDeContenido>
        ) : null}
        {modo === "mes" && avisoDelMes ? <div className={styles.aviso}>{avisoDelMes}</div> : null}
        <FormaDelDia serie={forma} dia={dia} hoy={hoy} sinDatosDesde={formaHasta} />
      </div>
    </div>
  );
}

function TextoDelObjetivo({ o }: { o: ObjetivoDeLaAgenda }) {
  const cuando = o.dias === 0 ? "hoy" : o.dias === 1 ? "mañana" : `en ${o.dias} días`;
  return (
    <span>
      {o.nombre}, {cuando}
      {o.objetivo ? <span className="sr-only"> (carrera objetivo)</span> : null}
    </span>
  );
}
