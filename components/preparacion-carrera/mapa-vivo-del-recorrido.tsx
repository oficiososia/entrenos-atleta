"use client";

/**
 * EL MAPA DEL RECORRIDO, INTERACTIVO, en la web del plan (encargo del dueño, 4-dic): arrastrar, zoom
 * con los dedos y con los botones + y −, con `MapaBase` (MapLibre + OpenFreeMap, el único mapa de la
 * app; se carga solo cuando el mapa se va a ver). En una página que se desplaza, un dedo sigue
 * moviendo la página y el mapa va con dos (`cooperativeGestures`). La atribución, ENTERA y a la vista
 * debajo (`plano.credito`).
 *
 * EL MISMO MAPA QUE EL DE LA GUÍA (rediseño del 6-dic; el dueño, en su móvil: «Seville», calles
 * amarillas, la salida fuera, una línea negra sin sentido ni km): el dibujo base GRIS (Positron, el de
 * la base guardada del SVG) con los nombres en español; encima, lo que ya colocó el plano (`plano.ts`,
 * devuelto a coordenadas por `capasDelMapaVivo`): la línea en DEGRADADO por lo recorrido (`RAMPA`, de
 * dorado claro en la salida a la noche en la meta) con su borde blanco y las pasadas repetidas
 * desplazadas, las FLECHAS del sentido (`trazoDeLaFlecha`), los HITOS de km (muesca y número), TODOS
 * los puestos con su gota y su km (`trazoDeLaGota`), SALIDA y META; y la MISMA leyenda
 * (`LeyendaDelPlano`). Encuadra la VISTA del plano entera, con sitio a la derecha para los botones.
 *
 * Con el plan de ritmo (la carrera a pie de una vuelta), los TRAMOS de «El ritmo por tramos»: una banda
 * de su color bajo la línea (`colorDelTrazo`, la regla del PDF) y su leyenda (`LeyendaDelRitmo`). Tocar
 * un tramo abre su hoja (`HojaDeInfo`, la de la «i»): km, pendiente, viento, ritmo y esfuerzo.
 *
 * Lo monta `MapasVivosEnElPapel` en el sitio del SVG (`mapa-de-la-carrera.tsx`), que en pantalla se
 * esconde y al imprimir se queda: el PDF sigue con la imagen fija.
 */
import { useCallback, useMemo, useState, type CSSProperties } from "react";

import { MapaBase, type CapaDelMapa, type ToqueEnElMapa } from "@/components/mapa/mapa-base";
import { HojaDeInfo } from "@/components/ui/info-extra";
import { COLORES_DEL_PUESTO, type ColorDelPuesto } from "@/lib/preparacion-carrera/colores-de-avituallamiento";
import { capasDelMapaVivo } from "@/lib/preparacion-carrera/mapa/mapa-vivo";
import type { PlanoParaPintar } from "@/lib/preparacion-carrera/mapa/plano";
import { RAMPA } from "@/lib/preparacion-carrera/mapa/recorrido-en-el-lienzo";
import { conAlfa } from "@/lib/ui/con-alfa";
import { marca } from "@/marcas";

import { COLOR_DEL_TRAZO, COLOR_DEL_VIENTO, etiquetaDelTramo, LeyendaDelRitmo, trazoDelRecorrido, vientoDelTramo, type PlanParaLaGrafica } from "./grafica-del-ritmo";
import { LeyendaDelPlano, trazoDeLaFlecha, trazoDeLaGota } from "./mapa-de-la-carrera";
import s from "./mapa-vivo-del-recorrido.module.css";

// Del kit de marca (`marca.colores`): las capas de MapLibre no leen `var()`.
const TINTA = marca.colores.tinta;
const LATON = marca.colores.acento.claro;
const CLARO = marca.colores.papel;
const NOMBRE_DEL_TIPO = { subida: "sube", bajada: "baja", llano: "llano" } as const;
const NOMBRE_DEL_VIENTO = { cara: "de cara", favor: "a favor", lado: "de lado" } as const;
const km = (v: number) => (Math.round(v * 10) / 10).toLocaleString("es-ES", { maximumFractionDigits: 1 });
const pct = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(Math.round(v * 10) / 10).toLocaleString("es-ES", { maximumFractionDigits: 1 })} %`;

/** La flecha del sentido, en su caja de 48 apuntando al norte: la del SVG, a la escala de una línea de 5 px. */
const FLECHA = trazoDeLaFlecha(24, 24, 0, -1, 15, 12);
/** La muesca del hito: una barra atravesada a la marcha (la figura apunta al norte; la barra va de lado). */
const MUESCA = "M13 22h22v4h-22z";
/** El aire del encuadre (px) y, a la derecha, el de los botones + y − (34 px y su margen). Lo cuenta `--u` del CSS. */
const AIRE = { top: 10, left: 10, bottom: 10, right: 10 + 34 + 10 };

const entre = (v: number, min: number, max: number) => Math.round(Math.min(max, Math.max(min, v)) * 1000) / 1000;
/** La vista del plano al CSS: lo que mide (para `--u`) y la forma de la caja, la suya dentro de unos límites (en el móvil, más alta). */
const formaDeLaCaja = (v: PlanoParaPintar["vista"]) =>
  ({ "--vista-ancho": v.ancho, "--vista-alto": v.alto, "--forma-estrecha": entre(v.ancho / v.alto, 0.8, 1.4), "--forma-ancha": entre(v.ancho / v.alto, 1.25, 1.8) }) as CSSProperties;

/** Una etiqueta del mapa: su clase, su texto y su tono (las marcas no se tocan: lo de debajo, sí). */
function etiqueta(clase: string, texto: string, tono?: string): HTMLSpanElement {
  const el = document.createElement("span");
  el.className = clase;
  el.textContent = texto;
  if (tono) el.dataset.tono = tono;
  return el;
}

const marcaDelHito = (p: Record<string, unknown>) => etiqueta(s.hito, String(p.km));
const marcaDeLaEtiqueta = (p: Record<string, unknown>) => (p.que === "puesto" ? marcaDelPuesto(p) : etiqueta(s.extremo, String(p.etiqueta), String(p.tono)));
/** El color de cada raya: el de su puesto, o el de la chincheta de la salida o la meta. */
const COLOR_DE_LA_RAYA = { ...COLORES_DEL_PUESTO, salida: TINTA, meta: LATON, juntos: TINTA };

/** La etiqueta de un puesto: su gota (la del SVG) y su km, con el borde del color de su clase. */
function marcaDelPuesto(p: Record<string, unknown>) {
  const color = COLORES_DEL_PUESTO[p.color as ColorDelPuesto] ?? COLORES_DEL_PUESTO.agua;
  const el = etiqueta(s.puesto, String(p.km));
  el.style.setProperty("--color-del-puesto", color);
  const gota = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  gota.setAttribute("viewBox", "0 0 9 12");
  gota.setAttribute("aria-hidden", "true");
  const trazo = document.createElementNS("http://www.w3.org/2000/svg", "path");
  trazo.setAttribute("d", trazoDeLaGota(4.5, 6, 11));
  trazo.setAttribute("fill", color);
  gota.appendChild(trazo);
  el.prepend(gota);
  return el;
}

export function MapaVivoDelRecorrido({ plano, titulo, ritmo = null }: { plano: PlanoParaPintar; titulo: string; ritmo?: PlanParaLaGrafica | null }) {
  const tramos = useMemo(() => (ritmo?.aplica && plano.clave === "carrera" ? ritmo.tramos : []), [ritmo, plano.clave]);
  const datos = useMemo(() => capasDelMapaVivo(plano, tramos), [plano, tramos]);
  const por = trazoDelRecorrido(tramos);
  const [tocado, setTocado] = useState<number | null>(null);
  const medio = ritmo && ritmo.objetivo_s && ritmo.distancia_km ? ritmo.objetivo_s / ritmo.distancia_km : 0;
  const conTramos = (datos?.tramos.features.length ?? 0) > 0;

  const capas = useMemo<CapaDelMapa[]>(() => {
    if (!datos) return [];
    const fuera: CapaDelMapa[] = [];
    // Los tramos del ritmo: una banda de su color bajo la línea (la del PDF); se toca para ver su ritmo.
    if (conTramos) {
      const viento = por === "viento";
      const valores = viento ? { ...COLOR_DEL_TRAZO.viento, flojo: conAlfa(TINTA, 0.35) } : COLOR_DEL_TRAZO.pendiente;
      fuera.push({ id: "tramos", tipo: "linea", datos: datos.tramos, color: { segun: viento ? "viento" : "tipo", valores, resto: TINTA }, ancho: 17, opacidad: 0.45, tocable: true });
    }
    fuera.push(
      { id: "linea", tipo: "linea", datos: datos.linea, color: TINTA, degradado: RAMPA, ancho: 5, funda: "#ffffff", bordeDeLaFunda: 2.5 },
      { id: "flechas", tipo: "flechas", datos: datos.flechas, figura: FLECHA, tonos: { clara: { relleno: CLARO, borde: TINTA }, oscura: { relleno: TINTA, borde: "#ffffff" } }, anchoDelBorde: 3, tamano: 1 },
      { id: "muescas", tipo: "flechas", datos: datos.muescas, figura: MUESCA, tonos: { muesca: { relleno: TINTA, borde: "#ffffff" } }, anchoDelBorde: 4, tamano: 1 },
    );
    // Los puestos: el punto en la línea, del color de su clase (el del SVG).
    for (const color of ["agua", "solido", "gel"] as const) {
      fuera.push({ id: `puestos-${color}`, tipo: "puntos", datos: datos.puestos, filtro: ["==", ["get", "color"], color], color: COLORES_DEL_PUESTO[color], borde: "#ffffff", radio: 4.5, anchoBorde: 2 });
    }
    fuera.push(
      { id: "salida", tipo: "puntos", datos: datos.extremos, filtro: ["!=", ["get", "tono"], "meta"], color: TINTA, borde: "#ffffff", radio: 6, anchoBorde: 2.5 },
      { id: "meta", tipo: "puntos", datos: datos.extremos, filtro: ["==", ["get", "tono"], "meta"], color: LATON, borde: "#ffffff", radio: 6, anchoBorde: 2.5 },
      // Las etiquetas, donde las dejó el plano (sin pisarse), unidas a su punto por su raya.
      { id: "rayas", tipo: "linea", datos: datos.rayas, color: { segun: "color", valores: COLOR_DE_LA_RAYA, resto: TINTA }, ancho: 1.5 },
      { id: "hitos", tipo: "marcas", datos: datos.hitos, elemento: marcaDelHito },
      { id: "etiquetas", tipo: "marcas", datos: datos.etiquetas, elemento: marcaDeLaEtiqueta },
    );
    return fuera;
  }, [datos, conTramos, por]);

  const alTocar = useCallback((t: ToqueEnElMapa | null) => {
    const i = t ? Number(t.propiedades.i) : NaN;
    setTocado(Number.isInteger(i) && i >= 0 ? i : null);
  }, []);

  if (!datos) return null;
  const tr = tocado != null ? tramos[tocado] : undefined;
  const v = tr ? vientoDelTramo(tr) : null;
  return (
    <figure className={s.figura} data-mapa-vivo="" style={formaDeLaCaja(plano.vista)}>
      <MapaBase encuadre={datos.encuadre} capas={capas} estilo="claro" etiqueta={titulo} conZoom alTocar={conTramos ? alTocar : undefined} className={s.mapa} margen={AIRE} />
      <figcaption className={s.pie}>
        {/* La leyenda del SVG sin los sitios cercanos: este mapa no los pinta. */}
        <LeyendaDelPlano plano={{ leyenda: { ...plano.leyenda, lugares: [] } }} />
        {conTramos && ritmo ? (
          <>
            <LeyendaDelRitmo plan={ritmo} dentroDeUnPie trazo={por} />
            <span className={s.pista}>Toca un tramo para ver su ritmo.</span>
          </>
        ) : null}
        <span className={s.credito}>
          {plano.nota ? `Línea: ${plano.nota}. ` : ""}
          {plano.credito}
        </span>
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
