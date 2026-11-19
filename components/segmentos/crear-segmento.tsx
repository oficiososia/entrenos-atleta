"use client";

import { useDeferredValue, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from "lucide-react";

import { trazaDeLaFila } from "@/lib/actividades/traza-resumida";
import { cajaDe, coleccionDelMapa, lineaDelMapa, puntoDelMapa, type CajaDelMapa, type PuntoDelMapa } from "@/lib/mapa/geometria";
import { decodificarRuta } from "@/lib/rutas/forma-de-la-ruta";
import { cortarLinea, formaDelSegmento, lineaDeLaRuta, lineaDeLaTraza } from "@/lib/segmentos/cortar";
import { instanteALaDistancia, medidasDelTrozo } from "@/lib/segmentos/medidas";
import { acercar, ajustar, alejar, estaAlMinimo, estaEntero, PASO_LARGO_M, PASO_M, trazoDelPerfil, ventanaTrasSoltar, type Tramo } from "@/lib/segmentos/perfil";
import { kmSolos, medidasDelSegmento, reloj } from "@/lib/segmentos/resumen";
import { LIMITES_DE_SEGMENTO, type DeporteDeSegmento } from "@/lib/segmentos/segmento";
import type { OrigenDeSegmentoNuevo } from "@/lib/segmentos/segmentos-queries";
import { buscarEnMisSalidas, crearSegmento } from "@/app/(app)/rutas/segmentos/actions";
import { Boton3d } from "@/components/mapa/boton-3d";
import { MapaBase, type CapaDelMapa, type ToqueEnElMapa } from "@/components/mapa/mapa-base";
import { Button } from "@/components/ui/button";
import { Campo, Input } from "@/components/ui/input";
import rutas from "@/components/rutas/mis-rutas.module.css";
import { cn } from "@/lib/utils";

import styles from "./segmentos.module.css";

/**
 * CREAR UN SEGMENTO (`/rutas/segmentos/nuevo?actividad=…` o `?ruta=…`): el
 * atleta marca el principio y el final sobre el PERFIL de una salida suya o de
 * una ruta guardada de «Mis rutas» con dos tiradores y le pone nombre. Es LA
 * pantalla de crear para los dos orígenes: lo único que cambia es de dónde
 * sale la línea (la traza resumida de la actividad o los puntos de la ruta) y
 * que una ruta no tiene tiempo (nadie la ha recorrido todavía).
 *
 * De arriba abajo en el teléfono:
 *   1. el mapa — el recorrido entero, fino y gris; el trozo elegido, grueso;
 *      tocar la línea lleva ahí el extremo más cercano;
 *   2. el perfil (112 px) con los dos tiradores (44 px de zona de toque) y el
 *      trozo sombreado; sin altitud, una barra de distancia. El dedo que pasa
 *      por el perfil sigue bajando la página; el que coge un tirador, lo mueve;
 *   3. el ajuste fino: «Inicio ‹ ›» y «Fin ‹ ›», 10 m por toque (mantener:
 *      100 m), y − + para acercar el perfil. Al soltar un tirador, si el trozo
 *      se ve pequeño, el perfil se acerca solo (`ventanaTrasSoltar`);
 *   4. las cifras del trozo: largo, pendiente, desnivel y, de una actividad,
 *      el tiempo de ESE día; de una ruta, el atajo «La ruta entera»;
 *   5. el nombre y «Guardar» (apagado sin nombre o con menos de 200 m).
 *
 * LO QUE VIAJA AL GUARDAR: la actividad o la ruta y las DOS DISTANCIAS. Las coordenadas
 * no salen de aquí: la forma la corta el servidor. Lo que esta pantalla enseña
 * (largo, pendiente, desnivel) lo calcula con las mismas funciones que el
 * servidor (`cortar.ts`), así que es lo que se va a guardar.
 *
 * Tras guardar, la búsqueda en sus salidas sigue aquí (por tandas) y al acabar
 * abre la ficha. Si se va antes, la ficha deja seguirla.
 */
const COLOR_DEL_DEPORTE: Record<DeporteDeSegmento, string> = { bici: "var(--discipline-ciclismo)", carrera: "var(--discipline-carrera)" };

/** El aire del encuadre: más arriba, para que el principio del trozo no quede debajo del chip «3D». */
const MARGEN_DEL_MAPA = { top: 64, right: 40, bottom: 40, left: 40 };

/** En cuántos trozos tocables se parte el recorrido en el mapa (cada uno sabe a qué distancia está). */
const TROZOS_TOCABLES = 300;
const ANCHO = 600;
const ALTO = 112;
/** Tandas seguidas de la búsqueda como mucho. */
const TANDAS_MAXIMAS = 100;

type Extremo = "inicio" | "fin";

const kmDe = (m: number) => `${kmSolos(m)} km`;

export function CrearSegmento({ origen }: { origen: OrigenDeSegmentoNuevo }) {
  const router = useRouter();
  // De una actividad, su traza (con el tiempo de ese día); de una ruta, solo su línea.
  const traza = useMemo(() => (origen.de === "actividad" ? trazaDeLaFila(origen.traza) : null), [origen]);
  const linea = useMemo(() => {
    if (origen.de === "ruta") return lineaDeLaRuta(decodificarRuta(origen.puntos, origen.alturas));
    return traza ? lineaDeLaTraza(traza) : null;
  }, [origen, traza]);
  const vertices = useMemo<PuntoDelMapa[]>(() => (linea ? linea.lat.map((lat, i) => [lat, linea.lon[i]]) : []), [linea]);
  const total = linea && linea.d_m.length > 0 ? linea.d_m[linea.d_m.length - 1] : 0;
  // La altitud de cada punto, si la tiene entera.
  const alturas = useMemo(() => (linea?.ele && linea.ele.every((e) => e != null) ? (linea.ele as number[]) : null), [linea]);

  const [trozo, setTrozo] = useState<Tramo>(() => [ajustar(total / 3, total), ajustar((2 * total) / 3, total)]);
  const [ventana, setVentana] = useState<Tramo>([0, total]);
  // El mapa encuadra el recorrido entero hasta que se mueve un extremo; luego, el trozo (al soltar).
  const [encuadreDelTrozo, setEncuadreDelTrozo] = useState<CajaDelMapa | null>(null);
  const [nombre, setNombre] = useState("");
  const [fase, setFase] = useState<"quieto" | "guardando" | "buscando">("quieto");
  const [error, setError] = useState<string | null>(null);
  const pista = useRef<HTMLDivElement>(null);
  // El trozo, también a mano para los gestos (un arrastre y un «mantener» lo leen entre dos pintados).
  const ahora = useRef<Tramo>(trozo);
  const cogido = useRef<Extremo | null>(null);
  const repeticion = useRef<{ espera?: ReturnType<typeof setTimeout>; cada?: ReturnType<typeof setInterval>; salto: boolean }>({ salto: false });

  const [desde, hasta] = trozo;
  // Lo caro (cortar, medir, repintar el mapa) va un paso por detrás del dedo.
  const lento = useDeferredValue(trozo);
  const puntosDelTrozo = useMemo(() => (linea ? cortarLinea(linea, lento[0], lento[1]) : []), [linea, lento]);
  const forma = useMemo(() => formaDelSegmento(puntosDelTrozo), [puntosDelTrozo]);
  const tiempo = useMemo(() => {
    if (!traza) return null;
    return medidasDelTrozo(instanteALaDistancia(traza, lento[0], "sale"), instanteALaDistancia(traza, lento[1], "llega"))?.duracion_s ?? null;
  }, [traza, lento]);

  const todo = useMemo(() => cajaDe(vertices), [vertices]);
  const recorrido = useMemo(() => {
    if (!linea || vertices.length < 2) return null;
    // Trozos seguidos (comparten su vértice de unión); cada uno lleva la distancia de su mitad.
    const cada = Math.max(1, Math.ceil((vertices.length - 1) / TROZOS_TOCABLES));
    const trozos = [];
    for (let i = 0; i < vertices.length - 1; i += cada) {
      const j = Math.min(vertices.length - 1, i + cada);
      trozos.push(lineaDelMapa(vertices.slice(i, j + 1), { d: Math.round((linea.d_m[i] + linea.d_m[j]) / 2) }));
    }
    return coleccionDelMapa(trozos);
  }, [linea, vertices]);

  const capas = useMemo<CapaDelMapa[]>(() => {
    if (!recorrido) return [];
    const color = COLOR_DEL_DEPORTE[origen.deporte];
    const elegido: PuntoDelMapa[] = puntosDelTrozo.map((p) => [p.lat, p.lon]);
    const capas: CapaDelMapa[] = [{ tipo: "linea", id: "recorrido", datos: recorrido, color: "var(--color-fg-muted)", ancho: 2.5, opacidad: 0.7, tocable: true }];
    if (elegido.length >= 2) {
      capas.push(
        { tipo: "linea", id: "elegido", datos: lineaDelMapa(elegido), color, ancho: 5, funda: "var(--color-surface)" },
        { tipo: "puntos", id: "fin", datos: coleccionDelMapa([puntoDelMapa(elegido[elegido.length - 1])]), color: "var(--color-fg)", borde: "var(--color-surface)", radio: 6 },
        { tipo: "puntos", id: "inicio", datos: coleccionDelMapa([puntoDelMapa(elegido[0])]), color: "var(--color-surface)", borde: color, radio: 7 },
      );
    }
    return capas;
  }, [recorrido, puntosDelTrozo, origen.deporte]);

  const perfil = useMemo(() => (linea && alturas ? trazoDelPerfil(linea.d_m, alturas, ventana, ANCHO, ALTO) : null), [linea, alturas, ventana]);

  if (!linea || !todo || total < LIMITES_DE_SEGMENTO.largoMinM) {
    return <p className={`vidrio ${rutas.aviso}`}>{origen.de === "ruta" ? "Esta ruta" : "Esta actividad"} no tiene un recorrido del que sacar un segmento.</p>;
  }

  /** Al soltar: el perfil se acerca si hace falta y el mapa encuadra el trozo. */
  function soltar(t: Tramo) {
    setVentana((v) => ventanaTrasSoltar(v, t, total));
    const puntos = cortarLinea(linea!, t[0], t[1]).map((p): PuntoDelMapa => [p.lat, p.lon]);
    setEncuadreDelTrozo(cajaDe(puntos));
  }

  /** Lleva un extremo a `d` (ajustado a 10 m), sin cruzarse con el otro. */
  function mover(extremo: Extremo, d: number, alSoltar: boolean) {
    const x = ajustar(d, total);
    const [a, b] = ahora.current;
    const nuevo: Tramo = extremo === "inicio" ? [Math.max(0, Math.min(x, b - PASO_M)), b] : [a, Math.min(total, Math.max(x, a + PASO_M))];
    ahora.current = nuevo;
    setTrozo(nuevo);
    setError(null);
    if (alSoltar) soltar(nuevo);
  }

  /** El atajo de una ruta: de su primer metro al último (los extremos no se ajustan a 10 m: es la ruta tal cual). */
  function elegirTodo() {
    const todoElRecorrido: Tramo = [0, total];
    ahora.current = todoElRecorrido;
    setTrozo(todoElRecorrido);
    setVentana(todoElRecorrido);
    setEncuadreDelTrozo(todo);
    setError(null);
  }

  const masCercano = (d: number): Extremo => (Math.abs(d - ahora.current[0]) <= Math.abs(d - ahora.current[1]) ? "inicio" : "fin");

  /** La distancia bajo el dedo, en la ventana del perfil. */
  function distanciaEn(clientX: number): number {
    const caja = pista.current!.getBoundingClientRect();
    const f = Math.max(0, Math.min(1, (clientX - caja.left) / Math.max(1, caja.width)));
    return ventana[0] + f * (ventana[1] - ventana[0]);
  }

  function alCogerTirador(e: PointerEvent<HTMLButtonElement>, extremo: Extremo) {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    cogido.current = extremo;
  }
  function alArrastrar(e: PointerEvent<HTMLButtonElement>) {
    if (cogido.current) mover(cogido.current, distanciaEn(e.clientX), false);
  }
  function alSoltarTirador(e: PointerEvent<HTMLButtonElement>) {
    if (!cogido.current) return;
    const extremo = cogido.current;
    cogido.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    mover(extremo, distanciaEn(e.clientX), true);
  }
  function alTeclear(e: KeyboardEvent<HTMLButtonElement>, extremo: Extremo) {
    const paso = e.shiftKey ? PASO_LARGO_M : PASO_M;
    const actual = extremo === "inicio" ? desde : hasta;
    const destino = { ArrowLeft: actual - paso, ArrowDown: actual - paso, ArrowRight: actual + paso, ArrowUp: actual + paso, Home: 0, End: total }[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    mover(extremo, destino, true);
  }

  function alTocarElMapa(toque: ToqueEnElMapa | null) {
    const d = Number(toque?.propiedades.d);
    if (toque?.capa === "recorrido" && Number.isFinite(d)) mover(masCercano(d), d, true);
  }

  // ‹ ›: un toque, 10 m; mantener, 100 m cada vez.
  function paso(extremo: Extremo, sentido: 1 | -1, largo: boolean, alSoltar: boolean) {
    const actual = extremo === "inicio" ? ahora.current[0] : ahora.current[1];
    mover(extremo, actual + sentido * (largo ? PASO_LARGO_M : PASO_M), alSoltar);
    // Mientras se mantiene, el perfil sigue al trozo; el mapa espera a que se suelte.
    if (!alSoltar) setVentana((v) => ventanaTrasSoltar(v, ahora.current, total));
  }
  function alMantener(extremo: Extremo, sentido: 1 | -1) {
    const r = repeticion.current;
    r.salto = false;
    clearTimeout(r.espera);
    clearInterval(r.cada);
    r.espera = setTimeout(() => {
      r.salto = true;
      r.cada = setInterval(() => paso(extremo, sentido, true, false), 140);
    }, 450);
  }
  function alDejar() {
    const r = repeticion.current;
    clearTimeout(r.espera);
    clearInterval(r.cada);
    if (r.salto) soltar(ahora.current);
  }
  function alPulsar(extremo: Extremo, sentido: 1 | -1) {
    // Si se mantuvo, ya saltó: este toque no cuenta.
    if (repeticion.current.salto) {
      repeticion.current.salto = false;
      return;
    }
    paso(extremo, sentido, false, true);
  }

  async function guardar() {
    if (fase !== "quieto") return;
    setError(null);
    setFase("guardando");
    const r = await crearSegmento({ ...(origen.de === "ruta" ? { rutaId: origen.rutaId } : { actividadId: origen.actividadId }), desdeM: desde, hastaM: hasta, nombre });
    if (!r.ok) {
      setError(r.motivo);
      setFase("quieto");
      return;
    }
    // Lo que quede por mirar de sus salidas, aquí mismo; si algo falla, la ficha deja seguir.
    let cursor = r.datos.busqueda?.siguiente ?? null;
    if (cursor !== null) setFase("buscando");
    for (let tanda = 0; cursor !== null && tanda < TANDAS_MAXIMAS; tanda++) {
      const b = await buscarEnMisSalidas({ id: r.datos.id, cursor });
      cursor = b.ok ? b.datos.siguiente : null;
    }
    router.push(`/rutas/segmentos/${r.datos.id}`);
  }

  const ancho = ventana[1] - ventana[0];
  const pct = (d: number) => `${Math.max(0, Math.min(100, ((d - ventana[0]) / ancho) * 100))}%`;
  const corto = !forma.ok && forma.motivo === "corto";
  const largo = !forma.ok && forma.motivo === "largo";
  const puedeGuardar = forma.ok && nombre.trim().length > 0 && fase === "quieto";

  const tirador = (extremo: Extremo) => {
    const d = extremo === "inicio" ? desde : hasta;
    return (
      <button
        type="button"
        role="slider"
        className={styles.tirador}
        style={{ left: pct(d) }}
        aria-label={extremo === "inicio" ? "Inicio del segmento" : "Fin del segmento"}
        aria-valuemin={extremo === "inicio" ? 0 : desde + PASO_M}
        aria-valuemax={extremo === "inicio" ? hasta - PASO_M : Math.round(total)}
        aria-valuenow={d}
        aria-valuetext={kmDe(d)}
        onPointerDown={(e) => alCogerTirador(e, extremo)}
        onPointerMove={alArrastrar}
        onPointerUp={alSoltarTirador}
        onPointerCancel={alSoltarTirador}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => alTeclear(e, extremo)}
      >
        <span className={styles.asa} aria-hidden>
          {extremo === "inicio" ? "I" : "F"}
        </span>
      </button>
    );
  };

  const ajuste = (extremo: Extremo) => {
    const d = extremo === "inicio" ? desde : hasta;
    const rotulo = extremo === "inicio" ? "Inicio" : "Fin";
    const flecha = (sentido: 1 | -1) => (
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={`${rotulo}: ${sentido < 0 ? "antes" : "después"}`}
        onClick={() => alPulsar(extremo, sentido)}
        onPointerDown={() => alMantener(extremo, sentido)}
        onPointerUp={alDejar}
        onPointerLeave={alDejar}
        onPointerCancel={alDejar}
      >
        {sentido < 0 ? <ChevronLeft className="size-5" aria-hidden /> : <ChevronRight className="size-5" aria-hidden />}
      </Button>
    );
    return (
      <div className={styles.ajuste}>
        <span className="rotulo">{rotulo}</span>
        <div className={styles.ajusteControles}>
          {flecha(-1)}
          <span className={styles.ajusteValor}>{kmDe(d)}</span>
          {flecha(1)}
        </div>
      </div>
    );
  };

  return (
    <div className={styles.crear}>
      <section className={cn("vidrio concentrica", styles.tarjetaMapa)} aria-label="Mapa">
        <div className={styles.lienzoCrear}>
          <MapaBase
            encuadre={encuadreDelTrozo ?? todo}
            capas={capas}
            margen={MARGEN_DEL_MAPA}
            con3d
            alTocar={alTocarElMapa}
            etiqueta={origen.de === "ruta" ? "Mapa de la ruta, con el trozo elegido" : "Mapa de la actividad, con el trozo elegido"}
            className={styles.mapa}
            controles={Boton3d}
          />
        </div>
      </section>

      <div className={styles.columna}>
        <section className={cn("vidrio concentrica", styles.tarjeta)}>
          <div
            ref={pista}
            className={cn(styles.pista, !perfil && styles.pistaLlana)}
            // Con `click` y no al posar el dedo: quien pasa por encima bajando la página no mueve nada.
            onClick={(e) => {
              const d = distanciaEn(e.clientX);
              mover(masCercano(d), d, true);
            }}
          >
            {perfil ? (
              <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} preserveAspectRatio="none" aria-hidden>
                <path d={perfil.area} className={styles.perfilArea} />
                <path d={perfil.linea} className={styles.perfilLinea} vectorEffect="non-scaling-stroke" />
              </svg>
            ) : (
              <div className={styles.barraLlana} aria-hidden />
            )}
            <div className={styles.elegido} style={{ left: pct(desde), right: `calc(100% - ${pct(hasta)})` }} aria-hidden />
            {tirador("inicio")}
            {tirador("fin")}
          </div>
          <div className={styles.bajoLaPista}>
            <span>{kmDe(ventana[0])}</span>
            <div className={styles.zoom}>
              <Button type="button" variant="ghost" size="icon" aria-label="Alejar el perfil" disabled={estaEntero(ventana, total)} onClick={() => setVentana((v) => alejar(v, trozo, total))}>
                <ZoomOut className="size-5" aria-hidden />
              </Button>
              <Button type="button" variant="ghost" size="icon" aria-label="Acercar el perfil" disabled={estaAlMinimo(ventana, total)} onClick={() => setVentana((v) => acercar(v, trozo, total))}>
                <ZoomIn className="size-5" aria-hidden />
              </Button>
            </div>
            <span>{kmDe(ventana[1])}</span>
          </div>
          <div className={styles.ajustes}>
            {ajuste("inicio")}
            {ajuste("fin")}
          </div>
          {origen.de === "ruta" && total <= LIMITES_DE_SEGMENTO.largoMaxM && (
            <div className={styles.atajos}>
              <Button type="button" variant="outline" size="sm" disabled={desde === 0 && hasta === total} onClick={elegirTodo}>
                La ruta entera
              </Button>
            </div>
          )}
        </section>

        <section className={cn("vidrio concentrica", styles.tarjeta)}>
          <p className={styles.cifras} aria-live="polite">
            {forma.ok ? medidasDelSegmento(forma.forma) : kmDe(hasta - desde)}
            {tiempo != null && ` · ${reloj(tiempo)}`}
          </p>
          <form
            className={styles.guardar}
            onSubmit={(e) => {
              e.preventDefault();
              void guardar();
            }}
          >
            <Campo
              etiqueta="Nombre"
              error={error ?? (corto ? `Como poco ${LIMITES_DE_SEGMENTO.largoMinM} m.` : largo ? `Como mucho ${LIMITES_DE_SEGMENTO.largoMaxM / 1000} km.` : undefined)}
            >
              <Input value={nombre} maxLength={LIMITES_DE_SEGMENTO.nombreMax} onChange={(e) => setNombre(e.target.value)} autoComplete="off" enterKeyHint="done" />
            </Campo>
            <Button type="submit" variant="oro" size="grande" disabled={!puedeGuardar} loading={fase !== "quieto"}>
              {fase === "buscando" ? "Buscando en tus salidas" : "Guardar"}
            </Button>
          </form>
        </section>
      </div>
    </div>
  );
}
