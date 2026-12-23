"use client";

/**
 * Los botones del título grande de «Hoy» (dirección A, 23-dic-2026): el chat
 * con tu entrenador, con los sin leer en un contador rojo como Mensajes, y la
 * campana de los avisos. Era la cabecera de Amanecer (marca, saludo y cielo);
 * la marca y el saludo se fueron con el rediseño y aquí queda lo que hace.
 *
 *  · La CAMPANA lleva a la pantalla «Avisos» (`app/(app)/avisos`). Su punto se
 *    enciende cuando allí hay algo: un aviso sin leer o algo por hacer que no
 *    se haya callado. Sale de lo mismo que pinta esa pantalla (los avisos de
 *    `lib/avisos/leer.ts`, lo leído de `lib/avisos/leidos.ts` y los pendientes
 *    de `components/avisos/pendientes.tsx`): el punto y la lista coinciden.
 *  · Al entrar sale solo UN pendiente, el más importante que no se haya
 *    callado en los últimos 3 días, con su acción y «Ahora no». Escape y tocar
 *    fuera también son «Ahora no». Si en el retardo de entrada el atleta ya
 *    tocó o tecleó algo, en esta visita no sale. Qué toca y cuándo, en
 *    `avisos.ts`.
 *  · Nunca encima del tutorial.
 */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";

import { hayHojaAbierta, Sheet, SheetDescripcion, SheetTitulo } from "@/components/ui/sheet";
import { almacenLocal, TUTORIAL_ACTIVO, tutorialAbierto, tutorialVisto } from "@/components/bienvenida/tutorial-estado";

import {
  contenidoDe,
  guardarCerrado,
  leerCerradosDelDispositivo,
  usePendientesVisibles,
} from "@/components/avisos/pendientes";
import { useLeidos } from "@/components/avisos/leidos-del-dispositivo";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";
import { cuantosSinLeer } from "@/lib/avisos/leidos";
import type { Novedad } from "@/lib/avisos/modelo";

import { avisoQueToca, CLAVE_VISITAS_HOY, leerVisitas, ordenarAvisos, type AvisoId } from "./avisos";
import styles from "./hoy.module.css";
import s from "./pantalla.module.css";

let visitasEnMemoria = 0;
let visitaContada = false;

/**
 * Cuenta esta apertura de «Hoy» en el dispositivo y dice cuántas lleva (esta
 * incluida). Una vez por carga de página: el efecto puede repetirse (React en
 * desarrollo, o al cambiar los pendientes) y no debe sumar visitas de más.
 */
function contarVisita(): number {
  try {
    const guardadas = leerVisitas(almacenLocal()?.getItem(CLAVE_VISITAS_HOY) ?? null);
    if (visitaContada) return Math.max(guardadas, visitasEnMemoria);
    const n = guardadas + 1;
    visitaContada = true;
    visitasEnMemoria = n;
    almacenLocal()?.setItem(CLAVE_VISITAS_HOY, String(n));
    return n;
  } catch {
    if (!visitaContada) {
      visitaContada = true;
      visitasEnMemoria += 1;
    }
    return visitasEnMemoria;
  }
}

/** Qué toca enseñar con la hora de ahora, lo que recuerda el dispositivo y cuántas veces ha abierto Hoy. */
function queTocaAhora(pendientes: readonly AvisoId[], visitas: number): AvisoId | null {
  return avisoQueToca(pendientes, leerCerradosDelDispositivo(), Date.now(), visitas);
}

/** Lo justo para que primero se vea «Hoy» y luego llegue la ventana, no a la vez. */
const RETARDO_MS = 600;

/** Lo que dice la campana a quien no la ve. */
export function rotuloDeLaCampana(sinLeer: number, porHacer: number): string {
  const partes: string[] = [];
  if (sinLeer > 0) partes.push(`${sinLeer} sin leer`);
  if (porHacer > 0) partes.push(`${porHacer} por hacer`);
  return partes.length > 0 ? `Avisos: ${partes.join(" y ")}` : "Avisos";
}

const SIN_NOVEDADES: readonly Novedad[] = [];

export function BotonesDeHoy({
  pendientes,
  mensajes = null,
  conectable = false,
  novedades = SIN_NOVEDADES,
  atleta = "",
  leidosDelServidor = "",
  calladosDelServidor = "",
}: {
  pendientes: readonly AvisoId[];
  /** Los avisos con hora (`leerNovedades`): los que no estén leídos encienden el punto. */
  novedades?: readonly Novedad[];
  /** De quién es lo leído (`atletaCorto`) y la cookie tal como llegó al servidor. */
  atleta?: string;
  leidosDelServidor?: string;
  /** Los pendientes callados según la cookie que llegó al servidor (`calladosDelServidor`). */
  calladosDelServidor?: string;
  /**
   * ¿Hay alta de OAuth con intervals.icu? (`EstadoDelReloj.conectable`). Sin
   * ella, el aviso «reloj» dice lo que sí funciona; con ella, «Conecta tu reloj».
   */
  conectable?: boolean;
  /** El chat con tu entrenador, con los suyos sin leer (`fetchUnreadCount`). `null`: sin el icono. */
  mensajes?: { sinLeer: number } | null;
}) {
  const orden = ordenarAvisos(pendientes);
  const [enVentana, setEnVentana] = useState<AvisoId | null>(null);
  const clave = orden.join(",");
  // Al cerrar la ventana que salió sola, el foco va a la campana (que es donde
  // se queda el aviso), no al principio de la página.
  const campana = useRef<HTMLAnchorElement>(null);
  // El punto: lo mismo que enseña «Avisos» (sin leer + por hacer sin callar).
  const { leidos } = useLeidos(atleta, leidosDelServidor);
  const sinLeer = cuantosSinLeer(novedades, leidos);
  const porHacer = usePendientesVisibles(pendientes, calladosDelServidor).length;

  useEffect(() => {
    // Cuenta la visita aunque no haya nada pendiente: «la primera vez» es de
    // este dispositivo, no de este aviso.
    const visitas = contarVisita();
    if (!clave) return;
    // Nunca encima del tutorial (ni el día que aún no lo ha visto), mientras esté encendido.
    if ((TUTORIAL_ACTIVO && !tutorialVisto()) || tutorialAbierto()) return;
    const toca = queTocaAhora(clave.split(",") as AvisoId[], visitas);
    if (!toca) return;
    // Si en el retardo el atleta ya ha tocado o tecleado algo, está a lo suyo:
    // la ventana no sale en esta visita. Antes salía igual, y un Escape o un
    // toque en un acceso dentro de esos 600 ms acababa con el aviso abierto
    // ENCIMA de lo que había pedido (revisión del 28-oct: «no se cerró con el
    // primer Escape»).
    let ocupado = false;
    const marcar = () => {
      ocupado = true;
    };
    window.addEventListener("pointerdown", marcar, true);
    window.addEventListener("keydown", marcar, true);
    const t = window.setTimeout(() => {
      // Por si el tutorial (u otra hoja) se ha abierto mientras tanto.
      if (!ocupado && !tutorialAbierto() && !hayHojaAbierta()) setEnVentana(toca);
    }, RETARDO_MS);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("pointerdown", marcar, true);
      window.removeEventListener("keydown", marcar, true);
    };
  }, [clave]);

  // Sin `useCallback`: este componente solo vuelve a pintarse al abrir o
  // cerrar una hoja, que es justo cuando cambia el estado.
  const ahoraNo = () => {
    if (enVentana) guardarCerrado(enVentana);
    setEnVentana(null);
  };

  const c = enVentana ? contenidoDe(enVentana, conectable) : null;

  return (
    <>
      <span className={s.botones}>
        {mensajes ? (
          <Link
            href="/coach"
            className={s.redondo}
            aria-label={
              mensajes.sinLeer > 0
                ? `Mensajes de tu entrenador: ${mensajes.sinLeer} sin leer`
                : "Mensajes de tu entrenador"
            }
          >
            <Icon name="coach" size={23} />
            {mensajes.sinLeer > 0 && (
              <span className={s.contador} aria-hidden>
                {mensajes.sinLeer > 9 ? "9+" : mensajes.sinLeer}
              </span>
            )}
          </Link>
        ) : null}
        <Link
          ref={campana}
          href="/avisos"
          transitionTypes={IR_AL_DETALLE}
          className={s.redondo}
          aria-label={rotuloDeLaCampana(sinLeer, porHacer)}
        >
          <Icon name="avisos" size={23} />
          {sinLeer + porHacer > 0 && <span className={s.puntoAviso} aria-hidden />}
        </Link>
      </span>

      {/* La que sale sola al entrar: UN aviso, con «Ahora no». */}
      <Sheet
        open={c != null}
        onClose={ahoraNo}
        label={c?.titulo ?? "Aviso"}
        devolverFoco={() => campana.current}
      >
        {c && enVentana && (
          <div className={styles.aviso}>
            <c.icono className={styles.avisoIcono} aria-hidden strokeWidth={1.75} />
            <SheetTitulo>{c.titulo}</SheetTitulo>
            <SheetDescripcion>{c.texto}</SheetDescripcion>
            <div className={styles.avisoAcciones}>
              <Link
                href={c.accion.href}
                className={`pulsable ${styles.avisoPrincipal}`}
                onClick={() => {
                  // Ir a hacerlo también cuenta como «visto»: si vuelve sin
                  // terminarlo, en 3 días se le recuerda.
                  guardarCerrado(enVentana);
                  setEnVentana(null);
                }}
              >
                {c.accion.texto}
              </Link>
              <button type="button" className={`pulsable ${styles.avisoAhoraNo}`} onClick={ahoraNo}>
                Ahora no
              </button>
            </div>
          </div>
        )}
      </Sheet>

    </>
  );
}
