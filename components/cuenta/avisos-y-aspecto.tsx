"use client";

import { useCallback, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { Check, ChevronRight, Contrast } from "lucide-react";

import { usePushOptIn, type PushOptInStatus } from "@/components/notifications/use-push-opt-in";
import { Icon } from "@/components/ui/icon";
import { Sheet } from "@/components/ui/sheet";
import {
  NOMBRE_DEL_TEMA,
  TEMAS,
  alCambiarElSistema,
  cookieDelTema,
  ponerTema,
  sistemaEnOscuro,
  type ColoresDeBarra,
  type Tema,
} from "@/lib/tema/tema";
import { cn } from "@/lib/utils";

import s from "./ajustes.module.css";
import a from "./avisos-y-aspecto.module.css";

/**
 * El grupo «Avisos y aspecto» de Ajustes (23-dic-2026), como en los Ajustes de
 * iOS: dos filas y un pie que las explica.
 *
 *  · AVISOS: el interruptor de los avisos push de ESTE dispositivo. Es la
 *    misma lógica de siempre (`usePushOptIn`: permiso del navegador, alta en
 *    el servidor, baja), que antes iba en una tarjeta con dos botones. Lo que
 *    no se puede (navegador sin push, permiso bloqueado) lo dice el pie, y el
 *    interruptor queda apagado y sin pulsar. Sin clave de avisos en el
 *    despliegue la fila no sale, como no salía la tarjeta.
 *  · APARIENCIA: Sistema, Claro u Oscuro, en una hoja. Se guarda en una
 *    cookie de este dispositivo y se aplica al momento (`lib/tema/tema.ts`).
 */
export function AvisosYAspecto({
  temaInicial,
  barras,
  entrenador,
}: {
  /** El tema de la cookie, leído en el servidor: la fila ya lo dice en el primer HTML. */
  temaInicial: Tema;
  barras: ColoresDeBarra;
  /** El nombre de pila de su entrenador, si se sabe. */
  entrenador: string | null;
}) {
  const id = useId();
  const { status, detail, activar, desactivar } = usePushOptIn();
  const [tema, setTema] = useState<Tema>(temaInicial);
  const [hoja, setHoja] = useState(false);
  const fila = useRef<HTMLButtonElement>(null);
  const cerrar = useCallback(() => setHoja(false), []);

  const conAvisos = status !== "unconfigured";
  const encendido = status === "active" || status === "pending-server";
  const quieto = status === "checking" || status === "busy" || status === "unsupported" || status === "denied";

  const elegir = (nuevo: Tema) => {
    if (nuevo === tema) return;
    setTema(nuevo);
    document.cookie = cookieDelTema(nuevo);
    // Un parpadeo corto de brillo acompaña el cambio (la maqueta); sin él si
    // el sistema pide menos movimiento.
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document.documentElement.animate(
        [{ filter: "brightness(1)" }, { filter: "brightness(.92)" }, { filter: "brightness(1)" }],
        { duration: 380, easing: "cubic-bezier(.22,1,.36,1)" },
      );
    }
    ponerTema(nuevo, barras);
  };

  return (
    <section aria-labelledby={`${id}-rotulo`} className={s.grupo}>
      <h2 id={`${id}-rotulo`} className={s.rotulo}>
        {conAvisos ? "Avisos y aspecto" : "Aspecto"}
      </h2>
      <div className={s.lista}>
        {conAvisos ? (
          <div className={s.fila} data-color="rojo">
            <Icon name="avisos" className={s.icono} aria-hidden />
            <span className={s.texto}>
              <span className={s.tituloFila} id={`${id}-avisos`}>
                Avisos de entrenos y mensajes
              </span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={encendido}
              aria-labelledby={`${id}-avisos`}
              aria-describedby={`${id}-pie`}
              aria-busy={status === "busy" || status === "checking" || undefined}
              disabled={quieto}
              onClick={encendido ? desactivar : activar}
              className={a.interruptor}
            >
              <span className={a.carril} data-on={encendido} aria-hidden>
                <span className={a.boton} />
              </span>
            </button>
          </div>
        ) : null}
        <button
          ref={fila}
          type="button"
          aria-haspopup="dialog"
          onClick={() => setHoja(true)}
          data-color="noche"
          className={cn(s.fila, "pulsable pulsable-fila cursor-pointer hover:bg-[color:var(--color-surface-2)]")}
        >
          <Contrast className={s.icono} aria-hidden />
          <span className={s.texto}>
            <span className={s.tituloFila}>Apariencia</span>
          </span>
          <span className={s.valor}>{NOMBRE_DEL_TEMA[tema]}</span>
          <ChevronRight className={s.chevron} strokeWidth={2.5} aria-hidden />
        </button>
      </div>
      {conAvisos ? (
        <p id={`${id}-pie`} className={cn(s.pie, TONO_DEL_PIE[status])} aria-live="polite">
          {pieDeAvisos(status, detail, entrenador)}
        </p>
      ) : null}

      <Sheet open={hoja} onClose={cerrar} label="Apariencia" className={a.hoja} devolverFoco={() => fila.current}>
        <HojaDeApariencia tema={tema} alElegir={elegir} alCerrar={cerrar} />
      </Sheet>
    </section>
  );
}

/** Lo que dice el pie del grupo según cómo estén los avisos en este dispositivo. */
function pieDeAvisos(status: PushOptInStatus, detail: string | null, entrenador: string | null): string {
  switch (status) {
    case "unsupported":
      return "Este navegador no admite avisos. Instala la app para recibirlos.";
    case "denied":
      return "Los avisos están bloqueados en los permisos del navegador. Actívalos allí para recibirlos.";
    case "pending-server":
      return detail ?? "Se activarán en cuanto el servidor esté listo.";
    case "error":
      return detail ?? "No se han podido activar. Vuelve a intentarlo.";
    default:
      return `Te llegan aunque no tengas Nexo abierto: cambios en tu plan y mensajes de ${entrenador ?? "tu entrenador"}.`;
  }
}

const TONO_DEL_PIE: Partial<Record<PushOptInStatus, string>> = {
  denied: a.pieAviso,
  "pending-server": a.pieAviso,
  error: a.pieError,
};

/* ── La hoja ─────────────────────────────────────────────────────────────── */

function HojaDeApariencia({
  tema,
  alElegir,
  alCerrar,
}: {
  tema: Tema;
  alElegir: (t: Tema) => void;
  alCerrar: () => void;
}) {
  const id = useId();
  // «Ahora mismo, oscuro»: el pie de «Sistema» dice lo que está viendo.
  const oscuro = useSyncExternalStore(alCambiarElSistema, sistemaEnOscuro, () => false);
  const opciones = useRef<Array<HTMLButtonElement | null>>([]);

  // Un grupo de radios: las flechas cambian la elección y llevan el foco.
  const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
    const paso = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (paso === 0) return;
    e.preventDefault();
    const i = (TEMAS.indexOf(tema) + paso + TEMAS.length) % TEMAS.length;
    alElegir(TEMAS[i]);
    opciones.current[i]?.focus();
  };

  return (
    <>
      <div className={a.hojaCabecera}>
        <span />
        <h2 id={`${id}-titulo`} className={a.hojaTitulo}>
          Apariencia
        </h2>
        <button type="button" onClick={alCerrar} className={cn(a.listo, "pulsable")}>
          Listo
        </button>
      </div>
      <div role="radiogroup" aria-labelledby={`${id}-titulo`} aria-describedby={`${id}-pie`} className={a.temas} onKeyDown={alTeclear}>
        {TEMAS.map((t, i) => (
          <button
            key={t}
            ref={(el) => {
              opciones.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={t === tema}
            tabIndex={t === tema ? 0 : -1}
            onClick={() => alElegir(t)}
            className={a.tema}
          >
            <Miniatura tema={t} />
            <span>{NOMBRE_DEL_TEMA[t]}</span>
            <span className={a.marca} aria-hidden>
              <Check strokeWidth={3} />
            </span>
          </button>
        ))}
      </div>
      <p id={`${id}-pie`} className={a.hojaPie} aria-live="polite">
        {tema === "sistema"
          ? `Sigue el modo de tu dispositivo. Ahora mismo, ${oscuro ? "oscuro" : "claro"}.`
          : tema === "claro"
            ? "Nexo se verá siempre en claro."
            : "Nexo se verá siempre en oscuro."}
      </p>
    </>
  );
}

/** La pantalla en pequeño de cada tema; la de «Sistema», mitad y mitad. */
function Miniatura({ tema }: { tema: Tema }) {
  if (tema === "sistema") {
    return (
      <span className={a.mini} aria-hidden>
        <span className={cn(a.mitad, a.miniClaro)}>
          <Capas />
        </span>
        <span className={cn(a.mitad, a.mitadDerecha, a.miniOscuro)}>
          <span className={a.corrida}>
            <Capas />
          </span>
        </span>
      </span>
    );
  }
  return (
    <span className={cn(a.mini, tema === "claro" ? a.miniClaro : a.miniOscuro)} aria-hidden>
      <Capas />
    </span>
  );
}

function Capas() {
  return (
    <>
      <i className={a.capaTitulo} />
      <i className={a.capaTarjeta1} />
      <i className={a.capaTarjeta2} />
    </>
  );
}
