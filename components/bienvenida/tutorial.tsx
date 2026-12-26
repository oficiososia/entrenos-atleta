"use client";

/**
 * El tutorial: un RECORRIDO por las pantallas de verdad. Cada paso lleva a una
 * pantalla, ilumina un elemento suyo (el resto se oscurece) y lo explica en un
 * globo con «Atrás / Siguiente» y «Saltar». Los pasos, en `recorrido.ts`; el
 * estado (visto o no, abierto o no), en `tutorial-estado.ts`.
 *
 * Sale SOLO la primera vez que el atleta entra en la app en este dispositivo y
 * se repite desde Ajustes («Ver el tutorial», `ver-tutorial.tsx`). Se monta en
 * el shell de `(app)` (`components/layout/app-shell-wrapper.tsx`), que no se
 * desmonta al navegar: por eso puede cambiar de pantalla sin perderse.
 *
 * Cómo encuentra el elemento: navega a la ruta del paso, espera hasta 3 s a que
 * aparezca un `data-tour` visible con su ancla, lo trae a la vista y lo mide
 * (y lo vuelve a medir si la ventana cambia). Si no aparece —hoy no hay
 * entreno, la semana va vacía— el globo sale igual, sin foco: el recorrido no
 * se atasca nunca.
 *
 * Accesibilidad: es un `<dialog>` nativo a pantalla completa abierto con
 * `showModal()`: la página de debajo queda inerte (no se toca nada por error),
 * el foco no sale y Escape lo cierra. El globo se anuncia con su título y
 * «3 de 10»; las flechas del teclado avanzan y retroceden.
 *
 * Movimiento (fase 5): al cambiar de paso dentro de la MISMA pantalla, el foco
 * se desliza hasta el elemento nuevo animando solo `translate` (su tamaño se
 * pone de golpe: escalarlo deformaría el radio y el borde del hueco; ver
 * `tutorial.module.css`). Al cambiar de pantalla no hay nada desde donde
 * deslizarse: velo mientras busca y el foco aparece en su sitio. El globo
 * entra con un fundido corto en cada paso. Con `prefers-reduced-motion`, el
 * foco salta sin desplazarse, el globo solo funde y el scroll no es suave.
 *
 * Al cerrarlo (Saltar, Escape o Terminar) la pantalla vuelve arriba
 * (`volver-arriba.ts`): los pasos la bajaron para centrar cada elemento.
 *
 * Aspecto (Amanecer, 2-nov): el globo es vidrio, «Siguiente» va en oro y una
 * barra en `--meta` cuenta el avance; el hueco lleva el filo en latón.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";

import { buttonClassName } from "@/components/ui/button-clases";
import { GLOSARIO } from "@/lib/ayuda/glosario";
import { RELOJ_APAGADO, type EstadoDelReloj } from "@/lib/intervals-icu/reloj-automatico";

import { RECORRIDO, recorridoSegun, selectorDe } from "./recorrido";
import {
  abrirTutorial,
  cerrarTutorial,
  rutaAbreElTutorial,
  suscribirTutorial,
  tutorialAbierto,
  tutorialVisto,
} from "./tutorial-estado";
import { volverArriba } from "./volver-arriba";
import styles from "./tutorial.module.css";

const TOTAL = RECORRIDO.length;
/** Lo que se espera a que el elemento aparezca tras navegar. */
const ESPERA_MS = 3_000;
/**
 * Lo que se espera a un elemento que puede no existir (`siNoEsta: "saltar"`):
 * va en la misma pantalla que el paso anterior, ya cargada, y cada segundo de
 * más es un parón antes de saltarlo.
 */
const ESPERA_SALTABLE_MS = 1_200;
/** Aire alrededor del elemento iluminado, y separación con el globo. */
const AIRE = 8;
const MARGEN = 12;

type Caja = { top: number; left: number; width: number; height: number };
type Medida = { paso: number; caja: Caja | null; ruta: string; vuelta: number };
const SIN_MEDIDA: Medida = { paso: -1, caja: null, ruta: "", vuelta: 0 };

function sinMovimiento(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
}

/** El primer elemento VISIBLE con esa ancla (la barra lateral y la inferior pueden tener la misma). */
function buscar(ancla: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(selectorDe(ancla))) {
    if (el.getClientRects().length > 0) return el;
  }
  return null;
}

function cajaDe(el: HTMLElement): Caja {
  const r = el.getBoundingClientRect();
  return { top: r.top - AIRE, left: r.left - AIRE, width: r.width + 2 * AIRE, height: r.height + 2 * AIRE };
}

/**
 * `reloj`: el interruptor del reloj automático (lo lee el layout de la app).
 * Solo cambia los textos de dos pasos (`recorridoSegun`); los pasos y su
 * número, nunca.
 */
export function Tutorial({ reloj = RELOJ_APAGADO }: { reloj?: EstadoDelReloj }) {
  const pathname = usePathname();
  const router = useRouter();
  const abierto = useSyncExternalStore(suscribirTutorial, tutorialAbierto, () => false);
  const dialogo = useRef<HTMLDialogElement>(null);
  const globo = useRef<HTMLDivElement>(null);
  const siguiente = useRef<HTMLButtonElement>(null);
  const objetivo = useRef<HTMLElement | null>(null);
  /** Hacia dónde se va: un paso que se salta (`siNoEsta: "saltar"`) sigue en esa dirección. */
  const direccion = useRef<1 | -1>(1);
  /** Se ha pulsado «Terminar» y aún no se ha llegado a «Hoy». */
  const arribaEnHoy = useRef(false);
  const [paso, setPaso] = useState(0);
  // La medida lleva el paso al que pertenece: al cambiar de paso, la vieja deja
  // de valer sola (sin vaciarla a mano). También la pantalla donde se midió
  // (el foco viejo sigue valiendo mientras se busca el nuevo en ESA pantalla:
  // es desde donde se desliza) y cuántas veces se ha enseñado un paso
  // (`vuelta`: su paridad reinicia el fundido del globo, ver el CSS).
  const [medida, setMedida] = useState<Medida>(SIN_MEDIDA);
  const [topGlobo, setTopGlobo] = useState<number | null>(null);
  const caja = medida.paso === paso ? medida.caja : null;
  const buscando = medida.paso !== paso;
  // El foco: el del paso, o mientras se busca, el anterior si seguimos en su
  // pantalla. Al cambiar de pantalla, velo hasta encontrar el nuevo.
  const cajaFoco = medida.ruta === pathname ? medida.caja : null;

  const pasos = useMemo(() => recorridoSegun(reloj), [reloj]);
  const p = pasos[paso];
  const ultimo = paso === TOTAL - 1;

  // La primera vez, en «Hoy» (`rutaAbreElTutorial`): si se entra por un enlace
  // profundo, espera a la siguiente visita a «Hoy» sin secuestrar el destino
  // (QA 9-nov, MAS-10). Una vez por carga: cerrarlo lo da por visto.
  const ofrecido = useRef(false);
  useEffect(() => {
    if (ofrecido.current || !rutaAbreElTutorial(pathname) || tutorialVisto()) return;
    ofrecido.current = true;
    abrirTutorial();
  }, [pathname]);

  // El estado manda sobre el `<dialog>`. Abrir es empezar por el principio.
  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (abierto && !d.open) {
      direccion.current = 1;
      setPaso(0);
      // Sin restos de la vez anterior: el foco no puede salir donde se quedó.
      setMedida(SIN_MEDIDA);
      d.showModal();
    } else if (!abierto && d.open) {
      d.close();
    }
  }, [abierto]);

  // Escape (o cualquier cierre nativo) también lo da por visto.
  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    const alCerrar = () => {
      if (!tutorialAbierto()) return; // ya lo cerró un botón, que hace lo suyo
      cerrarTutorial();
      volverArriba(!sinMovimiento());
    };
    d.addEventListener("close", alCerrar);
    return () => d.removeEventListener("close", alCerrar);
  }, []);

  // «Terminar» lleva a «Hoy»: se sube al LLEGAR, de golpe y antes de pintar. Subir
  // antes movería la pantalla de la que se sale.
  useLayoutEffect(() => {
    if (!arribaEnHoy.current || pathname !== "/") return;
    arribaEnHoy.current = false;
    volverArriba(false);
  }, [pathname]);

  // Cada paso: a su pantalla, y a buscar su elemento.
  useEffect(() => {
    if (!abierto) return;
    objetivo.current = null;
    if (pathname !== p.ruta) {
      router.push(p.ruta);
      return; // el efecto vuelve a correr con la ruta nueva
    }
    let vivo = true;
    const hasta = Date.now() + (p.siNoEsta === "saltar" ? ESPERA_SALTABLE_MS : ESPERA_MS);
    const intentar = () => {
      if (!vivo) return;
      const el = buscar(p.ancla);
      if (el) {
        objetivo.current = el;
        el.scrollIntoView({ block: "center", behavior: sinMovimiento() ? "auto" : "smooth" });
        // Tras el desplazamiento (suave: ~300 ms), se mide.
        window.setTimeout(
          () => vivo && setMedida((m) => ({ paso, caja: cajaDe(el), ruta: p.ruta, vuelta: m.vuelta + 1 })),
          sinMovimiento() ? 0 : 350,
        );
      } else if (Date.now() < hasta) {
        window.setTimeout(intentar, 120);
      } else if (p.siNoEsta === "saltar" && paso + direccion.current >= 0 && paso + direccion.current < TOTAL) {
        setPaso(paso + direccion.current); // no existe ahora: al siguiente en la misma dirección
      } else {
        // Sin elemento: el globo sale abajo, sin foco.
        setMedida((m) => ({ paso, caja: null, ruta: p.ruta, vuelta: m.vuelta + 1 }));
      }
    };
    window.setTimeout(intentar, 0);
    return () => {
      vivo = false;
    };
  }, [abierto, paso, pathname, p.ruta, p.ancla, p.siNoEsta, router]);

  // Si la ventana cambia (girar el móvil, el teclado), se vuelve a medir.
  useEffect(() => {
    if (!abierto) return;
    const medir = () => {
      const el = objetivo.current;
      if (el) setMedida((m) => ({ ...m, caja: cajaDe(el) }));
    };
    window.addEventListener("resize", medir);
    window.addEventListener("scroll", medir, true);
    return () => {
      window.removeEventListener("resize", medir);
      window.removeEventListener("scroll", medir, true);
    };
  }, [abierto]);

  // El globo, debajo del elemento si cabe; si no, encima; sin elemento, abajo del todo.
  useLayoutEffect(() => {
    const g = globo.current;
    if (!g || !caja) {
      setTopGlobo(null);
      return;
    }
    const alto = g.offsetHeight;
    const vh = window.innerHeight;
    const debajo = caja.top + caja.height + MARGEN;
    const encima = caja.top - MARGEN - alto;
    setTopGlobo(
      debajo + alto <= vh - MARGEN ? debajo : encima >= MARGEN ? encima : Math.max(MARGEN, vh - alto - MARGEN),
    );
  }, [caja, paso]);

  // El foco, en «Siguiente» en cuanto el paso está listo.
  useEffect(() => {
    if (abierto && !buscando) siguiente.current?.focus({ preventScroll: true });
  }, [abierto, buscando, paso]);

  const avanzar = useCallback(() => {
    if (ultimo) {
      cerrarTutorial();
      if (pathname === "/") volverArriba(!sinMovimiento());
      else arribaEnHoy.current = true;
      router.push("/");
    } else {
      direccion.current = 1;
      setPaso((n) => Math.min(n + 1, TOTAL - 1));
    }
  }, [ultimo, pathname, router]);

  const saltar = useCallback(() => {
    cerrarTutorial();
    volverArriba(!sinMovimiento()); // se queda en esta pantalla
  }, []);

  const retroceder = useCallback(() => {
    direccion.current = -1;
    setPaso((n) => Math.max(n - 1, 0));
  }, []);

  const alTeclear = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      avanzar();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      retroceder();
    }
  };

  return (
    <dialog
      ref={dialogo}
      className={styles.dialogo}
      // Anclado en las transiciones entre pantallas (`app/globals.css`,
      // «ANCLADOS»): el recorrido cambia de pantalla con el diálogo abierto, y
      // sin nombre propio la pantalla que entra se pintaría encima del velo.
      style={{ viewTransitionName: "tutorial" }}
      aria-labelledby="tutorial-titulo"
      aria-describedby="tutorial-texto"
      onKeyDown={alTeclear}
    >
      {abierto ? (
        <>
          {/* Con `key`: el foco y el velo son nodos distintos. Sin ella React
              reutilizaría el mismo `<div>` y el foco recién llegado se
              deslizaría desde la esquina (0,0) del velo. */}
          {cajaFoco ? (
            <div
              key="foco"
              className={styles.foco}
              // Posición por `translate` (se anima, ver el CSS) hasta el
              // CENTRO del elemento; el `-50%` es del propio foco. El tamaño se
              // pone de golpe: así el hueco ya mide lo del destino y viaja
              // hasta él sin deformarse.
              style={{
                width: cajaFoco.width,
                height: cajaFoco.height,
                translate: `calc(${cajaFoco.left + cajaFoco.width / 2}px - 50%) calc(${cajaFoco.top + cajaFoco.height / 2}px - 50%)`,
              }}
              aria-hidden
            />
          ) : (
            <div key="velo" className={styles.velo} aria-hidden />
          )}

          <div
            ref={globo}
            className={`vidrio ${styles.globo}`}
            style={topGlobo != null ? { top: topGlobo } : { bottom: "calc(env(safe-area-inset-bottom, 0px) + 24px)" }}
            // Solo se esconde un paso que PUEDE saltarse; los demás enseñan su
            // tarjeta ya, abajo, mientras llega la pantalla: antes quedaba el
            // velo 1-2 s sin nada (QA 8-nov, hallazgo a).
            data-buscando={(buscando && p.siNoEsta === "saltar") || undefined}
            data-vuelta={medida.vuelta % 2}
          >
            <div className={styles.cabecera}>
              <span className={styles.contador} aria-live="polite" aria-atomic="true">
                {paso + 1} de {TOTAL}
              </span>
              <button type="button" className={`pulsable ${styles.saltar}`} onClick={saltar}>
                Saltar
              </button>
            </div>
            <span className={styles.avance} aria-hidden>
              <i style={{ "--avance": (paso + 1) / TOTAL } as React.CSSProperties} />
            </span>
            <h2 id="tutorial-titulo" className={styles.titulo}>
              {p.titulo}
            </h2>
            <p id="tutorial-texto" className={styles.texto}>
              {p.texto}
            </p>
            {p.termino ? (
              <p className={styles.glosa}>
                <b>{GLOSARIO[p.termino].nombre}:</b> {GLOSARIO[p.termino].definicion}
              </p>
            ) : null}
            {/* El enlace del paso (la guía, en el último): cierra el recorrido y va allí. */}
            {p.enlace ? (
              <button
                type="button"
                className={`${buttonClassName({ variant: "tertiary", size: "sm" })} self-start`}
                onClick={() => {
                  cerrarTutorial();
                  router.push(p.enlace!.href);
                }}
              >
                {p.enlace.texto}
              </button>
            ) : null}
            {/* «Atrás» y «Siguiente» en la forma común de la pareja principal
                (pulido 9-nov, C-29): la píldora `grande` en oro y su `outline`
                al lado, a medias del ancho. Antes eran píldoras de 44 propias,
                el único oro de 44 de la app. */}
            <div className={styles.pie}>
              {paso > 0 ? (
                <button type="button" className={buttonClassName({ variant: "outline", size: "grande" })} onClick={retroceder}>
                  <ArrowLeft className="size-5" aria-hidden />
                  Atrás
                </button>
              ) : null}
              <button ref={siguiente} type="button" className={buttonClassName({ variant: "oro", size: "grande" })} onClick={avanzar}>
                {ultimo ? "Terminar" : "Siguiente"}
                {!ultimo && <ArrowRight className="size-5" aria-hidden />}
              </button>
            </div>
          </div>
        </>
      ) : null}
    </dialog>
  );
}
