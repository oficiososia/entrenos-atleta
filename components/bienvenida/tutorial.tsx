"use client";

/**
 * Tutorial de bienvenida: cuatro pantallas deslizables con lo esencial de la
 * app (Hoy, Calendario, el reloj y Perfil). Sale SOLO la primera vez que el
 * atleta entra en la app en este dispositivo y se puede volver a ver desde
 * Ajustes («Ver el tutorial», `ver-tutorial.tsx`). El estado, en
 * `tutorial-estado.ts`.
 *
 * Dónde se monta: en el shell de `(app)` (`components/layout/app-shell-wrapper.tsx`).
 * Así no existe en `/alta/*`, `/poner-contrasena`, `/login` ni en nada fuera
 * de `(app)`; y `rutaAdmiteTutorial` lo vuelve a comprobar por si algún día
 * cambia el layout.
 *
 * Accesibilidad: es un `<dialog>` nativo abierto con `showModal()`, así que el
 * resto de la página queda inerte (el foco no puede salir) y Escape lo cierra.
 * El paso se anuncia («2 de 4») con una región `aria-live`. Las diapositivas
 * que no se ven van con `aria-hidden`. Con `prefers-reduced-motion` el paso de
 * una a otra es un salto, sin desplazamiento.
 *
 * Sin vídeos ni imágenes: tipografía, iconos de lucide y dibujos SVG con los
 * tokens, que siguen al tema claro y al oscuro solos.
 */

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ArrowRight, CalendarDays, CalendarRange, ChevronRight, Plug, UserRound, Watch } from "lucide-react";

import { COMPLIANCE_SWATCH } from "@/components/calendario/compliance";
import { NAV_PRINCIPAL } from "@/components/layout/nav-config";

import {
  abrirTutorial,
  cerrarTutorial,
  rutaAdmiteTutorial,
  suscribirTutorial,
  tutorialAbierto,
  tutorialVisto,
} from "./tutorial-estado";
import styles from "./tutorial.module.css";

/** Si algún día Perfil es pestaña, el tutorial lo dice así; si no, señala la inicial. */
const PERFIL_ES_PESTANA = NAV_PRINCIPAL.some((i) => i.href === "/perfil");

interface Diapositiva {
  kicker: string;
  titulo: string;
  texto: ReactNode;
  dibujo: ReactNode;
}

const DIAPOSITIVAS: Diapositiva[] = [
  {
    kicker: "Hoy",
    titulo: "Tu entreno del día",
    texto: (
      <>
        Al abrir la app, lo que toca hoy y cómo va tu semana. Cuando acabes, toca <b>Marcar hecho</b> y,
        en <b>Añadir cómo fue</b>, cuéntale a tu entrenador qué tal te ha ido.
      </>
    ),
    dibujo: <DibujoHoy />,
  },
  {
    kicker: "Calendario",
    titulo: "Tus semanas, de un vistazo",
    texto: <>Cada semana con sus entrenos y, por colores, cómo los has cumplido:</>,
    dibujo: <DibujoCalendario />,
  },
  {
    kicker: "Tu reloj",
    titulo: "Los entrenos, en tu reloj",
    texto: (
      <>
        Conecta intervals.icu y tus entrenos llegarán solos al reloj; lo que hagas volverá aquí. Se hace una
        vez, en <b>Ajustes → Integraciones</b>, paso a paso.
      </>
    ),
    dibujo: <DibujoReloj />,
  },
  {
    kicker: "Perfil",
    titulo: "Tu perfil y tus ajustes",
    texto: PERFIL_ES_PESTANA ? (
      <>
        En la pestaña <b>Perfil</b> están tus objetivos, tu disponibilidad y los ajustes de la app.
      </>
    ) : (
      <>
        Toca tu inicial, arriba a la derecha (en el ordenador, abajo en la barra lateral): ahí están tu perfil,
        tu disponibilidad y los ajustes de la app.
      </>
    ),
    dibujo: <DibujoPerfil />,
  },
];

const TOTAL = DIAPOSITIVAS.length;

function sinMovimiento(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
}

export function Tutorial() {
  const pathname = usePathname();
  const abierto = useSyncExternalStore(suscribirTutorial, tutorialAbierto, () => false);
  const dialogo = useRef<HTMLDialogElement>(null);
  const pista = useRef<HTMLDivElement>(null);
  const siguiente = useRef<HTMLButtonElement>(null);
  const [paso, setPaso] = useState(0);

  // La primera vez, al entrar. Solo al montar el shell: navegar entre
  // pestañas no lo vuelve a comprobar.
  useEffect(() => {
    if (rutaAdmiteTutorial(pathname) && !tutorialVisto()) abrirTutorial();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // El estado manda sobre el `<dialog>`.
  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (abierto && !d.open) {
      setPaso(0);
      pista.current?.scrollTo({ left: 0 });
      d.showModal();
      // El foco, en «Siguiente» y no en «Saltar» (el primero del DOM): lo
      // normal es avanzar, y Enter no debería saltarse el tutorial.
      siguiente.current?.focus();
    } else if (!abierto && d.open) {
      d.close();
    }
  }, [abierto]);

  // Escape (o cualquier cierre nativo) también lo da por visto.
  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    const alCerrar = () => {
      if (tutorialAbierto()) cerrarTutorial();
    };
    d.addEventListener("close", alCerrar);
    return () => d.removeEventListener("close", alCerrar);
  }, []);

  const ir = useCallback((i: number) => {
    const p = pista.current;
    setPaso(i);
    p?.scrollTo({ left: i * p.clientWidth, behavior: sinMovimiento() ? "auto" : "smooth" });
  }, []);

  // El dedo también pasa diapositivas: el paso sale de dónde se ha quedado la pista.
  const alDeslizar = useCallback(() => {
    const p = pista.current;
    if (!p || p.clientWidth === 0) return;
    const i = Math.round(p.scrollLeft / p.clientWidth);
    setPaso((antes) => (antes === i ? antes : Math.min(Math.max(i, 0), TOTAL - 1)));
  }, []);

  const ultimo = paso === TOTAL - 1;

  return (
    <dialog ref={dialogo} className={styles.dialogo} aria-label="Bienvenida a la app">
      <div className={styles.marco}>
        <div className={styles.cabecera}>
          <span className={styles.contador} aria-live="polite" aria-atomic="true">
            <span className="sr-only">Paso </span>
            {paso + 1} de {TOTAL}
            <span className="sr-only">: {DIAPOSITIVAS[paso].titulo}</span>
          </span>
          {!ultimo && (
            <button type="button" className={styles.saltar} onClick={cerrarTutorial}>
              Saltar
            </button>
          )}
        </div>

        <div ref={pista} className={styles.pista} onScroll={alDeslizar}>
          {DIAPOSITIVAS.map((d, i) => (
            <section key={d.kicker} className={styles.diapositiva} aria-hidden={i !== paso} aria-label={d.titulo}>
              <div className={styles.dibujo}>{d.dibujo}</div>
              <p className={styles.kicker}>{d.kicker}</p>
              <h2 className={styles.titulo}>{d.titulo}</h2>
              <p className={styles.texto}>{d.texto}</p>
              {i === 1 && <Leyenda />}
            </section>
          ))}
        </div>

        <div className={styles.pie}>
          <div className={styles.puntos} aria-hidden>
            {DIAPOSITIVAS.map((d, i) => (
              <span key={d.kicker} className={i === paso ? styles.puntoOn : styles.punto} />
            ))}
          </div>
          <button
            type="button"
            className={styles.siguiente}
            ref={siguiente}
            onClick={() => (ultimo ? cerrarTutorial() : ir(paso + 1))}
          >
            {ultimo ? "Empezar" : "Siguiente"}
            {!ultimo && <ArrowRight className="size-4" aria-hidden />}
          </button>
        </div>
      </div>
    </dialog>
  );
}

/* ─────────────────────────────────────────────────────────────  Dibujos */

const S = {
  superficie: { fill: "var(--color-surface)", stroke: "var(--color-border)" },
  tenue: { fill: "var(--color-surface-2)" },
  linea: { fill: "var(--color-border)" },
  tinta: { fill: "var(--color-brand-solid)" },
  texto: { fill: "var(--color-fg)" },
} as const;

/** Una tarjeta de «Hoy» en pequeño: título, la estructura y el botón de tinta. */
function DibujoHoy() {
  return (
    <svg viewBox="0 0 240 150" className={styles.svg} aria-hidden>
      <rect x="20" y="8" width="200" height="134" rx="12" style={S.superficie} />
      <rect x="36" y="24" width="56" height="7" rx="3.5" style={{ fill: "var(--color-success)" }} />
      <rect x="36" y="40" width="120" height="12" rx="4" style={S.texto} />
      <rect x="36" y="62" width="80" height="6" rx="3" style={S.linea} />
      <rect x="36" y="74" width="96" height="6" rx="3" style={S.linea} />
      <rect x="36" y="86" width="64" height="6" rx="3" style={S.linea} />
      <rect x="36" y="106" width="118" height="24" rx="7" style={S.tinta} />
      <path d="M78 118l4 4 8-8" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--color-brand-fg)" }} />
      <rect x="96" y="115" width="44" height="6" rx="3" style={{ fill: "var(--color-brand-fg)" }} />
      <rect x="162" y="106" width="42" height="24" rx="7" style={{ ...S.superficie, fill: "transparent" }} />
    </svg>
  );
}

const SEMANA_DIBUJO = ["ok", "ok", null, "partial", "ok", "missed", "off"] as const;

/** Una semana del calendario: siete días con el color de su cumplimiento. */
function DibujoCalendario() {
  return (
    <svg viewBox="0 0 240 150" className={styles.svg} aria-hidden>
      <rect x="10" y="18" width="220" height="114" rx="12" style={S.superficie} />
      {SEMANA_DIBUJO.map((k, i) => {
        const x = 22 + i * 30;
        return (
          <g key={i}>
            <rect x={x} y="32" width="18" height="6" rx="3" style={S.linea} />
            <rect x={x} y="48" width="18" height="70" rx="6" style={S.tenue} />
            {k && (
              <rect
                x={x + 5}
                y={k === "missed" ? 92 : k === "partial" ? 76 : 62}
                width="8"
                height={k === "missed" ? 18 : k === "partial" ? 34 : 48}
                rx="4"
                style={{ fill: COMPLIANCE_SWATCH[k].color }}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** Del calendario al reloj pasando por intervals.icu, con iconos sueltos. */
function DibujoReloj() {
  return (
    <div className={styles.cadena} aria-hidden>
      <CalendarDays className={styles.cadenaIcono} strokeWidth={1.5} />
      <ChevronRight className={styles.cadenaFlecha} />
      <span className={styles.cadenaEtiqueta}>intervals.icu</span>
      <ChevronRight className={styles.cadenaFlecha} />
      <Watch className={styles.cadenaIcono} strokeWidth={1.5} />
    </div>
  );
}

/** La lista de Ajustes en pequeño: lo que hay detrás de tu inicial. */
function DibujoPerfil() {
  const filas = [
    { icono: UserRound, texto: "Mi perfil" },
    { icono: CalendarRange, texto: "Disponibilidad" },
    { icono: Plug, texto: "Integraciones" },
  ];
  return (
    <div className={styles.lista} aria-hidden>
      {filas.map(({ icono: Icono, texto }) => (
        <div key={texto} className={styles.fila}>
          <Icono className="size-4 shrink-0" />
          <span>{texto}</span>
          <ChevronRight className="ml-auto size-3.5 shrink-0" />
        </div>
      ))}
    </div>
  );
}

/** Los cuatro colores que importan, dichos con palabras (el color nunca va solo). */
function Leyenda() {
  return (
    <ul className={styles.leyenda}>
      {(["ok", "partial", "off", "missed"] as const).map((k) => (
        <li key={k}>
          <span className={styles.leyendaPunto} style={{ background: COMPLIANCE_SWATCH[k].color }} aria-hidden />
          {COMPLIANCE_SWATCH[k].label}
        </li>
      ))}
    </ul>
  );
}
