"use client";

/**
 * Los botones del título grande de «Hoy» (dirección A, 23-dic-2026): el chat
 * con tu entrenador, con los sin leer en un contador rojo como Mensajes, y la
 * campana de los avisos. Era la cabecera de Amanecer (marca, saludo y cielo);
 * la marca y el saludo se fueron con el rediseño y aquí queda lo que hace.
 *
 * Los avisos viven aquí porque la campana es su puerta: comparten la misma
 * hoja. Qué toca y cuándo, en `avisos.ts`; aquí, cómo se ve y lo que recuerda
 * el dispositivo.
 *
 *  · Sale al entrar, UNO cada vez, el más importante que no haya cerrado en
 *    los últimos 3 días. Con su acción y «Ahora no». Escape y tocar fuera
 *    también son «Ahora no». Si en el retardo de entrada el atleta ya tocó o
 *    tecleó algo, en esta visita no sale.
 *  · Nunca encima del tutorial.
 *  · La CAMPANA abre una hoja con TODO lo pendiente (o «nada pendiente»), sin
 *    tocar la marca de «cerrado»: mirar no es descartar. Con algo pendiente
 *    lleva un punto.
 *  · Lo cerrado vive en `localStorage`; si el navegador no deja (modo
 *    privado), se recuerda en memoria mientras dure la carga.
 */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronRight, Watch } from "lucide-react";
import { Icon, iconoNexo, type ComponenteIcono } from "@/components/ui/icon";

import { hayHojaAbierta, Sheet, SheetDescripcion, SheetTitulo } from "@/components/ui/sheet";
import { almacenLocal, TUTORIAL_ACTIVO, tutorialAbierto, tutorialVisto } from "@/components/bienvenida/tutorial-estado";

import {
  avisoQueToca,
  CLAVE_AVISOS_CERRADOS,
  CLAVE_VISITAS_HOY,
  conCerrado,
  leerCerrados,
  leerVisitas,
  ordenarAvisos,
  type AvisoId,
  type Cerrados,
} from "./avisos";
import { TEXTOS_DEL_RELOJ, textosDelReloj } from "@/lib/intervals-icu/textos-del-reloj";
import styles from "./hoy.module.css";
import s from "./pantalla.module.css";

interface Contenido {
  icono: ComponenteIcono;
  titulo: string;
  /** El texto de la ventana que sale sola. */
  texto: string;
  /** El de la fila en la hoja de la campana: cabe en dos líneas a 390. */
  resumen: string;
  accion: { href: string; texto: string };
}

const CONTENIDO: Record<AvisoId, Contenido> = {
  disponibilidad: {
    icono: iconoNexo("calendario"),
    titulo: "Tu plan no sabe de cuánto dispones",
    texto: "Dinos qué días y cuántas horas puedes entrenar. Sin eso, tu plan se reparte con una cifra inventada.",
    resumen: "Qué días y cuántas horas puedes entrenar.",
    accion: { href: "/ajustes/disponibilidad", texto: "Poner mi disponibilidad" },
  },
  // Sin alta de OAuth, lo que sí funciona (descargar y subir); con ella,
  // «Conecta tu reloj» de siempre. Ver `contenidoDe`.
  reloj: { icono: Watch, ...TEXTOS_DEL_RELOJ.automatico.avisoDeHoy },
};

/** El contenido de un aviso según el estado del reloj (`lib/intervals-icu/reloj-automatico.ts`). */
function contenidoDe(id: AvisoId, conectable: boolean): Contenido {
  return id === "reloj" ? { icono: Watch, ...textosDelReloj(conectable).avisoDeHoy } : CONTENIDO[id];
}

/** Lo que este dispositivo recuerda si no hay `localStorage`. */
let cerradosEnMemoria: Cerrados = {};

function leer(): Cerrados {
  try {
    const guardado = almacenLocal()?.getItem(CLAVE_AVISOS_CERRADOS) ?? null;
    return { ...cerradosEnMemoria, ...leerCerrados(guardado) };
  } catch {
    return cerradosEnMemoria;
  }
}

function guardarCerrado(id: AvisoId) {
  const nuevos = conCerrado(leer(), id, Date.now());
  cerradosEnMemoria = nuevos;
  try {
    almacenLocal()?.setItem(CLAVE_AVISOS_CERRADOS, JSON.stringify(nuevos));
  } catch {
    /* modo privado: queda en memoria */
  }
}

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
  return avisoQueToca(pendientes, leer(), Date.now(), visitas);
}

/** Lo justo para que primero se vea «Hoy» y luego llegue la ventana, no a la vez. */
const RETARDO_MS = 600;

export function BotonesDeHoy({
  pendientes,
  mensajes = null,
  conectable = false,
}: {
  pendientes: readonly AvisoId[];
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
  const [lista, setLista] = useState(false);
  const clave = orden.join(",");
  // Al cerrar la ventana que salió sola, el foco va a la campana (que es donde
  // se queda el aviso), no al principio de la página.
  const campana = useRef<HTMLButtonElement>(null);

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
  const n = orden.length;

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
        <button
          ref={campana}
          type="button"
          className={s.redondo}
          onClick={() => setLista(true)}
          aria-haspopup="dialog"
          aria-label={n > 0 ? `Avisos: ${n} pendiente${n === 1 ? "" : "s"}` : "Avisos"}
        >
          <Icon name="avisos" size={23} />
          {n > 0 && <span className={s.puntoAviso} aria-hidden />}
        </button>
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

      {/* La de la campana: todo lo pendiente, sin marcar nada como cerrado. */}
      <Sheet open={lista} onClose={() => setLista(false)} label="Avisos">
        <SheetTitulo>Avisos</SheetTitulo>
        {n === 0 ? (
          <SheetDescripcion>No tienes nada pendiente.</SheetDescripcion>
        ) : (
          <ul className={styles.avisosLista}>
            {orden.map((id) => {
              const a = contenidoDe(id, conectable);
              return (
                <li key={id}>
                  <Link href={a.accion.href} className={`pulsable pulsable-fila ${styles.avisosFila}`} onClick={() => setLista(false)}>
                    <a.icono className={styles.avisosFilaIcono} aria-hidden strokeWidth={1.75} />
                    <span className={styles.avisosFilaTexto}>
                      <span className={styles.avisosFilaTitulo}>{a.titulo}</span>
                      <span className={styles.avisosFilaDetalle}>{a.resumen}</span>
                    </span>
                    <ChevronRight className="size-4 shrink-0" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Sheet>
    </>
  );
}
