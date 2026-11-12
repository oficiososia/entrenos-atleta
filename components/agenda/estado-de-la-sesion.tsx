"use client";

import {
  createContext,
  startTransition,
  useContext,
  useEffect,
  useMemo,
  useOptimistic,
  useState,
  type ReactNode,
} from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { updateAssignmentStatus, type AssignmentActionResult } from "@/app/(app)/actions";
import { buttonClassName } from "@/components/ui/button-clases";
import { CheckDibujado } from "@/components/ui/check-dibujado";
import { Icon } from "@/components/ui/icon";
import type { AssignmentStatus } from "@/lib/athlete/queries";
import {
  esLaUltimaPendiente,
  presentacionDelHecho,
  textoDelHecho,
  type PresentacionDelHecho,
} from "@/lib/athlete/marcar-hecho";
import { haptic } from "@/lib/ui/haptic";
import { cn } from "@/lib/utils";
import { useCelebracion } from "@/components/hoy/celebracion";
import { usePreguntaDeDolor } from "@/components/lesiones/pregunta-de-dolor";

import styles from "./estado-de-la-sesion.module.css";

/**
 * «Marcar hecho» OPTIMISTA, con «Deshacer» — lo comparten «Hoy»
 * (`components/hoy/hoy-screen.tsx`, que usa el hook directamente) y la tarjeta
 * del día (`components/assignment-card.tsx`, que es de servidor y lo recibe
 * por contexto con `SesionConEstado`). En la tarjeta del día también se marca
 * (o se salta) deslizándola: `components/agenda/deslizar-la-sesion.tsx`, que
 * pulsa estos mismos botones.
 *
 * El estado optimista es UNO por sesión (`useOptimistic` sobre su `status`) y
 * lo leen las dos piezas que cambian al pulsar: el botón, que se vuelve un
 * check que se dibuja, y el chip de estado, que pasa a «Hecho» con un fundido
 * cruzado (`RelevoDeEstado`). No hay escritura nueva: es
 * `updateAssignmentStatus` de siempre, con `completed` al marcar y `planned`
 * al deshacer —lo mismo que manda «Reabrir»—. Si falla, React devuelve el
 * estado optimista solo al acabar la transición; aquí se añaden la sacudida,
 * la háptica de aviso y el `toast.error` con el texto de la action.
 *
 * Al acertar, el check se queda un momento (`TRAS_EL_CHECK_MS`) aunque la
 * revalidación ya haya traído «hecho»: sin eso, con una respuesta rápida el
 * botón desaparecía antes de terminar de dibujarse. Si era la última pendiente
 * del día, ese check lleva el destello latón.
 */

/** Lo que dura el check en pantalla después de acertar, antes de dar paso a lo de «hecho». */
const TRAS_EL_CHECK_MS = 900;

/** Lo que dura el aviso con «Deshacer». */
const AVISO_DESHACER_MS = 5000;

const SIN_CONEXION = "No se ha podido guardar. Comprueba tu conexión.";

interface Recien {
  /** ¿Cerró el día? Entonces el check lleva el destello. */
  celebra: boolean;
  /** La presentación del botón al pulsar: se mantiene mientras se ve el check. */
  presentacion: PresentacionDelHecho;
}

export interface EstadoDeLaSesion {
  id: string;
  /**
   * El título de la sesión, solo para el lector de pantalla: con varias
   * sesiones en el día, cada «Hecho según el plan» dice de cuál es (QA 9-nov,
   * X-09). Lo pone `SesionConEstado`.
   */
  titulo?: string;
  /** El estado que dice el servidor. */
  base: AssignmentStatus;
  /** El que se pinta: el optimista mientras hay una escritura en vuelo. */
  estado: AssignmentStatus;
  presentacion: PresentacionDelHecho;
  /** ¿Se pinta «Marcar hecho»? Sí salvo cuando ya está hecha, asentada y sin check reciente. */
  conBoton: boolean;
  /** Hay una escritura (marcar o deshacer) sin contestar. */
  enVuelo: boolean;
  recien: Recien | null;
  /** Cuántas veces ha fallado: cada fallo vuelve a sacudir el botón. */
  sacudidas: number;
  /** La action del `<form>` de «Marcar hecho». */
  marcarHecho: (formData: FormData) => Promise<void>;
  deshacer: () => void;
}

async function escribir(formData: FormData): Promise<AssignmentActionResult> {
  try {
    return await updateAssignmentStatus(formData);
  } catch (e) {
    // Red caída o action que revienta: como en `AssignmentActionForm`.
    console.error("[estado-de-la-sesion]", e);
    return { ok: false, error: SIN_CONEXION };
  }
}

export function useEstadoDeLaSesion({
  id,
  status,
  esHoy,
  pendientesDelDia,
}: {
  id: string;
  status: AssignmentStatus;
  /** ¿Es de hoy? Con el criterio de la app (`todayIso()`), decidido en el servidor. */
  esHoy: boolean;
  /** Las pendientes del día según el servidor, contando esta. */
  pendientesDelDia: number;
}): EstadoDeLaSesion {
  const [estado, ponerEstado] = useOptimistic(status);
  const [recien, setRecien] = useState<Recien | null>(null);
  const [sacudidas, setSacudidas] = useState(0);
  // Con una lesión abierta, al acertar se pregunta el dolor (12-nov,
  // components/lesiones/pregunta-de-dolor.tsx). Fuera de su proveedor, nada.
  const preguntarDolor = usePreguntaDeDolor();

  useEffect(() => {
    if (!recien) return;
    const t = window.setTimeout(() => setRecien(null), TRAS_EL_CHECK_MS);
    return () => window.clearTimeout(t);
  }, [recien]);

  // Deshaciendo, el servidor aún dice «hecha»: se presenta como la pendiente
  // que va a volver a ser (y vuelve a contar entre las del día).
  const deshaciendo = estado === "planned" && status !== "planned";
  const presentacion =
    recien?.presentacion ??
    presentacionDelHecho({
      esHoy,
      status: deshaciendo ? "planned" : status,
      pendientesDelDia: pendientesDelDia + (deshaciendo ? 1 : 0),
    });

  function deshacer() {
    haptic("light");
    setRecien(null);
    startTransition(async () => {
      ponerEstado("planned");
      const fd = new FormData();
      fd.set("id", id);
      fd.set("status", "planned");
      const r = await escribir(fd);
      if (!r.ok) {
        haptic("warning");
        toast.error(r.error);
      }
    });
  }

  async function marcarHecho(formData: FormData) {
    const alPulsar = presentacion;
    const celebra = esLaUltimaPendiente({ status, pendientesDelDia });
    haptic("success");
    ponerEstado("completed");
    const r = await escribir(formData);
    if (!r.ok) {
      haptic("warning");
      setSacudidas((n) => n + 1);
      toast.error(r.error);
      return;
    }
    setRecien({ celebra, presentacion: alPulsar });
    preguntarDolor?.({ id });
    toast.success("Sesión marcada como hecha", {
      duration: AVISO_DESHACER_MS,
      action: { label: "Deshacer", onClick: deshacer },
    });
  }

  return {
    id,
    base: status,
    estado,
    presentacion,
    conBoton: estado !== "completed" || status !== "completed" || recien != null,
    enVuelo: estado !== status,
    recien,
    sacudidas,
    marcarHecho,
    deshacer,
  };
}

/* ─────────────────────────────────────────────────────────────  El botón */

/**
 * «Marcar hecho» (o «Hecho según el plan»): su propio `<form>` (sin caja) con
 * la action optimista. El aspecto lo pone `className`; el ancho no cambia al
 * pasar a check ni al girar.
 */
export function BotonMarcarHecho({
  sesion,
  className,
  iconoClassName = "size-[17px]",
}: {
  sesion: EstadoDeLaSesion;
  className?: string;
  iconoClassName?: string;
}) {
  return (
    <form action={sesion.marcarHecho} className={styles.formulario}>
      <input type="hidden" name="id" value={sesion.id} />
      <input type="hidden" name="status" value="completed" />
      <BotonDelHecho sesion={sesion} className={className} iconoClassName={iconoClassName} />
    </form>
  );
}

function BotonDelHecho({
  sesion,
  className,
  iconoClassName,
}: {
  sesion: EstadoDeLaSesion;
  className?: string;
  iconoClassName: string;
}) {
  const { pending } = useFormStatus();
  const conCheck = sesion.estado === "completed";
  // Bloqueado mientras cualquier escritura esté en vuelo: sin doble envío.
  const ocupado = pending || sesion.enVuelo;
  return (
    <button
      type="submit"
      disabled={ocupado}
      aria-busy={ocupado || undefined}
      aria-disabled={conCheck || undefined}
      onClick={(e) => {
        if (conCheck) e.preventDefault();
      }}
      className={cn(
        "pulsable",
        styles.boton,
        className,
        sesion.presentacion !== "normal" && styles.entrada,
        sesion.sacudidas > 0 && (sesion.sacudidas % 2 === 1 ? styles.sacudeA : styles.sacudeB),
      )}
    >
      <span className={styles.texto} data-oculto={conCheck || undefined}>
        <Icon name="hecho" className={iconoClassName} aria-hidden strokeWidth={2.25} />
        {textoDelHecho(sesion.presentacion)}
        {sesion.titulo && <span className="sr-only">: {sesion.titulo}</span>}
      </span>
      {conCheck && (
        <span className={styles.capaCheck}>
          <CheckDibujado celebrar={sesion.recien?.celebra ?? false} />
          {pending && (
            <span className={styles.lento}>
              <Loader2 className="size-4 animate-spin" aria-hidden />
            </span>
          )}
          <span className="sr-only">Hecho</span>
        </span>
      )}
    </button>
  );
}

/* ──────────────────────────────────────────────────────────  El chip */

interface RelevoProps {
  /** El chip que manda el servidor (el estado asentado). */
  servidor: ReactNode;
  /** El que se pinta mientras «Hecho» es optimista. */
  hecho: ReactNode;
  /** El que se pinta mientras se deshace. */
  pendiente: ReactNode;
  className?: string;
}

/** El chip de estado con fundido cruzado entre lo asentado y lo optimista. */
export function RelevoDeEstado({
  sesion,
  servidor,
  hecho,
  pendiente,
  className,
}: RelevoProps & { sesion: EstadoDeLaSesion }) {
  const visible =
    sesion.estado === sesion.base
      ? "servidor"
      : sesion.estado === "completed"
        ? "hecho"
        : sesion.estado === "planned"
          ? "pendiente"
          : "servidor";
  const capa = (cual: typeof visible, contenido: ReactNode) => (
    <span
      className={styles.capa}
      data-visible={visible === cual || undefined}
      aria-hidden={visible !== cual || undefined}
    >
      {contenido}
    </span>
  );
  return (
    <span className={cn(styles.relevo, className)}>
      {capa("servidor", servidor)}
      {capa("hecho", hecho)}
      {capa("pendiente", pendiente)}
    </span>
  );
}

/* ─────────────────────────────────────────────  «Saltar» y «Reabrir» */

/**
 * Un botón de estado SIN optimismo («Saltar», «Reabrir»), dentro de un
 * `AssignmentActionForm`: háptica ligera al pulsar y, mientras dura SU envío,
 * el giro en el sitio de su icono (el ancho no cambia). Sabe que es el suyo
 * por el `status` que viaja con el envío.
 *
 * `variante` le pone el aspecto de un `Button` pequeño (`buttonClassName`, de
 * `components/ui/button-clases.ts`) sin que quien lo pinta tenga que pedirlo.
 */
export function BotonDeEstado({
  valor,
  icono,
  variante,
  className,
  iconoClassName = "size-3.5",
  contexto,
  children,
}: {
  valor: "skipped" | "planned";
  /** El título de la sesión, solo para el lector: «Saltar: Rodaje» (QA 9-nov, X-09). */
  contexto?: string;
  icono: ReactNode;
  variante?: "outline" | "ghost" | "tertiary";
  className?: string;
  iconoClassName?: string;
  children: ReactNode;
}) {
  const { pending, data } = useFormStatus();
  const mio = pending && data?.get("status") === valor;
  return (
    <button
      type="submit"
      name="status"
      value={valor}
      disabled={pending}
      aria-busy={mio || undefined}
      onClick={() => haptic("light")}
      className={
        variante ? buttonClassName({ variant: variante, size: "sm", className }) : cn("pulsable", className)
      }
    >
      {mio ? <Loader2 className={cn(iconoClassName, "animate-spin")} aria-hidden /> : icono}
      {children}
      {contexto && <span className="sr-only">: {contexto}</span>}
    </button>
  );
}

/* ──────────────────────────────────  La tarjeta del día, por contexto */

const SesionContexto = createContext<EstadoDeLaSesion | null>(null);

/**
 * Para la tarjeta del día, que es de servidor: el estado optimista vive aquí y
 * lo leen `ChipDeLaSesion` y `MarcarHechoDeLaTarjeta`, que van dentro.
 */
export function SesionConEstado({
  id,
  status,
  esHoy,
  pendientesDelDia,
  titulo,
  children,
}: {
  id: string;
  status: AssignmentStatus;
  esHoy: boolean;
  pendientesDelDia: number;
  /** Para el nombre accesible de sus botones (ver `EstadoDeLaSesion.titulo`). */
  titulo?: string;
  children: ReactNode;
}) {
  const sesion = useEstadoDeLaSesion({ id, status, esHoy, pendientesDelDia });
  const conTitulo = useMemo(() => ({ ...sesion, titulo }), [sesion, titulo]);
  return <SesionContexto.Provider value={conTitulo}>{children}</SesionContexto.Provider>;
}

function useSesion(): EstadoDeLaSesion {
  const sesion = useContext(SesionContexto);
  if (!sesion) throw new Error("ChipDeLaSesion / MarcarHechoDeLaTarjeta van dentro de <SesionConEstado>.");
  return sesion;
}

/** El estado de la sesión de la tarjeta, para quien va dentro de `<SesionConEstado>` (`DeslizarLaSesion`). */
export const useSesionDeLaTarjeta = useSesion;

export function ChipDeLaSesion(props: RelevoProps) {
  return <RelevoDeEstado sesion={useSesion()} {...props} />;
}

/**
 * «Marcar hecho» de la tarjeta del día, en ORO (Amanecer, 2-nov-2026: el gesto
 * principal se rellena de `--oro`). Va en DOS sitios y solo se pinta en el
 * que toca: en la `fila` de acciones cuando es el de siempre, y como `bloque`
 * propio, grande y a todo el ancho, cuando es la sesión de hoy. Si además es
 * la única pendiente de hoy, el bloque se pega abajo en el móvil (`sticky`
 * dentro de la sesión, de la que es hijo directo: se queda sobre la barra de
 * pestañas mientras la sesión está a la vista y vuelve a su sitio al final,
 * así que no tapa nada ni pide reservar hueco).
 *
 * Al confirmarlo el servidor, la celebración media de «Hoy» (el sello y el
 * confeti dorado, `components/hoy/celebracion.tsx`), una por cada «hecho».
 */
export function MarcarHechoDeLaTarjeta({
  lugar,
  nombre = null,
}: {
  lugar: "bloque" | "fila";
  /** Su nombre de pila, para el sello («¡Bien, Carla!»). */
  nombre?: string | null;
}) {
  const sesion = useSesion();
  const grande = sesion.presentacion !== "normal";
  const aqui = sesion.conBoton && grande === (lugar === "bloque");
  const fiesta = useCelebracion(sesion.recien, nombre, aqui);

  if (!aqui) {
    // Hecha y asentada, el botón se va, pero el sello sigue en el aire: se
    // queda en el sitio del botón hasta acabar (sin él, se cortaba a medias).
    if (!fiesta) return null;
    return lugar === "bloque" ? (
      <div className={styles.bloque}>{fiesta}</div>
    ) : (
      <span className={styles.conFiesta}>{fiesta}</span>
    );
  }

  if (!grande) {
    return (
      <span className={styles.conFiesta}>
        <BotonMarcarHecho sesion={sesion} className={buttonClassName({ variant: "oro" })} iconoClassName="size-4" />
        {fiesta}
      </span>
    );
  }

  const fija = sesion.presentacion === "fija";
  return (
    <div className={cn(styles.bloque, fija && "max-lg:sticky max-lg:bottom-3 max-lg:z-10")}>
      <BotonMarcarHecho
        sesion={sesion}
        className={buttonClassName({ variant: "oro", size: "grande" })}
        iconoClassName="size-5"
      />
      {fiesta}
    </div>
  );
}
