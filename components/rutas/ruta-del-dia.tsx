"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { CloudRain, Flag, Moon, Wind } from "lucide-react";

import { indexar, type PrevisionDeLaRuta } from "@/lib/meteo/rejilla-de-la-ruta";
import {
  barridoDeSalidas,
  compararSentidos,
  duracionTexto,
  enSentido,
  analizarSalida,
  type HoraDeSalida,
  type SalidaPorLaRuta,
  type Sentido,
} from "@/lib/meteo/salida-en-ruta";
import { instanteDeMadrid } from "@/lib/meteo/tiempo-en-ruta";
import { VELOCIDAD_LIMITES_KMH, type RutaGuardada } from "@/lib/rutas/mis-rutas";
import { cn } from "@/lib/utils";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";
import { TiempoSinCargar } from "@/components/meteo/aviso-del-tiempo";
import { buttonClassName } from "@/components/ui/button-clases";
import { DesplazableHorizontal } from "@/components/ui/desplazable-horizontal";
import { Campo, inputClassName } from "@/components/ui/input";
import { SelectorSegmentado } from "@/components/ui/selector-segmentado";

import { DiasDeLaRuta } from "./dias-de-la-ruta";
import { MapaDeLaRuta } from "./mapa-de-la-ruta";
import { PieDeLaRuta } from "./pie-de-la-ruta";
import { TablaDeLaRuta } from "./tabla-de-la-ruta";
import styles from "./mis-rutas.module.css";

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
 * tramo de la tabla, de la misma salida que se está mirando. Debajo, «Crear
 * segmento» (`/rutas/segmentos/nuevo?ruta=…`).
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
}: {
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
    <div className={styles.columna}>
      <MapaDeLaRuta puntos={puntos} deporte={ruta.deporte} salida={prevision ? analisis : null} />
      {/* «Crear segmento» de un trozo de la ruta, como bajo el mapa de una actividad. Una ruta en línea recta no es un camino. */}
      {!ruta.enLineaRecta && (
        <div className="-mt-1 flex justify-end">
          <Link href={`/rutas/segmentos/nuevo?ruta=${ruta.id}`} transitionTypes={IR_AL_DETALLE} className={buttonClassName({ variant: "outline", size: "sm" })}>
            <Flag className="size-4" aria-hidden />
            Crear segmento
          </Link>
        </div>
      )}

      <div className={`vidrio concentrica ${styles.tarjeta}`}>
        <DiasDeLaRuta dias={dias} fecha={fecha} />
        <div className={styles.controles}>
          <Campo etiqueta="Salida">
            <input
              type="time"
              step={900}
              value={salida}
              onChange={(e) => e.target.value && setSalida(e.target.value)}
              className={inputClassName}
            />
          </Campo>
          <Campo etiqueta="Km/h en llano" error={velocidadValida ? undefined : `De ${min} a ${max}`}>
            <input
              type="text"
              inputMode="decimal"
              value={velocidadTexto}
              onChange={(e) => {
                setVelocidadTexto(e.target.value);
                const n = velocidadDe(e.target.value);
                if (n != null) setKmh(n);
              }}
              className={inputClassName}
            />
          </Campo>
          <div className={styles.controlAncho}>
            <SelectorSegmentado
              etiqueta="Sentido"
              opciones={[
                { id: "ida", etiqueta: "Ida" },
                { id: "vuelta", etiqueta: "Al revés" },
              ]}
              valor={sentido}
              onCambio={setSentido}
            />
          </div>
        </div>
      </div>

      {!prevision && <TiempoSinCargar />}

      {barrido && <TiraDeSalidas barrido={barrido} salida={salida} alElegir={setSalida} />}

      {sentidos?.ida && sentidos.vuelta && (
        <Sentidos ida={sentidos.ida} vuelta={sentidos.vuelta} mejor={sentidos.mejor} sentido={sentido} alElegir={setSentido} />
      )}

      {analisis ? (
        <section aria-labelledby="ruta-tramos" className={styles.columna}>
          <h2 id="ruta-tramos" className="rotulo px-1">
            {duracionTexto(analisis.duracionS)} · llegada {analisis.llegada}
          </h2>
          <TablaDeLaRuta salida={analisis} titulo={`${ruta.nombre}, saliendo a las ${salida}`} />
        </section>
      ) : (
        <p className={styles.error}>La ruta es demasiado corta.</p>
      )}

      <PieDeLaRuta ruta={ruta} atribucion={atribucion} />
    </div>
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
    <section aria-labelledby="ruta-salidas" className="flex flex-col gap-2">
      <h2 id="ruta-salidas" className="rotulo px-1">
        Hora de salida{barrido.mejor != null ? ` · mejor a las ${barrido.mejor}` : ""}
      </h2>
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
    </section>
  );
}

const minutos = (m: number) => (m === 0 ? "—" : duracionTexto(m * 60));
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
    { nombre: "Tiempo", valor: (s) => duracionTexto(s.duracionS) },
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
    <section aria-labelledby="ruta-sentido" className="flex flex-col gap-2">
      <h2 id="ruta-sentido" className="rotulo px-1">
        Sentido
      </h2>
      <div className={`vidrio concentrica ${styles.marco}`}>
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
    </section>
  );
}
