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

import { Badge } from "@/components/ui/badge";
import { buttonClassName } from "@/components/ui/button-clases";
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

import { CLASE_ROTULO } from "@/components/cuenta/lista-de-ajustes";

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
 */

/** iPad táctil (≥1024px, sin hover): el `sm` del botón baja a 32px en `lg:`; aquí no. */
const DIANA = "lg:h-11 lg:min-w-11 lg:text-sm";

/**
 * Los dos botones grandes de cada paso. El principal es LA acción principal en
 * oro (`<Button variant="oro" size="lg">`, por su clase); el secundario,
 * perfilado con la misma píldora (`size: "grande"`) para que la pareja case.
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
    return (
      <div className="flex flex-col gap-6" aria-busy="true">
        {props.avisos}
        <div className="vidrio h-72" />
      </div>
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

  return (
    <div className="flex flex-col gap-6">
      {avisos}

      {/* PROGRESO: un círculo por paso (cada uno lleva a su paso; el hecho,
          con su marca) y, al lado, en palabras, en cuál está. Pulido 9-nov
          (C-26): eran cuatro círculos de vidrio crema sobre el cielo crema,
          casi invisibles a 320 y sin decir qué paso era cada uno. Ahora los
          pendientes van en superficie con borde de 3:1, el de ahora en tinta,
          y la línea «Paso 2 de 4» nombra el actual (su título está en la
          tarjeta de debajo). */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <ol className="flex gap-2" aria-label="Pasos">
          {pasos.map((p, i) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => irA(i)}
                aria-current={i === indice ? "step" : undefined}
                aria-label={`Paso ${i + 1}: ${p.titulo}${p.hecho ? " (hecho)" : ""}`}
                className={cn(
                  "flex size-11 cursor-pointer items-center justify-center rounded-[var(--radio-pildora)] border text-[length:var(--fs-4)] font-extrabold pulsable",
                  i === indice
                    ? "border-transparent bg-[color:var(--color-brand-solid)] text-[color:var(--color-brand-fg)]"
                    : p.hecho
                      ? "border-[color:var(--color-success-text)] bg-[color:var(--color-surface)] text-[color:var(--color-success-text)]"
                      : "border-[color:var(--color-fg-subtle)] bg-[color:var(--color-surface)] text-[color:var(--color-fg)]",
                )}
              >
                {p.hecho && i !== indice ? (
                  <Icon name="hecho" className="size-5" aria-hidden />
                ) : (
                  i + 1
                )}
              </button>
            </li>
          ))}
        </ol>
        {indice < pasos.length ? (
          <p className="text-[length:var(--fs-4)] font-bold text-[color:var(--cielo-tx)]" aria-hidden>
            Paso {indice + 1} de {pasos.length}
          </p>
        ) : null}
      </div>

      {/* EL PASO. `key` fuerza el montaje y con él la animación de entrada. El
          `overflow-x-clip` es para que el deslizamiento (28px) no abra un
          scroll horizontal en el móvil mientras entra. */}
      <div className="overflow-x-clip">
        <section
          key={paso?.id ?? "listo"}
          className={cn("vidrio p-5 sm:p-6", styles.paso)}
          data-dir={dir}
          aria-live="polite"
        >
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
            <>
              {/* Lo que dijo «Añade a tu entrenador» al cerrarse el último paso. */}
              {avisoEntrenador?.marcar ? (
                <p
                  role="status"
                  className={cn(
                    "mb-2 text-center text-sm",
                    avisoEntrenador.tono === "ok"
                      ? "text-[color:var(--color-success-text)]"
                      : "text-[color:var(--color-fg)]",
                  )}
                >
                  {avisoEntrenador.texto}
                </p>
              ) : null}
              <Listo onAtras={() => irA(pasos.length - 1)} />
            </>
          )}
        </section>
      </div>

      {/* EL ESTADO, una fila por servicio: lo detectado, nunca lo marcado. */}
      <section className="flex flex-col gap-2">
        <h2 className={CLASE_ROTULO}>Tus conexiones</h2>
        <FilaServicio
          servicio="intervals"
          estado={estados.intervals}
          detalle={
            estados.intervals === "conectado"
              ? entrada.icu.reloj === "recibe"
                ? "Tu entrenador te publica la semana y te baja al reloj."
                : entrada.icu.reloj === "garmin-sin-entrenos"
                  ? "Tu Garmin solo trae actividades: falta activar el envío de entrenos."
                  : `Tu entrenador ya te tiene enlazado${icuAthleteId ? ` (${icuAthleteId})` : ""}.`
              : estados.intervals === "pendiente"
                ? "Lo has hecho tú; falta que tu entrenador te enlace."
                : "Así te llegan los entrenos al reloj."
          }
          accion={
            estados.intervals === "conectado" ? null : (
              <button
                type="button"
                onClick={() =>
                  irA(
                    Math.max(
                      0,
                      pasos.findIndex((p) => p.servicio === "intervals"),
                    ),
                  )
                }
                className={buttonClassName({ variant: "outline", size: "sm", className: DIANA })}
              >
                Ver pasos
              </button>
            )
          }
        />
      </section>
    </div>
  );
}

const SERVICIO: Record<
  Servicio,
  { nombre: string; Icono: typeof Watch; color: string }
> = {
  intervals: {
    nombre: "intervals.icu",
    Icono: Watch,
    color: "var(--color-brand)",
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
  const { nombre, Icono, color } = SERVICIO[paso.servicio];
  // Ya abrió la página de fuera y no podemos detectarlo: lo grande es «Ya lo he hecho».
  const tocaConfirmar = abierto && !paso.hecho && paso.boton.externo;
  // Tras un «aún no te ha aceptado», el «Ya lo he hecho» pasa a «Comprobar de nuevo».
  const reintentar = Boolean(aviso && "reintentar" in aviso && aviso.reintentar);
  const etiquetaConfirmar = reintentar
    ? "Comprobar de nuevo"
    : paso.id === "icu-subir"
      ? paso.secundario
      : "Ya lo he hecho";

  // Lo principal del paso, en oro (Amanecer): el enlace mientras no lo ha
  // hecho; si no, «Ya lo he hecho» o «Siguiente». Nunca dos a la vez.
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

  return (
    <div className="flex flex-col gap-4">
      <p
        className="flex items-center gap-2 text-sm font-medium"
        style={{ color }}
      >
        <Icono className="size-4" aria-hidden />
        {nombre}
      </p>
      <div className="flex flex-col gap-2">
        <h2 className="text-[length:var(--fs-6)] font-extrabold leading-tight tracking-[-0.01em] text-[color:var(--color-fg)]">
          {paso.titulo}
        </h2>
        <p className="text-base text-[color:var(--color-fg-muted)] sm:max-w-[var(--layout-measure-desc)]">
          {paso.frase}
        </p>
      </div>

      <TutorialDelPaso paso={paso.id} />

      {paso.hecho ? (
        <p
          className={cn(
            "flex items-center gap-2 text-sm text-[color:var(--color-success-text)]",
            styles.hecho,
          )}
        >
          <CheckCircle2 className="size-5 shrink-0" aria-hidden />
          {paso.detectado
            ? "Hecho: lo hemos comprobado."
            : "Lo has marcado como hecho."}
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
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
        <p
          role="status"
          className={cn(
            "text-sm",
            aviso.tono === "error"
              ? "text-[color:var(--color-danger-text)]"
              : aviso.tono === "ok"
                ? "text-[color:var(--color-success-text)]"
                : "text-[color:var(--color-fg)]",
          )}
        >
          {aviso.texto}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        {onAtras ? (
          <button
            type="button"
            onClick={onAtras}
            className={buttonClassName({ variant: "ghost", size: "sm", className: DIANA })}
          >
            <Icon name="atras" className="size-4" aria-hidden />
            Atrás
          </button>
        ) : (
          <span />
        )}
        {!paso.hecho && !tocaConfirmar ? (
          <button
            type="button"
            onClick={onMarcar}
            disabled={comprobando}
            className={buttonClassName({ variant: "tertiary", size: "sm", className: DIANA })}
          >
            {comprobando ? "Comprobando…" : reintentar ? "Comprobar de nuevo" : paso.secundario}
          </button>
        ) : null}
        {paso.marcado && !paso.detectado ? (
          <button
            type="button"
            onClick={onDesmarcar}
            className={buttonClassName({ variant: "tertiary", size: "sm", className: DIANA })}
          >
            Aún no lo he hecho
          </button>
        ) : null}
      </div>
    </div>
  );
}

function Listo({ onAtras }: { onAtras: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 py-2 text-center">
      <span
        className={cn(
          "boton-oro flex size-14 items-center justify-center rounded-full",
          styles.pop,
        )}
      >
        <PartyPopper className="size-7" aria-hidden />
      </span>
      <h2 className="text-[length:var(--fs-6)] font-extrabold leading-tight tracking-[-0.01em] text-[color:var(--color-fg)]">
        Has terminado los pasos
      </h2>
      <p className="text-base text-[color:var(--color-fg-muted)]">
        Abajo ves qué está ya conectado.
      </p>
      <button
        type="button"
        onClick={onAtras}
        className={buttonClassName({ variant: "ghost", size: "sm", className: DIANA })}
      >
        <Icon name="atras" className="size-4" aria-hidden />
        Repasar los pasos
      </button>
    </div>
  );
}

const TONO: Record<EstadoServicio, "success" | "warning" | "neutral"> = {
  conectado: "success",
  pendiente: "warning",
  no: "neutral",
};

function FilaServicio({
  servicio,
  estado,
  detalle,
  accion,
}: {
  servicio: Servicio;
  estado: EstadoServicio;
  detalle: string;
  accion: React.ReactNode;
}) {
  const { nombre, Icono, color } = SERVICIO[servicio];
  return (
    <div className="vidrio flex flex-wrap items-center gap-3 p-4">
      <span className="flex shrink-0" style={{ color }}>
        <Icono className="size-5" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-[color:var(--color-fg)]">
            {nombre}
          </span>
          <Badge tone={TONO[estado]}>{ETIQUETA_ESTADO[estado]}</Badge>
        </span>
        <span className="text-xs text-[color:var(--color-fg-muted)]">
          {detalle}
        </span>
      </span>
      {accion}
    </div>
  );
}
