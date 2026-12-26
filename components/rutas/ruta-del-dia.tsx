"use client";

import { useDeferredValue, useMemo, useState, type ReactNode } from "react";
import { CloudRain, Moon, Wind } from "lucide-react";

import { duracionAlMinuto } from "@/lib/duracion";
import { indexar, type PrevisionDeLaRuta } from "@/lib/meteo/rejilla-de-la-ruta";
import {
  barridoDeSalidas,
  compararSentidos,
  enSentido,
  analizarSalida,
  type HoraDeSalida,
  type SalidaPorLaRuta,
  type Sentido,
} from "@/lib/meteo/salida-en-ruta";
import { instanteDeMadrid } from "@/lib/meteo/tiempo-en-ruta";
import { VELOCIDAD_LIMITES_KMH, type RutaGuardada } from "@/lib/rutas/mis-rutas";
import { cn } from "@/lib/utils";
import k from "@/components/cuenta/ajustes.module.css";
import { GrupoDeAjustes, GruposDeAjustes, piezasDeFormulario as pf } from "@/components/cuenta/lista-de-ajustes";
import { TiempoSinCargar } from "@/components/meteo/aviso-del-tiempo";
import { DesplazableHorizontal } from "@/components/ui/desplazable-horizontal";
import { SelectorSegmentado } from "@/components/ui/selector-segmentado";

import { DiasDeLaRuta } from "./dias-de-la-ruta";
import { MapaDeLaRuta } from "./mapa-de-la-ruta";
import { PieDeLaRuta } from "./pie-de-la-ruta";
import { SeccionDeRutas } from "./seccion";
import { TablaDeLaRuta } from "./tabla-de-la-ruta";
import styles from "./mis-rutas.module.css";
import r from "./rutas-ajustes.module.css";

/**
 * EL DETALLE DE UNA RUTA EN UN DÍA (`/rutas/[id]`): el atleta elige el día (un
 * enlace: el servidor trae la previsión de ese día), la hora de salida, el
 * sentido y su velocidad en llano, y ve la ruta tramo a tramo
 * (`TablaDeLaRuta`), la tira de horas de salida con la mejor marcada y los dos
 * sentidos lado a lado. Todo sale de UNA previsión ya leída en el servidor
 * (`leerPrevisionDeLaRuta`); aquí se recalcula al momento con
 * `lib/meteo/salida-en-ruta.ts`, sin volver a pedir nada.
 *
 * EL MAPA (fase 2, `MapaDeLaRuta`) va lo primero, entre la cabecera y los
 * controles: la ruta en el sentido elegido y una flecha de viento en cada
 * tramo de la tabla, de la misma salida que se está mirando. Debajo, las
 * acciones de la ruta (`acciones`: las pone la página, que es de servidor).
 *
 * Con la base de iPhone de Ajustes (23-dic-2026): cada cosa bajo su rótulo
 * gris; la salida y la velocidad, en filas de 44 con su campo a la derecha;
 * las tablas, en su marco liso. El interior del mapa no cambia.
 */
export function RutaDelDia({
  ruta,
  fecha,
  dias,
  salidaInicial,
  velocidadInicial,
  prevision,
  ahoraMs,
  atribucion,
  acciones,
}: {
  /** El grupo de acciones de la ruta (bajar el GPX, trazarla de nuevo, crear un segmento), bajo el mapa. */
  acciones?: ReactNode;
  ruta: RutaGuardada;
  fecha: string;
  dias: readonly { fecha: string; href: string }[];
  /** «09:00». */
  salidaInicial: string;
  velocidadInicial: number;
  /** `null`: la previsión no se pudo leer (se dice; la tabla sale sin tiempo). */
  prevision: PrevisionDeLaRuta | null;
  ahoraMs: number;
  atribucion: string;
}) {
  const [salida, setSalida] = useState(salidaInicial);
  const [sentido, setSentido] = useState<Sentido>("ida");
  const [velocidadTexto, setVelocidadTexto] = useState(String(velocidadInicial).replace(".", ","));
  // La última velocidad válida: mientras escribe una que no vale, la tabla se queda con esa.
  const [kmh, setKmh] = useState(velocidadInicial);
  const [min, max] = VELOCIDAD_LIMITES_KMH[ruta.deporte];
  const velocidadDe = (texto: string) => {
    const n = Number.parseFloat(texto.replace(",", "."));
    return Number.isFinite(n) && n >= min && n <= max ? n : null;
  };
  const velocidadValida = velocidadDe(velocidadTexto) != null;

  const indexada = useMemo(() => indexar(prevision ?? { rejilla: [], franjas: [] }), [prevision]);
  const puntos = useMemo(() => enSentido(ruta.puntos, sentido), [ruta.puntos, sentido]);
  const salidaMs = instanteDeMadrid(fecha, salida) ?? instanteDeMadrid(fecha, salidaInicial)!;

  const analisis = useMemo(
    () => analizarSalida(puntos, ruta.deporte, kmh, salidaMs, indexada),
    [puntos, ruta.deporte, kmh, salidaMs, indexada],
  );
  // El barrido (16 horarios) es lo que más cuesta: va un paso por detrás mientras escribe la velocidad.
  const kmhDelBarrido = useDeferredValue(kmh);
  const barrido = useMemo(
    () => (prevision ? barridoDeSalidas(puntos, ruta.deporte, kmhDelBarrido, fecha, indexada, ahoraMs) : null),
    [prevision, puntos, ruta.deporte, kmhDelBarrido, fecha, indexada, ahoraMs],
  );
  const sentidos = useMemo(
    () => (prevision ? compararSentidos(ruta.puntos, ruta.deporte, kmh, salidaMs, indexada) : null),
    [prevision, ruta.puntos, ruta.deporte, kmh, salidaMs, indexada],
  );

  return (
    <>
      <SeccionDeRutas id="ruta-mapa" ancha>
        <MapaDeLaRuta puntos={puntos} deporte={ruta.deporte} salida={prevision ? analisis : null} />
      </SeccionDeRutas>

      <GruposDeAjustes>
        {acciones}

        <SeccionDeRutas id="ruta-dia" titulo="Día">
          <DiasDeLaRuta dias={dias} fecha={fecha} />
        </SeccionDeRutas>

        <GrupoDeAjustes
          id="ruta-tu-salida"
          titulo="Tu salida"
          pie={
            velocidadValida ? undefined : (
              <span id="ruta-velocidad-error" className={r.pieError} role="alert">
                La velocidad va de {min} a {max} km/h. Mientras tanto se usa la última que valía.
              </span>
            )
          }
        >
          <div className={k.fila}>
            <label htmlFor="ruta-salida-hora" className={cn(pf.etiqueta, "flex-1")}>
              Salida
            </label>
            <input
              id="ruta-salida-hora"
              type="time"
              step={900}
              value={salida}
              onChange={(e) => e.target.value && setSalida(e.target.value)}
              className={cn(pf.campo, r.campoDeHora)}
            />
          </div>
          <div className={k.fila}>
            <label htmlFor="ruta-velocidad" className={cn(pf.etiqueta, "flex-none")}>
              Velocidad en llano
            </label>
            <input
              id="ruta-velocidad"
              type="text"
              inputMode="decimal"
              enterKeyHint="done"
              autoComplete="off"
              value={velocidadTexto}
              onChange={(e) => {
                setVelocidadTexto(e.target.value);
                const n = velocidadDe(e.target.value);
                if (n != null) setKmh(n);
              }}
              aria-invalid={velocidadValida ? undefined : true}
              aria-describedby={velocidadValida ? undefined : "ruta-velocidad-error"}
              className={pf.campo}
            />
            <span className={pf.unidad}>km/h</span>
          </div>
        </GrupoDeAjustes>

        {!prevision && (
          <div className={r.seccion} data-sin-rotulo="">
            <TiempoSinCargar />
          </div>
        )}

        {barrido && <TiraDeSalidas barrido={barrido} salida={salida} alElegir={setSalida} />}

        <SeccionDeRutas id="ruta-sentido" titulo="Sentido">
          <div className={r.pila}>
            <SelectorSegmentado
              etiqueta="Sentido"
              opciones={[
                { id: "ida", etiqueta: "Ida" },
                { id: "vuelta", etiqueta: "Al revés" },
              ]}
              valor={sentido}
              onCambio={setSentido}
            />
            {sentidos?.ida && sentidos.vuelta && <Sentidos ida={sentidos.ida} vuelta={sentidos.vuelta} mejor={sentidos.mejor} sentido={sentido} alElegir={setSentido} />}
          </div>
        </SeccionDeRutas>

        {analisis ? (
          <SeccionDeRutas id="ruta-tramos" titulo={`Tramo a tramo · ${duracionAlMinuto(analisis.duracionS)} · llegada ${analisis.llegada}`}>
            <TablaDeLaRuta salida={analisis} titulo={`${ruta.nombre}, saliendo a las ${salida}`} />
          </SeccionDeRutas>
        ) : (
          <p className={r.nota}>La ruta es demasiado corta para calcular el paso por ella.</p>
        )}

        <PieDeLaRuta ruta={ruta} atribucion={atribucion} />
      </GruposDeAjustes>
    </>
  );
}

const hhmm = (h: number) => `${String(h).padStart(2, "0")}:00`;

function marcaDe(h: HoraDeSalida) {
  if (h.estado === "pasada" || h.estado === "sin-prevision") return "—";
  if (h.estado === "noche") return <Moon className={styles.horaIcono} aria-hidden />;
  if (h.estado === "lluvia") return <CloudRain className={styles.horaIcono} aria-hidden />;
  const s = h.salida!;
  if (s.duracionS > 0 && s.deCaraMin / (s.duracionS / 60) >= 0.4) return <Wind className={styles.horaIcono} aria-hidden />;
  return null;
}

function etiquetaDe(h: HoraDeSalida, mejor: boolean): string {
  const base = `Salir a las ${h.hora}`;
  if (h.estado === "pasada") return `${base}: ya ha pasado`;
  if (h.estado === "sin-prevision" || !h.salida) return `${base}: sin previsión`;
  const s = h.salida;
  const partes = [
    mejor ? "la mejor" : null,
    h.estado === "noche" ? "acabas de noche" : null,
    s.lluviaMin > 0 ? `${s.lluviaMin} min con lluvia` : "seco",
    `${s.deCaraMin} min de cara`,
    `llegada ${s.llegada}`,
  ].filter(Boolean);
  return `${base}: ${partes.join(", ")}`;
}

/** La tira de horas de salida, de 6 a 21, con la mejor rellena. Tocar una la elige. */
function TiraDeSalidas({
  barrido,
  salida,
  alElegir,
}: {
  barrido: NonNullable<ReturnType<typeof barridoDeSalidas>>;
  salida: string;
  alElegir: (hhmm: string) => void;
}) {
  return (
    <SeccionDeRutas id="ruta-salidas" titulo={`Hora de salida${barrido.mejor != null ? ` · mejor a las ${barrido.mejor}` : ""}`}>
      <DesplazableHorizontal
        etiqueta="Hora de salida"
        anteriores="Ver horas anteriores"
        siguientes="Ver horas siguientes"
        clasePista={styles.horasPista}
      >
        {barrido.horas.map((h) => {
          const mejor = h.hora === barrido.mejor;
          return (
            <button
              key={h.hora}
              type="button"
              className={cn("pulsable", styles.hora)}
              data-estado={h.estado}
              data-mejor={mejor || undefined}
              aria-pressed={salida === hhmm(h.hora)}
              aria-label={etiquetaDe(h, mejor)}
              disabled={h.estado === "pasada"}
              onClick={() => alElegir(hhmm(h.hora))}
            >
              {h.hora}
              <span className={styles.horaMarca}>{marcaDe(h)}</span>
            </button>
          );
        })}
      </DesplazableHorizontal>
    </SeccionDeRutas>
  );
}

const minutos = (m: number) => (m === 0 ? "—" : duracionAlMinuto(m * 60));
const temps = (s: SalidaPorLaRuta) => s.resumen.temperaturas ?? "—";

/** Los dos sentidos a la misma hora, lado a lado. Tocar la cabeza de uno lo elige. */
function Sentidos({
  ida,
  vuelta,
  mejor,
  sentido,
  alElegir,
}: {
  ida: SalidaPorLaRuta;
  vuelta: SalidaPorLaRuta;
  mejor: Sentido | null;
  sentido: Sentido;
  alElegir: (s: Sentido) => void;
}) {
  const filas: { nombre: string; valor: (s: SalidaPorLaRuta) => string }[] = [
    { nombre: "Tiempo", valor: (s) => duracionAlMinuto(s.duracionS) },
    { nombre: "Llegada", valor: (s) => s.llegada },
    { nombre: "De cara", valor: (s) => minutos(s.deCaraMin) },
    { nombre: "Lluvia", valor: (s) => minutos(s.lluviaMin) },
    { nombre: "Temp.", valor: temps },
  ];
  const cabeza = (id: Sentido, texto: string) => (
    <th scope="col">
      <button type="button" className={styles.botonColumna} aria-pressed={sentido === id} onClick={() => alElegir(id)}>
        {texto}
      </button>
      {mejor === id && <span className={styles.mejor}>Mejor</span>}
    </th>
  );
  return (
    <div className={styles.marco}>
      <table className={styles.tabla}>
          <caption className="sr-only">Los dos sentidos saliendo a la misma hora</caption>
          <thead>
            <tr>
              <td />
              {cabeza("ida", "Ida")}
              {cabeza("vuelta", "Al revés")}
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.nombre}>
                <th scope="row">{f.nombre}</th>
                <td>{f.valor(ida)}</td>
                <td>{f.valor(vuelta)}</td>
              </tr>
            ))}
          </tbody>
        </table>
    </div>
  );
}
