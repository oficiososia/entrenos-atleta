"use client";

/**
 * La cabecera de «Hoy» (handoff de Nexo, «Pantallas → Hoy»): el wordmark y la
 * campana en una fila, la fecha y el saludo debajo, y lo PENDIENTE (los
 * avisos). Los avisos viven aquí y no aparte porque la campana es su puerta:
 * comparten la misma hoja. Qué toca y cuándo, en `avisos.ts`; aquí, cómo se ve
 * y lo que recuerda el dispositivo.
 *
 *  · Sale al entrar, UNO cada vez, el más importante que no haya cerrado en
 *    los últimos 3 días. Con su acción y «Ahora no». Escape y tocar fuera
 *    también son «Ahora no».
 *  · Nunca encima del tutorial: si no lo ha visto todavía (o está abierto),
 *    en esta visita no sale ningún aviso. Dos ventanas seguidas el primer día
 *    son justo la molestia que esto quita; ya saldrá la próxima vez.
 *  · La CAMPANA abre una hoja con TODO lo pendiente (o «nada pendiente»), sin
 *    tocar la marca de «cerrado»: mirar no es descartar. Con algo pendiente
 *    lleva un punto.
 *  · Para quien la cerró, cada aviso pendiente queda además como una línea
 *    fina bajo el saludo que lleva al mismo sitio. La línea la pinta también
 *    el servidor, así que no salta nada al hidratar.
 *  · Lo cerrado vive en `localStorage`; si el navegador no deja (modo
 *    privado), se recuerda en memoria mientras dure la carga.
 *
 * El wordmark se pinta solo por debajo de 1024px: desde ahí la marca ya está
 * en la barra lateral y repetirla sería decir «Nexo» dos veces.
 */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronRight, Watch } from "lucide-react";
import { Icon, iconoNexo, type ComponenteIcono } from "@/components/ui/icon";
import { NexoLogo } from "@/components/brand/nexo-logo";

import { Sheet } from "@/components/ui/sheet";
import { almacenLocal, TUTORIAL_ACTIVO, tutorialAbierto, tutorialVisto } from "@/components/bienvenida/tutorial-estado";

import {
  avisoQueToca,
  CLAVE_AVISOS_CERRADOS,
  conCerrado,
  leerCerrados,
  ordenarAvisos,
  type AvisoId,
  type Cerrados,
} from "./avisos";
import styles from "./hoy.module.css";

interface Contenido {
  icono: ComponenteIcono;
  /** Lo que dice la línea fina. */
  linea: string;
  titulo: string;
  texto: string;
  accion: { href: string; texto: string };
}

const CONTENIDO: Record<AvisoId, Contenido> = {
  disponibilidad: {
    icono: iconoNexo("calendario"),
    linea: "Falta tu disponibilidad",
    titulo: "Tu plan no sabe de cuánto dispones",
    texto: "Dinos qué días y cuántas horas puedes entrenar. Sin eso, tu plan se reparte con una cifra inventada. Es un minuto.",
    accion: { href: "/ajustes/disponibilidad", texto: "Poner mi disponibilidad" },
  },
  reloj: {
    icono: Watch,
    linea: "Conecta tu reloj",
    titulo: "Conecta tu reloj",
    texto: "Con intervals.icu tus entrenos llegan solos al reloj y lo que haces vuelve aquí. Te guiamos paso a paso.",
    accion: { href: "/integraciones", texto: "Conectar mi reloj" },
  },
};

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

/** Qué toca enseñar con la hora de ahora y lo que recuerda el dispositivo. */
function queTocaAhora(pendientes: readonly AvisoId[]): AvisoId | null {
  return avisoQueToca(pendientes, leer(), Date.now());
}

/** Lo justo para que primero se vea «Hoy» y luego llegue la ventana, no a la vez. */
const RETARDO_MS = 600;

export function CabeceraDeHoy({
  pendientes,
  fecha,
  saludo,
}: {
  pendientes: readonly AvisoId[];
  /** «Martes, 28 de octubre» (y la fase, si la hay). */
  fecha: string;
  /** «Hola, Marta». */
  saludo: string;
}) {
  const orden = ordenarAvisos(pendientes);
  const [enVentana, setEnVentana] = useState<AvisoId | null>(null);
  const [lista, setLista] = useState(false);
  const clave = orden.join(",");
  // La línea de cada aviso en «Pendiente»: al cerrar la ventana que salió sola,
  // el foco va a la del aviso cerrado (que es donde se queda), no al principio.
  const lineas = useRef(new Map<AvisoId, HTMLAnchorElement>());
  const cerrado = useRef<AvisoId | null>(null);

  useEffect(() => {
    if (!clave) return;
    // Nunca encima del tutorial (ni el día que aún no lo ha visto), mientras esté encendido.
    if ((TUTORIAL_ACTIVO && !tutorialVisto()) || tutorialAbierto()) return;
    const toca = queTocaAhora(clave.split(",") as AvisoId[]);
    if (!toca) return;
    const t = window.setTimeout(() => {
      // Por si el tutorial se ha abierto mientras tanto.
      if (!tutorialAbierto()) setEnVentana(toca);
    }, RETARDO_MS);
    return () => window.clearTimeout(t);
  }, [clave]);

  // Sin `useCallback`: este componente solo vuelve a pintarse al abrir o
  // cerrar una hoja, que es justo cuando cambia el estado.
  const ahoraNo = () => {
    if (enVentana) guardarCerrado(enVentana);
    cerrado.current = enVentana;
    setEnVentana(null);
  };

  const c = enVentana ? CONTENIDO[enVentana] : null;
  const n = orden.length;

  return (
    <>
      <header className={styles.cabecera}>
        <div className={styles.cabeceraFila}>
          <span className={styles.cabeceraMarca}>
            <NexoLogo size={22} />
          </span>
          <button
            type="button"
            className={styles.campana}
            onClick={() => setLista(true)}
            aria-haspopup="dialog"
            aria-label={n > 0 ? `Avisos: ${n} pendiente${n === 1 ? "" : "s"}` : "Avisos"}
          >
            <Icon name="avisos" size={24} />
            {n > 0 && <span className={styles.campanaPunto} aria-hidden />}
          </button>
        </div>
        <p className={styles.fecha}>{fecha}</p>
        <h1 className={styles.saludo}>{saludo}</h1>
      </header>

      {n > 0 && (
        <ul className={styles.pendientes} aria-label="Pendiente">
          {orden.map((id) => (
            <li key={id}>
              <Link
                href={CONTENIDO[id].accion.href}
                className={styles.pendiente}
                ref={(el) => {
                  if (el) lineas.current.set(id, el);
                  else lineas.current.delete(id);
                }}
              >
                <span className={styles.pendientePunto} aria-hidden />
                {CONTENIDO[id].linea}
                <ChevronRight className="size-3.5" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {/* La que sale sola al entrar: UN aviso, con «Ahora no». */}
      <Sheet
        open={c != null}
        onClose={ahoraNo}
        label={c?.titulo ?? "Aviso"}
        devolverFoco={() => (cerrado.current ? (lineas.current.get(cerrado.current) ?? null) : null)}
      >
        {c && enVentana && (
          <div className={styles.aviso}>
            <c.icono className={styles.avisoIcono} aria-hidden strokeWidth={1.75} />
            <h2 className={styles.avisoTitulo}>{c.titulo}</h2>
            <p className={styles.avisoTexto}>{c.texto}</p>
            <div className={styles.avisoAcciones}>
              <Link
                href={c.accion.href}
                className={styles.avisoPrincipal}
                onClick={() => {
                  // Ir a hacerlo también cuenta como «visto»: si vuelve sin
                  // terminarlo, en 3 días se le recuerda.
                  guardarCerrado(enVentana);
                  setEnVentana(null);
                }}
              >
                {c.accion.texto}
              </Link>
              <button type="button" className={styles.avisoAhoraNo} onClick={ahoraNo}>
                Ahora no
              </button>
            </div>
          </div>
        )}
      </Sheet>

      {/* La de la campana: todo lo pendiente, sin marcar nada como cerrado. */}
      <Sheet open={lista} onClose={() => setLista(false)} label="Avisos">
        <h2 className={styles.avisosTitulo}>Avisos</h2>
        {n === 0 ? (
          <p className={styles.avisoTexto}>No tienes nada pendiente.</p>
        ) : (
          <ul className={styles.avisosLista}>
            {orden.map((id) => {
              const a = CONTENIDO[id];
              return (
                <li key={id}>
                  <Link href={a.accion.href} className={styles.avisosFila} onClick={() => setLista(false)}>
                    <a.icono className={styles.avisosFilaIcono} aria-hidden strokeWidth={1.75} />
                    <span className={styles.avisosFilaTexto}>
                      <span className={styles.avisosFilaTitulo}>{a.titulo}</span>
                      <span className={styles.avisosFilaDetalle}>{a.texto}</span>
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
