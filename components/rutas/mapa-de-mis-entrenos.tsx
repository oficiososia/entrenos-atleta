"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { decodificarPolilinea } from "@/lib/actividades/traza";
import { cajaDe, coleccionDelMapa, lineaDelMapa, unirCajas, type CajaDelMapa } from "@/lib/mapa/geometria";
import {
  desdeDelPeriodo,
  encuadreHabitual,
  entraEnElMapa,
  fechaCortaDelMapa,
  filtroDelMapa,
  opacidadDelCalor,
  PERIODOS_DEL_MAPA,
  type DeporteEnElMapa,
  type PeriodoDelMapa,
  type RutaEnElMapa,
  type SegmentoEnElMapa,
  type SalidaEnElMapa,
} from "@/lib/rutas/mapa-de-trazas";
import { kmDe } from "@/lib/rutas/mis-rutas";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";
import { Boton3d } from "@/components/mapa/boton-3d";
import { MapaBase, type CapaDelMapa, type ToqueEnElMapa } from "@/components/mapa/mapa-base";
import { Casilla } from "@/components/ui/casilla";

import styles from "./mapa-de-rutas.module.css";

/**
 * EL MAPA DE «MIS RUTAS» (`/rutas/mapa`): todas las salidas del atleta con GPS
 * en UNA capa de líneas finas y medio transparentes, del color de su deporte
 * (donde pasa mucho, se satura), y encima sus rutas guardadas, en tinta. Cada
 * chip de deporte enciende y apaga el suyo (y su punto dice de qué color va);
 * los de periodo eligen desde cuándo; «Segmentos» enciende la capa de sus
 * segmentos (`MIS-SEGMENTOS.md` §5.1). Filtran en el propio mapa, sin volver a
 * pedir nada. Tocar una ruta guardada, un segmento o una salida la elige
 * (resaltada) y pone su nombre, con el enlace a su detalle, su ficha o su
 * actividad, donde estaba la cuenta de salidas. Con cientos de líneas
 * superpuestas el toque se queda con la de más arriba: por eso las rutas y los
 * segmentos, que son pocos, van encima. «3D» enciende el relieve.
 *
 * Los datos llegan ya aligerados del servidor (`leerElMapaDeMisRutas`); las
 * cuentas son de `lib/rutas/mapa-de-trazas.ts`.
 *
 * Con la base de iPhone de Ajustes (23-dic-2026): los chips van sueltos sobre
 * el fondo y el mapa en su marco liso (radio de tarjeta, sin vidrio ni borde
 * doble). El interior del mapa no cambia.
 *
 * Solo lo ve el propio atleta: este mapa dice dónde vive.
 */

const COLOR_DEL_DEPORTE: Record<DeporteEnElMapa, string> = {
  ciclismo: "var(--discipline-ciclismo)",
  carrera: "var(--discipline-carrera)",
  otro: "var(--color-fg-muted)",
};
const NOMBRE_DEL_DEPORTE: Record<DeporteEnElMapa, string> = { ciclismo: "Bici", carrera: "Carrera", otro: "Otros" };
const ORDEN: readonly DeporteEnElMapa[] = ["ciclismo", "carrera", "otro"];

/** El mapa lleva arriba el «3D» y la cuenta (o la ruta elegida): más aire por arriba. */
const MARGEN = { top: 64, right: 28, bottom: 20, left: 28 };

type Elegida = { capa: "rutas" | "segmentos" | "salidas"; id: string };

export function MapaDeMisEntrenos({
  salidas,
  rutas,
  segmentos = [],
  hoy,
}: {
  salidas: readonly SalidaEnElMapa[];
  rutas: readonly RutaEnElMapa[];
  segmentos?: readonly SegmentoEnElMapa[];
  hoy: string;
}) {
  const [apagados, setApagados] = useState<readonly DeporteEnElMapa[]>([]);
  const [periodo, setPeriodo] = useState<PeriodoDelMapa>("12m");
  const [conSegmentos, setConSegmentos] = useState(true);
  const [elegida, setElegida] = useState<Elegida | null>(null);

  // El GeoJSON y dónde se abre el mapa: una vez, con todo lo que llegó.
  const base = useMemo(() => {
    const cajasDeSalidas: CajaDelMapa[] = [];
    const lineasDeSalidas = salidas.map((s) => {
      const puntos = decodificarPolilinea(s.p);
      const caja = cajaDe(puntos);
      if (caja) cajasDeSalidas.push(caja);
      return lineaDelMapa(puntos, { id: s.id, d: s.d, f: s.f });
    });
    const cajasDeRutas: CajaDelMapa[] = [];
    const lineasDeRutas = rutas.map((r) => {
      const puntos = decodificarPolilinea(r.p);
      const caja = cajaDe(puntos);
      if (caja) cajasDeRutas.push(caja);
      return lineaDelMapa(puntos, { id: r.id, d: r.d });
    });
    const cajasDeSegmentos: CajaDelMapa[] = [];
    const lineasDeSegmentos = segmentos.map((s) => {
      const puntos = decodificarPolilinea(s.p);
      const caja = cajaDe(puntos);
      if (caja) cajasDeSegmentos.push(caja);
      return lineaDelMapa(puntos, { id: s.id, d: s.deporte === "bici" ? "ciclismo" : "carrera" });
    });
    return {
      salidas: coleccionDelMapa(lineasDeSalidas),
      rutas: coleccionDelMapa(lineasDeRutas),
      segmentos: coleccionDelMapa(lineasDeSegmentos),
      // Las salidas dicen dónde entrena; sin ellas, sus rutas.
      encuadre: encuadreHabitual(cajasDeSalidas) ?? unirCajas([...cajasDeRutas, ...cajasDeSegmentos]),
    };
  }, [salidas, rutas, segmentos]);

  const desde = desdeDelPeriodo(hoy, periodo);
  const deportes = useMemo(() => ORDEN.filter((d) => salidas.some((s) => s.d === d) || rutas.some((r) => r.d === d)), [salidas, rutas]);
  // Los que se ven; `null` = todos (sin filtro).
  const encendidos = useMemo(() => (apagados.length === 0 ? null : deportes.filter((d) => !apagados.includes(d))), [apagados, deportes]);
  const cuantas = useMemo(() => salidas.filter((s) => entraEnElMapa(s, encendidos, desde)).length, [salidas, encendidos, desde]);
  const rutasALaVista = useMemo(() => rutas.filter((r) => encendidos == null || encendidos.includes(r.d)), [rutas, encendidos]);
  const segmentosALaVista = useMemo(
    () => (conSegmentos ? segmentos.filter((s) => encendidos == null || encendidos.includes(s.deporte === "bici" ? "ciclismo" : "carrera")) : []),
    [segmentos, encendidos, conSegmentos],
  );
  // Lo elegido deja de estarlo si su capa se apaga o queda fuera del filtro.
  const laElegida = useMemo(() => {
    if (!elegida) return null;
    if (elegida.capa === "rutas") {
      const r = rutasALaVista.find((x) => x.id === elegida.id);
      return r ? { ...elegida, href: `/rutas/${r.id}`, nombre: r.nombre, dato: kmDe(r.largoM) } : null;
    }
    if (elegida.capa === "segmentos") {
      const x = segmentosALaVista.find((y) => y.id === elegida.id);
      return x ? { ...elegida, href: `/rutas/segmentos/${x.id}`, nombre: x.nombre, dato: kmDe(x.largoM) } : null;
    }
    const x = salidas.find((y) => y.id === elegida.id);
    return x && entraEnElMapa(x, encendidos, desde) ? { ...elegida, href: `/actividades/${x.id}`, nombre: `${NOMBRE_DEL_DEPORTE[x.d]} · ${fechaCortaDelMapa(x.f)}`, dato: null } : null;
  }, [elegida, rutasALaVista, segmentosALaVista, salidas, encendidos, desde]);

  const capas = useMemo<CapaDelMapa[]>(() => {
    const resaltada: CapaDelMapa[] = laElegida
      ? [
          {
            tipo: "linea",
            id: "elegida",
            datos: base[laElegida.capa],
            color: laElegida.capa === "segmentos" ? "var(--color-laton)" : "var(--color-brand)",
            ancho: 4,
            funda: laElegida.capa === "segmentos" ? "var(--color-brand)" : "var(--color-laton)",
            filtro: ["==", ["get", "id"], laElegida.id],
          },
        ]
      : [];
    return [
      {
        tipo: "linea",
        id: "salidas",
        datos: base.salidas,
        color: { segun: "d", valores: { ciclismo: COLOR_DEL_DEPORTE.ciclismo, carrera: COLOR_DEL_DEPORTE.carrera }, resto: COLOR_DEL_DEPORTE.otro },
        ancho: 3,
        opacidad: opacidadDelCalor(cuantas),
        tocable: true,
        filtro: filtroDelMapa(encendidos, desde),
      },
      {
        tipo: "linea",
        id: "rutas",
        datos: base.rutas,
        color: "var(--color-brand)",
        ancho: 2.5,
        funda: "var(--color-surface)",
        tocable: true,
        filtro: filtroDelMapa(encendidos, null),
      },
      {
        tipo: "linea",
        id: "segmentos",
        datos: base.segmentos,
        color: "var(--color-laton)",
        ancho: 3,
        funda: "var(--color-surface)",
        tocable: true,
        filtro: conSegmentos ? filtroDelMapa(encendidos, null) : ["==", ["get", "id"], ""],
      },
      ...resaltada,
    ];
  }, [base, cuantas, encendidos, desde, laElegida, conSegmentos]);

  const alTocar = (toque: ToqueEnElMapa | null) => {
    const id = toque?.propiedades.id;
    const capa = toque?.capa === "elegida" ? laElegida?.capa : toque?.capa;
    setElegida(typeof id === "string" && (capa === "rutas" || capa === "segmentos" || capa === "salidas") ? { capa, id } : null);
  };

  if (!base.encuadre) return null;
  return (
    <div className={styles.tarjeta}>
      <div className={styles.filtros}>
        {deportes.length > 1 && (
          <div role="group" aria-label="Deporte" className={styles.chips}>
            {deportes.map((d) => (
              <Casilla
                key={d}
                activa={!apagados.includes(d)}
                onClick={() => setApagados((antes) => (antes.includes(d) ? antes.filter((x) => x !== d) : [...antes, d]))}
              >
                <span className={styles.punto} style={{ background: COLOR_DEL_DEPORTE[d] }} aria-hidden />
                {NOMBRE_DEL_DEPORTE[d]}
              </Casilla>
            ))}
          </div>
        )}
        {segmentos.length > 0 && (
          <div role="group" aria-label="Capas" className={styles.chips}>
            <Casilla activa={conSegmentos} onClick={() => setConSegmentos((x) => !x)}>
              <span className={styles.punto} style={{ background: "var(--color-laton)" }} aria-hidden />
              Segmentos
            </Casilla>
          </div>
        )}
        {salidas.length > 0 && (
          <div role="group" aria-label="Periodo" className={styles.chips}>
            {PERIODOS_DEL_MAPA.map((p) => (
              <Casilla key={p.id} activa={periodo === p.id} onClick={() => setPeriodo(p.id)}>
                {p.etiqueta}
              </Casilla>
            ))}
          </div>
        )}
      </div>
      <div className={styles.lienzoGrande}>
        <MapaBase
          encuadre={base.encuadre}
          capas={capas}
          estilo="claro"
          margen={MARGEN}
          llenaLaPantalla
          con3d
          alTocar={alTocar}
          etiqueta="Mapa de tus salidas y tus rutas"
          className={styles.mapa}
          controles={Boton3d}
        />
        {/* Un solo hueco, a la derecha del «3D»: la cuenta o, si se ha tocado una ruta, su enlace. */}
        {laElegida ? (
          <Link href={laElegida.href} transitionTypes={IR_AL_DETALLE} className={`vidrio-pastilla pulsable ${styles.elegida}`}>
            <span className={styles.elegidaNombre}>{laElegida.nombre}</span>
            {laElegida.dato && <span className={styles.elegidaDato}>{laElegida.dato}</span>}
            <ChevronRight className="size-4 shrink-0" aria-hidden />
          </Link>
        ) : (
          <p className={`vidrio-pastilla ${styles.cuenta}`} aria-live="polite">
            {cuantas === 1 ? "1 salida" : `${cuantas.toLocaleString("es-ES")} salidas`}
            {rutasALaVista.length > 0 ? ` · ${rutasALaVista.length === 1 ? "1 ruta" : `${rutasALaVista.length} rutas`}` : ""}
            {segmentosALaVista.length > 0 ? ` · ${segmentosALaVista.length === 1 ? "1 segmento" : `${segmentosALaVista.length} segmentos`}` : ""}
          </p>
        )}
      </div>
    </div>
  );
}
