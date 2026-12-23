"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, PartyPopper, Watch } from "lucide-react";
import { Icon } from "@/components/ui/icon";

import { buttonClassName } from "@/components/ui/button-clases";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  ETIQUETA_ESTADO,
  estadoDeServicios,
  indicePasoActual,
  parsearMarcados,
  pasosDeIntegraciones,
  type EntradaIntegraciones,
  type EstadoServicio,
  type Paso,
  type PasoId,
  type Servicio,
} from "@/lib/integraciones/pasos";
import { avisoDeComprobar, type AvisoComprobar } from "@/lib/intervals-icu/reloj-del-atleta";
import { comprobarMiReloj } from "@/lib/intervals-icu/reloj-del-atleta-actions";
import { avisoDeEmparejar, type AvisoEmparejar } from "@/lib/intervals-icu/emparejar-con-entrenador";
import { emparejarConMiEntrenador } from "@/lib/intervals-icu/emparejar-con-entrenador-actions";

import k from "@/components/cuenta/ajustes.module.css";
import v from "@/components/cuenta/subpantallas.module.css";
import {
  CLASE_FILA,
  CLASE_LISTA,
  CLASE_ROTULO,
  ContenidoDeFila,
  FilaDeAjustesEsqueleto,
  GrupoDeAjustes,
  GruposDeAjustes,
  piezasDeFila as f,
} from "@/components/cuenta/lista-de-ajustes";

import styles from "./asistente.module.css";
import { TutorialDelPaso } from "./tutorial";

/**
 * El asistente de «Integraciones»: un paso por pantalla, con un círculo por
 * paso arriba, una frase que dice qué va a ver al otro lado y qué pulsar, y un
 * botón grande que le lleva a la página exacta. Lo pidió el entrenador el
 * 24-oct: «que abra la página diciendo "ahora entrarás a esta página y tienes
 * que hacer esto", y pulsen el botón y les lleve».
 *
 * AL VOLVER A LA APP sigue en el siguiente paso:
 *  - El OAuth de intervals.icu vuelve solo (callback a esta ruta) y el paso
 *    queda detectado.
 *  - Lo que pasa DENTRO de intervals.icu no se puede ver sin permiso: al volver
 *    (`visibilitychange`) se refresca lo detectable y, si sigue sin poderse
 *    saber, el botón grande pasa a ser «Ya lo he hecho».
 *
 * EL ENVÍO AL RELOJ SE COMPRUEBA (24-oct): su «Ya lo he activado» no se apunta
 * sin más, se le pregunta a intervals.icu (`comprobarMiReloj`). Si su Garmin
 * sigue enlazado solo para actividades, se le dice y el paso sigue pendiente;
 * si no se puede comprobar todavía (sin entrenador que le lea), se apunta.
 *
 * Y «AÑADE A TU ENTRENADOR» EMPAREJA EN EL ACTO (25-oct): su «Ya lo he hecho»
 * le pide a la app del entrenador que le busque en su lista de intervals.icu y
 * le enlace (`emparejarConMiEntrenador`). Si todavía no está (no ha mandado la
 * solicitud o no se la han aceptado), se le dice y el paso sigue pendiente con
 * «Comprobar de nuevo».
 *
 * Lo marcado a mano se guarda en el navegador (es comodidad, no verdad): el
 * estado de cada servicio sale SIEMPRE de lo detectado (`estadoDeServicios`).
 * La lógica vive pura en `lib/integraciones/pasos.ts`, con sus tests.
 *
 * CADA PASO LLEVA SU AYUDA (`tutorial.tsx`): la captura real de la pantalla
 * de fuera si la hay, y si no, una línea de texto.
 *
 * CON LA BASE DE iPHONE (23-dic-2026) son tres grupos lisos, como el resto de
 * Ajustes (`components/cuenta/lista-de-ajustes.tsx`):
 *  · «Paso 2 de 4»: la tarjeta del paso de ahora (su título en letra de
 *    sistema, la frase, la ayuda, el botón principal compartido y, al pie,
 *    las acciones menores como texto en la tinta del acento).
 *  · «Todos los pasos»: una fila por paso, con su número (o su marca si está
 *    hecho) y «Ahora» o «Hecho» a la derecha; tocarla lleva a ese paso. Eran
 *    cuatro círculos sueltos encima de la tarjeta.
 *  · «Tus conexiones»: la fila de intervals.icu con su estado en un chip de
 *    radio 8, «Ver pasos» como fila de acción y el detalle en el pie.
 */

/**
 * Los dos botones grandes de cada paso, los compartidos (`button-clases.ts`).
 * El principal es LA acción principal (`<Button variant="oro" size="lg">`, por
 * su clase); el secundario, perfilado con la misma forma (`size: "grande"`)
 * para que la pareja case.
 */
const PRINCIPAL = buttonClassName({ variant: "oro", size: "lg" });
const SECUNDARIO = buttonClassName({ variant: "outline", size: "grande" });

const CLAVE = (athleteId: string) => `integraciones:v1:${athleteId}`;

interface Guardado {
  marcados: PasoId[];
  abiertos: PasoId[];
}

function leer(athleteId: string): {
  marcados: Set<PasoId>;
  abiertos: Set<PasoId>;
} {
  try {
    const raw = window.localStorage.getItem(CLAVE(athleteId));
    if (!raw) return { marcados: new Set(), abiertos: new Set() };
    const v = JSON.parse(raw) as Partial<Guardado>;
    return {
      marcados: parsearMarcados(JSON.stringify(v.marcados ?? [])),
      abiertos: parsearMarcados(JSON.stringify(v.abiertos ?? [])),
    };
  } catch {
    return { marcados: new Set(), abiertos: new Set() };
  }
}

function guardar(
  athleteId: string,
  marcados: Set<PasoId>,
  abiertos: Set<PasoId>,
) {
  try {
    const v: Guardado = { marcados: [...marcados], abiertos: [...abiertos] };
    window.localStorage.setItem(CLAVE(athleteId), JSON.stringify(v));
  } catch {
    // Modo privado o almacenamiento bloqueado: el asistente sigue funcionando,
    // solo que no recuerda los «Ya lo he hecho» entre visitas.
  }
}

export interface AsistenteIntegracionesProps {
  athleteId: string;
  entrada: Omit<EntradaIntegraciones, "marcados">;
  /** Detalle de la fila de intervals.icu cuando el entrenador ya le tiene. */
  icuAthleteId: string | null;
  /** Avisos de vuelta (intervals.icu `?icu=`), ya pintados. */
  avisos?: React.ReactNode;
  /** El paso con el que abre (`?paso=`); `null` = el primero pendiente. */
  pasoInicial?: PasoId | null;
}

const sinSuscripcion = () => () => {};

/**
 * Solo en el cliente: lo marcado vive en el navegador, y pintar en el servidor
 * el paso 1 para saltar al 3 al hidratar sería un parpadeo en cada visita.
 */
export function AsistenteIntegraciones(props: AsistenteIntegracionesProps) {
  const enCliente = useSyncExternalStore(
    sinSuscripcion,
    () => true,
    () => false,
  );
  if (!enCliente) {
    // La misma forma que lo que llega: el paso, la lista de pasos (cuántos son
    // no depende de lo marcado) y las conexiones.
    const cuantos = pasosDeIntegraciones({ ...props.entrada, marcados: new Set() }).length;
    return (
      <GruposDeAjustes>
        <div aria-busy="true" className="contents">
          {props.avisos ? <div className="pt-4 empty:hidden">{props.avisos}</div> : null}
          <section className="min-w-0">
            <div className={cn(CLASE_ROTULO, "flex h-[43px] items-center")} aria-hidden>
              <Skeleton className="h-[11px] w-24" />
            </div>
            <div className={cn(CLASE_LISTA, "h-72 p-4")} aria-hidden>
              <Skeleton className="h-3 w-24" />
              <Skeleton className="mt-4 h-5 w-3/5" />
              <Skeleton className="mt-4 h-3 w-full" />
              <Skeleton className="mt-2 h-3 w-4/5" />
              <Skeleton className="mt-6 h-12 w-full rounded-[var(--radio-boton)]" />
            </div>
          </section>
          <GrupoDeAjustes id="asistente-pasos-cargando" titulo="Todos los pasos">
            {Array.from({ length: cuantos }, (_, i) => (
              <FilaDeAjustesEsqueleto key={i} ancho={i % 2 ? "62%" : "48%"} conValor={false} />
            ))}
          </GrupoDeAjustes>
          <GrupoDeAjustes id="asistente-conexiones-cargando" titulo="Tus conexiones">
            <FilaDeAjustesEsqueleto ancho="34%" />
          </GrupoDeAjustes>
        </div>
      </GruposDeAjustes>
    );
  }
  return <Asistente {...props} />;
}

function Asistente({
  athleteId,
  entrada,
  icuAthleteId,
  avisos,
  pasoInicial = null,
}: AsistenteIntegracionesProps) {
  const router = useRouter();
  const [inicial] = useState(() => leer(athleteId));
  const [marcados, setMarcados] = useState<Set<PasoId>>(inicial.marcados);
  const [abiertos, setAbiertos] = useState<Set<PasoId>>(inicial.abiertos);
  /** `null` = seguir el primer paso pendiente; un número = el atleta navegó. */
  const [vista, setVista] = useState<number | null>(() => {
    if (!pasoInicial) return null;
    const i = pasosDeIntegraciones({ ...entrada, marcados: inicial.marcados }).findIndex((p) => p.id === pasoInicial);
    return i >= 0 ? i : null;
  });
  const [dir, setDir] = useState<"adelante" | "atras">("adelante");
  const [comprobando, empezarComprobar] = useTransition();
  const [avisoReloj, setAvisoReloj] = useState<AvisoComprobar | null>(null);
  const [avisoEntrenador, setAvisoEntrenador] = useState<AvisoEmparejar | null>(null);

  // Al volver de intervals.icu a la app: refrescar lo detectable.
  useEffect(() => {
    const alVolver = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => document.removeEventListener("visibilitychange", alVolver);
  }, [router]);

  const pasos = useMemo(
    () => pasosDeIntegraciones({ ...entrada, marcados }),
    [entrada, marcados],
  );
  const actual = indicePasoActual(pasos);
  const indice = Math.min(vista ?? actual, pasos.length);
  const paso: Paso | undefined = pasos[indice];
  const estados = estadoDeServicios({ ...entrada, marcados });

  const persistir = useCallback(
    (m: Set<PasoId>, a: Set<PasoId>) => {
      setMarcados(m);
      setAbiertos(a);
      guardar(athleteId, m, a);
    },
    [athleteId],
  );

  function irA(i: number) {
    setDir(i < indice ? "atras" : "adelante");
    setVista(i);
  }

  function marcar(id: PasoId) {
    if (id === "icu-subir") return comprobarYMarcar(id);
    if (id === "icu-entrenador") return emparejarYMarcar(id);
    apuntar(id);
  }

  /** «Añade a tu entrenador»: se le empareja en el acto, si su entrenador ya le tiene. */
  function emparejarYMarcar(id: PasoId) {
    setAvisoEntrenador(null);
    empezarComprobar(async () => {
      const r = await emparejarConMiEntrenador().catch(() => ({ resultado: "error" as const }));
      const aviso = avisoDeEmparejar(r);
      setAvisoEntrenador(aviso);
      if (r.resultado === "emparejado" || r.resultado === "ya-emparejado") router.refresh();
      if (aviso.marcar) apuntar(id);
    });
  }

  /** El envío al reloj: se comprueba antes de darlo por hecho. */
  function comprobarYMarcar(id: PasoId) {
    setAvisoReloj(null);
    empezarComprobar(async () => {
      const r = await comprobarMiReloj().catch(() => ({ resultado: "error" as const }));
      const aviso = avisoDeComprobar(r);
      setAvisoReloj(aviso);
      if (r.resultado === "comprobado") router.refresh();
      if (aviso.marcar) apuntar(id);
    });
  }

  function apuntar(id: PasoId) {
    const m = new Set(marcados).add(id);
    persistir(m, abiertos);
    setDir("adelante");
    setVista(null); // vuelve a seguir al primer pendiente
  }

  function desmarcar(id: PasoId) {
    const m = new Set(marcados);
    m.delete(id);
    persistir(m, abiertos);
  }

  function abrir(id: PasoId) {
    persistir(marcados, new Set(abiertos).add(id));
  }

  const estado = estados.intervals;
  const primerPasoDeIntervals = Math.max(
    0,
    pasos.findIndex((p) => p.servicio === "intervals"),
  );

  return (
    <GruposDeAjustes>
      {avisos ? <div className="pt-4 empty:hidden">{avisos}</div> : null}

      {/* EL PASO. `key` fuerza el montaje y con él la animación de entrada. El
          `overflow-x-clip` es para que el deslizamiento (28px) no abra un
          scroll horizontal en el móvil mientras entra. */}
      <section aria-labelledby="asistente-paso" className="min-w-0">
        <h2 id="asistente-paso" className={cn(CLASE_ROTULO, "tabular-nums")}>
          {paso ? `Paso ${indice + 1} de ${pasos.length}` : "Pasos terminados"}
        </h2>
        <div className="overflow-x-clip">
          <div key={paso?.id ?? "listo"} className={cn(CLASE_LISTA, styles.paso)} data-dir={dir} aria-live="polite">
            {paso ? (
              <PasoActual
                paso={paso}
                abierto={abiertos.has(paso.id)}
                onAbrir={() => abrir(paso.id)}
                comprobando={(paso.id === "icu-subir" || paso.id === "icu-entrenador") && comprobando}
                aviso={paso.id === "icu-subir" ? avisoReloj : paso.id === "icu-entrenador" ? avisoEntrenador : null}
                onMarcar={() => marcar(paso.id)}
                onDesmarcar={() => desmarcar(paso.id)}
                onSiguiente={() => irA(Math.min(indice + 1, pasos.length))}
                onAtras={indice > 0 ? () => irA(indice - 1) : null}
              />
            ) : (
              <Listo
                // Lo que dijo «Añade a tu entrenador» al cerrarse el último paso.
                aviso={avisoEntrenador?.marcar ? avisoEntrenador : null}
                onAtras={() => irA(pasos.length - 1)}
              />
            )}
          </div>
        </div>
      </section>

      {/* PROGRESO: una fila por paso (cada una lleva a su paso; el hecho, con
          su marca). Pulido 9-nov (C-26): eran círculos de vidrio casi
          invisibles que no decían qué paso era cada uno. Desde el 23-dic son
          filas con el título de cada paso a la vista. */}
      <section aria-labelledby="asistente-pasos" className="min-w-0">
        <h2 id="asistente-pasos" className={CLASE_ROTULO}>
          Todos los pasos
        </h2>
        <ol className={CLASE_LISTA} aria-label="Pasos">
          {pasos.map((p, i) => (
            <li key={p.id} className={v.conNumero}>
              <button
                type="button"
                onClick={() => irA(i)}
                aria-current={i === indice ? "step" : undefined}
                aria-label={`Paso ${i + 1}: ${p.titulo}${p.hecho ? " (hecho)" : ""}`}
                className={cn(CLASE_FILA, "cursor-pointer")}
              >
                <span className={v.numero} data-estado={i === indice ? "ahora" : p.hecho ? "hecho" : undefined} aria-hidden>
                  {p.hecho && i !== indice ? <Icon name="hecho" aria-hidden /> : i + 1}
                </span>
                <span className={f.texto}>
                  <span className={f.titulo}>{p.titulo}</span>
                </span>
                {i === indice ? <span className={f.valor}>Ahora</span> : p.hecho ? <span className={cn(f.valor, v.si)}>Hecho</span> : null}
              </button>
            </li>
          ))}
        </ol>
      </section>

      {/* EL ESTADO, una fila por servicio: lo detectado, nunca lo marcado. */}
      <GrupoDeAjustes
        id="asistente-conexiones"
        titulo="Tus conexiones"
        pie={
          estado === "conectado"
            ? entrada.icu.reloj === "recibe"
              ? "Tu entrenador te publica la semana y te baja al reloj."
              : entrada.icu.reloj === "garmin-sin-entrenos"
                ? "Tu Garmin solo trae actividades: falta activar el envío de entrenos."
                : `Tu entrenador ya te tiene enlazado${icuAthleteId ? ` (${icuAthleteId})` : ""}.`
            : estado === "pendiente"
              ? "Lo has hecho tú; falta que tu entrenador te enlace."
              : "Así te llegan los entrenos al reloj."
        }
      >
        <FilaServicio servicio="intervals" estado={estado} />
        {estado === "conectado" ? null : (
          <button type="button" onClick={() => irA(primerPasoDeIntervals)} className={cn(CLASE_FILA, v.accion, "cursor-pointer")}>
            <ContenidoDeFila titulo="Ver pasos" chevron={false} />
          </button>
        )}
      </GrupoDeAjustes>
    </GruposDeAjustes>
  );
}

const SERVICIO: Record<Servicio, { nombre: string; Icono: typeof Watch }> = {
  intervals: {
    nombre: "intervals.icu",
    Icono: Watch,
  },
};

function PasoActual({
  paso,
  abierto,
  comprobando,
  aviso,
  onAbrir,
  onMarcar,
  onDesmarcar,
  onSiguiente,
  onAtras,
}: {
  paso: Paso;
  abierto: boolean;
  /** Comprobando en intervals.icu su «Ya lo he activado». */
  comprobando: boolean;
  /** Lo que salió de esa comprobación. */
  aviso: AvisoComprobar | AvisoEmparejar | null;
  onAbrir: () => void;
  onMarcar: () => void;
  onDesmarcar: () => void;
  onSiguiente: () => void;
  onAtras: (() => void) | null;
}) {
  const { nombre, Icono } = SERVICIO[paso.servicio];
  // Ya abrió la página de fuera y no podemos detectarlo: lo grande es «Ya lo he hecho».
  const tocaConfirmar = abierto && !paso.hecho && paso.boton.externo;
  // Tras un «aún no te ha aceptado», el «Ya lo he hecho» pasa a «Comprobar de nuevo».
  const reintentar = Boolean(aviso && "reintentar" in aviso && aviso.reintentar);
  const etiquetaConfirmar = reintentar
    ? "Comprobar de nuevo"
    : paso.id === "icu-subir"
      ? paso.secundario
      : "Ya lo he hecho";

  // Lo principal del paso: el enlace mientras no lo ha hecho; si no, «Ya lo
  // he hecho» o «Siguiente». Nunca dos principales a la vez.
  const enlace = (
    <a
      href={paso.boton.href}
      {...(paso.boton.externo
        ? { target: "_blank", rel: "noopener noreferrer", onClick: onAbrir }
        : {})}
      className={tocaConfirmar || paso.hecho ? SECUNDARIO : PRINCIPAL}
    >
      {tocaConfirmar ? "Abrir otra vez" : paso.boton.etiqueta}
    </a>
  );

  const conMenores = Boolean(onAtras) || (!paso.hecho && !tocaConfirmar) || (paso.marcado && !paso.detectado);

  return (
    <>
      <div className={styles.cuerpo}>
        <p className={styles.servicio}>
          <Icono aria-hidden />
          {nombre}
        </p>
        <div className="flex flex-col gap-1.5">
          <h3 className={styles.titulo}>{paso.titulo}</h3>
          <p className={styles.frase}>{paso.frase}</p>
        </div>

        <TutorialDelPaso paso={paso.id} />

        {paso.hecho ? (
          <p className={cn(styles.linea, styles.hecho)} data-tono="ok">
            <CheckCircle2 aria-hidden />
            {paso.detectado
              ? "Hecho: lo hemos comprobado."
              : "Lo has marcado como hecho."}
          </p>
        ) : null}

        <div className={styles.botones}>
          {tocaConfirmar ? (
            <button
              type="button"
              onClick={onMarcar}
              disabled={comprobando}
              aria-busy={comprobando || undefined}
              className={PRINCIPAL}
            >
              <Icon name="hecho" className="size-5" aria-hidden />
              {comprobando ? "Comprobando…" : etiquetaConfirmar}
            </button>
          ) : null}
          {enlace}
          {paso.hecho ? (
            <button
              type="button"
              onClick={onSiguiente}
              className={PRINCIPAL}
            >
              Siguiente
            </button>
          ) : null}
        </div>

        {aviso && !paso.hecho ? (
          <p role="status" className={styles.linea} data-tono={aviso.tono === "error" ? "error" : aviso.tono === "ok" ? "ok" : undefined}>
            {aviso.texto}
          </p>
        ) : null}
      </div>

      {/* Las acciones menores, como texto en la tinta del acento. */}
      {conMenores ? (
        <div className={styles.menores}>
          {onAtras ? (
            <button type="button" onClick={onAtras} className={cn(styles.textoBoton, "pulsable")}>
              <Icon name="atras" className="size-5" aria-hidden />
              Atrás
            </button>
          ) : (
            <span />
          )}
          {!paso.hecho && !tocaConfirmar ? (
            <button type="button" onClick={onMarcar} disabled={comprobando} className={cn(styles.textoBoton, "pulsable")}>
              {comprobando ? "Comprobando…" : reintentar ? "Comprobar de nuevo" : paso.secundario}
            </button>
          ) : null}
          {paso.marcado && !paso.detectado ? (
            <button type="button" onClick={onDesmarcar} className={cn(styles.textoBoton, "pulsable")}>
              Aún no lo he hecho
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

function Listo({ aviso, onAtras }: { aviso: AvisoEmparejar | null; onAtras: () => void }) {
  return (
    <>
      <div className={styles.listo}>
        <span className={cn(styles.sello, styles.pop)}>
          <PartyPopper aria-hidden />
        </span>
        <h3 className={styles.titulo}>Has terminado los pasos</h3>
        <p className={styles.frase}>Abajo ves qué está ya conectado.</p>
        {aviso ? (
          <p role="status" className={styles.linea} data-tono={aviso.tono === "ok" ? "ok" : undefined}>
            {aviso.texto}
          </p>
        ) : null}
      </div>
      <div className={styles.menores}>
        <button type="button" onClick={onAtras} className={cn(styles.textoBoton, "pulsable")}>
          <Icon name="atras" className="size-5" aria-hidden />
          Repasar los pasos
        </button>
      </div>
    </>
  );
}

/** El tono del chip de estado de un servicio (`subpantallas.module.css`). */
const TONO: Record<EstadoServicio, "hecho" | "aviso" | undefined> = {
  conectado: "hecho",
  pendiente: "aviso",
  no: undefined,
};

/** La fila de un servicio: su cuadrado, su nombre y, a la derecha, su estado. */
function FilaServicio({ servicio, estado }: { servicio: Servicio; estado: EstadoServicio }) {
  const { nombre, Icono } = SERVICIO[servicio];
  return (
    <div className={k.fila} data-color="noche">
      <ContenidoDeFila
        icono={Icono}
        titulo={nombre}
        chevron={false}
        derecha={
          <span className={v.chip} data-tono={TONO[estado]}>
            {ETIQUETA_ESTADO[estado]}
          </span>
        }
      />
    </div>
  );
}
