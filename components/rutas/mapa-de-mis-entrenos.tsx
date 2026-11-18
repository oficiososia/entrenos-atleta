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
  filtroDelMapa,
  opacidadDelCalor,
  PERIODOS_DEL_MAPA,
  type DeporteEnElMapa,
  type PeriodoDelMapa,
  type RutaEnElMapa,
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
 * los de periodo eligen desde cuándo. Filtran en el propio mapa, sin volver a
 * pedir nada. Tocar una ruta guardada la elige y pone su nombre, con el enlace
 * a su detalle, donde estaba la cuenta de salidas. «3D» enciende el relieve.
 *
 * Los datos llegan ya aligerados del servidor (`leerElMapaDeMisRutas`); las
 * cuentas son de `lib/rutas/mapa-de-trazas.ts`.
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

export function MapaDeMisEntrenos({ salidas, rutas, hoy }: { salidas: readonly SalidaEnElMapa[]; rutas: readonly RutaEnElMapa[]; hoy: string }) {
  const [apagados, setApagados] = useState<readonly DeporteEnElMapa[]>([]);
  const [periodo, setPeriodo] = useState<PeriodoDelMapa>("12m");
  const [elegida, setElegida] = useState<string | null>(null);

  // El GeoJSON y dónde se abre el mapa: una vez, con todo lo que llegó.
  const base = useMemo(() => {
    const cajasDeSalidas: CajaDelMapa[] = [];
    const lineasDeSalidas = salidas.map((s) => {
      const puntos = decodificarPolilinea(s.p);
      const caja = cajaDe(puntos);
      if (caja) cajasDeSalidas.push(caja);
      return lineaDelMapa(puntos, { d: s.d, f: s.f });
    });
    const cajasDeRutas: CajaDelMapa[] = [];
    const lineasDeRutas = rutas.map((r) => {
      const puntos = decodificarPolilinea(r.p);
      const caja = cajaDe(puntos);
      if (caja) cajasDeRutas.push(caja);
      return lineaDelMapa(puntos, { id: r.id, d: r.d });
    });
    return {
      salidas: coleccionDelMapa(lineasDeSalidas),
      rutas: coleccionDelMapa(lineasDeRutas),
      // Las salidas dicen dónde entrena; sin ellas, sus rutas.
      encuadre: encuadreHabitual(cajasDeSalidas) ?? unirCajas(cajasDeRutas),
    };
  }, [salidas, rutas]);

  const desde = desdeDelPeriodo(hoy, periodo);
  const deportes = useMemo(() => ORDEN.filter((d) => salidas.some((s) => s.d === d) || rutas.some((r) => r.d === d)), [salidas, rutas]);
  // Los que se ven; `null` = todos (sin filtro).
  const encendidos = useMemo(() => (apagados.length === 0 ? null : deportes.filter((d) => !apagados.includes(d))), [apagados, deportes]);
  const cuantas = useMemo(() => salidas.filter((s) => entraEnElMapa(s, encendidos, desde)).length, [salidas, encendidos, desde]);
  const rutasALaVista = useMemo(() => rutas.filter((r) => encendidos == null || encendidos.includes(r.d)), [rutas, encendidos]);
  // La elegida deja de estarlo si su deporte se apaga.
  const laElegida = useMemo(() => rutasALaVista.find((r) => r.id === elegida) ?? null, [rutasALaVista, elegida]);
  const idElegida = laElegida ? laElegida.id : null;

  const capas = useMemo<CapaDelMapa[]>(() => {
    const resaltada: CapaDelMapa[] = idElegida
      ? [{ tipo: "linea", id: "elegida", datos: base.rutas, color: "var(--color-brand)", ancho: 4, funda: "var(--color-laton)", filtro: ["==", ["get", "id"], idElegida] }]
      : [];
    return [
      {
        tipo: "linea",
        id: "salidas",
        datos: base.salidas,
        color: { segun: "d", valores: { ciclismo: COLOR_DEL_DEPORTE.ciclismo, carrera: COLOR_DEL_DEPORTE.carrera }, resto: COLOR_DEL_DEPORTE.otro },
        ancho: 3,
        opacidad: opacidadDelCalor(cuantas),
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
      ...resaltada,
    ];
  }, [base, cuantas, encendidos, desde, idElegida]);

  const alTocar = (toque: ToqueEnElMapa | null) => setElegida(typeof toque?.propiedades.id === "string" ? toque.propiedades.id : null);

  if (!base.encuadre) return null;
  return (
    <div className={`vidrio concentrica ${styles.tarjeta}`}>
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
          <Link href={`/rutas/${laElegida.id}`} transitionTypes={IR_AL_DETALLE} className={`vidrio-pastilla pulsable ${styles.elegida}`}>
            <span className={styles.elegidaNombre}>{laElegida.nombre}</span>
            <span className={styles.elegidaDato}>{kmDe(laElegida.largoM)}</span>
            <ChevronRight className="size-4 shrink-0" aria-hidden />
          </Link>
        ) : (
          <p className={`vidrio-pastilla ${styles.cuenta}`} aria-live="polite">
            {cuantas === 1 ? "1 salida" : `${cuantas.toLocaleString("es-ES")} salidas`}
            {rutasALaVista.length > 0 ? ` · ${rutasALaVista.length === 1 ? "1 ruta" : `${rutasALaVista.length} rutas`}` : ""}
          </p>
        )}
      </div>
    </div>
  );
}
