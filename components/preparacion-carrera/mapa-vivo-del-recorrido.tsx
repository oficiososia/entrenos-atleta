"use client";

/**
 * EL MAPA DEL RECORRIDO, INTERACTIVO, en la web del plan (encargo del dueño, 4-dic): arrastrar, zoom
 * con los dedos y con los botones + y −, con `MapaBase` (MapLibre + OpenFreeMap, el único mapa de la
 * app; se carga solo cuando el mapa se va a ver). En una página que se desplaza, un dedo sigue
 * moviendo la página y el mapa va con dos (`cooperativeGestures`): el gesto de una mano no se lo
 * queda el mapa. La atribución, ENTERA y a la vista debajo (`plano.credito`).
 *
 * Con el plan de ritmo (la carrera a pie de una vuelta), los TRAMOS de «El ritmo por tramos»: la línea
 * partida en sus km y en el color de `colorDelTrazo` (la misma regla que el PDF: con viento que marque,
 * el viento de cada tramo; si no, la pendiente), el viento con flecha y color
 * (`COLOR_DEL_VIENTO`), los puestos (los colores de la gráfica, `COLORES_DEL_PUESTO`) y la MISMA
 * leyenda (`LeyendaDelRitmo`): todo de `grafica-del-ritmo.tsx`, un sitio. Tocar un tramo abre su
 * hoja (`HojaDeInfo`, la de la «i»): km, pendiente, viento, ritmo y esfuerzo.
 *
 * Lo monta `MapasVivosEnElPapel` en el sitio del SVG (`mapa-de-la-carrera.tsx`), que en pantalla se
 * esconde y al imprimir se queda: el PDF sigue con la imagen fija. Las capas, de `capasDelMapaVivo`.
 */
import { useCallback, useMemo, useState } from "react";

import { MapaBase, type CapaDelMapa, type ToqueEnElMapa } from "@/components/mapa/mapa-base";
import { HojaDeInfo } from "@/components/ui/info-extra";
import { COLORES_DEL_PUESTO } from "@/lib/preparacion-carrera/colores-de-avituallamiento";
import { capasDelMapaVivo } from "@/lib/preparacion-carrera/mapa/mapa-vivo";
import type { PlanoParaPintar } from "@/lib/preparacion-carrera/mapa/plano";

import { COLOR_DEL_TRAZO, COLOR_DEL_VIENTO, etiquetaDelTramo, LeyendaDelRitmo, trazoDelRecorrido, vientoDelTramo, type PlanParaLaGrafica } from "./grafica-del-ritmo";
import s from "./mapa-vivo-del-recorrido.module.css";

const TINTA = "#121a26";
const LATON = "#b08a4a";
const NOMBRE_DEL_TIPO = { subida: "sube", bajada: "baja", llano: "llano" } as const;
const NOMBRE_DEL_VIENTO = { cara: "de cara", favor: "a favor", lado: "de lado" } as const;
const km = (v: number) => (Math.round(v * 10) / 10).toLocaleString("es-ES", { maximumFractionDigits: 1 });
const pct = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(Math.round(v * 10) / 10).toLocaleString("es-ES", { maximumFractionDigits: 1 })} %`;

export function MapaVivoDelRecorrido({ plano, titulo, ritmo = null }: { plano: PlanoParaPintar; titulo: string; ritmo?: PlanParaLaGrafica | null }) {
  const tramos = useMemo(() => (ritmo?.aplica && plano.clave === "carrera" ? ritmo.tramos : []), [ritmo, plano.clave]);
  const datos = useMemo(() => capasDelMapaVivo(plano, tramos), [plano, tramos]);
  const por = trazoDelRecorrido(tramos);
  const [tocado, setTocado] = useState<number | null>(null);
  const medio = ritmo && ritmo.objetivo_s && ritmo.distancia_km ? ritmo.objetivo_s / ritmo.distancia_km : 0;

  const capas = useMemo<CapaDelMapa[]>(() => {
    if (!datos) return [];
    const fuera: CapaDelMapa[] = [
      {
        id: "linea",
        tipo: "linea",
        datos: datos.linea,
        color: por === "viento" ? { segun: "viento", valores: COLOR_DEL_TRAZO.viento, resto: TINTA } : { segun: "tipo", valores: COLOR_DEL_TRAZO.pendiente, resto: TINTA },
        ancho: 5,
        funda: "#ffffff",
        tocable: tramos.length > 0,
      },
      { id: "vientos", tipo: "flechas", datos: datos.vientos, tonos: { cara: COLOR_DEL_VIENTO.cara, favor: COLOR_DEL_VIENTO.favor, lado: COLOR_DEL_VIENTO.lado } },
    ];
    // Los puestos, en el azul del «puesto» de la leyenda de la gráfica (la misma leyenda va debajo).
    fuera.push(
      { id: "puestos", tipo: "puntos", datos: datos.puestos, color: COLORES_DEL_PUESTO.agua, borde: "#ffffff", radio: 5 },
      { id: "salida", tipo: "puntos", datos: datos.extremos, filtro: ["==", ["get", "que"], "salida"], color: TINTA, borde: "#ffffff", radio: 7, anchoBorde: 3 },
      { id: "meta", tipo: "puntos", datos: datos.extremos, filtro: ["==", ["get", "que"], "meta"], color: LATON, borde: TINTA, radio: 7, anchoBorde: 3 },
    );
    return fuera;
  }, [datos, tramos.length, por]);

  const alTocar = useCallback((t: ToqueEnElMapa | null) => {
    const i = t ? Number(t.propiedades.i) : NaN;
    setTocado(Number.isInteger(i) && i >= 0 ? i : null);
  }, []);

  if (!datos) return null;
  const tr = tocado != null ? tramos[tocado] : undefined;
  const v = tr ? vientoDelTramo(tr) : null;
  return (
    <figure className={s.figura} data-mapa-vivo="">
      <MapaBase encuadre={datos.encuadre} capas={capas} etiqueta={titulo} conZoom alTocar={tramos.length > 0 ? alTocar : undefined} className={s.mapa} margen={28} />
      <figcaption className={s.pie}>
        {tramos.length > 0 && ritmo ? (
          <>
            <LeyendaDelRitmo plan={ritmo} puestos trazo={por} />
            <span className={s.pista}>Toca un tramo para ver su ritmo.</span>
          </>
        ) : null}
        <span className={s.credito}>{plano.credito}</span>
      </figcaption>
      <HojaDeInfo abierta={!!tr} alCerrar={() => setTocado(null)} titulo={tr ? `Del km ${km(tr.desde_km)} al ${km(tr.hasta_km)}` : "Tramo"}>
        {tr ? (
          <dl className={s.tramo}>
            <div>
              <dt>Pendiente</dt>
              <dd>
                {pct(tr.pendiente_pct)} <span>{NOMBRE_DEL_TIPO[tr.tipo]}</span>
              </dd>
            </div>
            <div>
              <dt>Viento</dt>
              <dd>
                {v ? (
                  <>
                    <span className={s.chip} style={{ background: COLOR_DEL_VIENTO[v.tipo] }} aria-hidden="true" />
                    {NOMBRE_DEL_VIENTO[v.tipo]}
                    {v.kmh != null ? ` ${v.kmh} km/h` : ""}
                  </>
                ) : (
                  "flojo"
                )}
              </dd>
            </div>
            {medio > 0 ? (
              <>
                <div>
                  <dt>Tu ritmo</dt>
                  <dd>{etiquetaDelTramo(tr, medio, false)} /km</dd>
                </div>
                <div>
                  <dt>Esfuerzo</dt>
                  <dd>
                    {etiquetaDelTramo(tr, medio, true)} <span>sobre tu ritmo medio</span>
                  </dd>
                </div>
              </>
            ) : null}
          </dl>
        ) : null}
      </HojaDeInfo>
    </figure>
  );
}
