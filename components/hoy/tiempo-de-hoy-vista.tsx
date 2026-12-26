"use client";

import { useEffect, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { ArrowUp, CloudRain, MapPin, Thermometer, Wind } from "lucide-react";

import { IconoDelTiempoColor } from "@/components/meteo/icono-del-tiempo";
import { disciplineColor } from "@/lib/design/tokens";
import { cn } from "@/lib/utils";

import type { TiempoDeHoy } from "./tiempo-de-hoy";
import s from "./pantalla.module.css";

/**
 * EL TIEMPO DE HOY (dirección A, 23-dic-2026): a todo el ancho y lo primero
 * tras el título, porque decide a qué hora sales. Arriba el lugar, la
 * temperatura en grande y el cielo; a la derecha máxima y mínima, lluvia y
 * viento; debajo ocho horas con la sesión marcada encima (su deporte, al 16 %)
 * y la puesta de sol si cae dentro; y una frase de qué ponerte.
 *
 * Lo que llega se GUARDA en el dispositivo: la próxima vez que abras «Hoy»,
 * mientras el servidor pregunta a Open-Meteo, se ve el último tiempo guardado
 * con su hora («guardado a las 8:12») en vez de un esqueleto. Sin red, lo
 * mismo con «Sin conexión».
 */
export function TiempoDeHoyVista({ vista, fecha }: { vista: TiempoDeHoy; fecha: string }) {
  useEffect(() => {
    guardar({ vista, fecha, guardadoEn: Date.now() });
  }, [vista, fecha]);
  return <Cielo vista={vista} />;
}

/**
 * El último tiempo guardado de hoy, delante del esqueleto mientras llega el
 * nuevo. Va FUERA del `<Suspense>`: React no hidrata un límite que el
 * servidor aún no ha resuelto, así que un fallback con estado del cliente se
 * quedaría en el esqueleto del HTML. Este envoltorio sí se hidrata con la
 * página, lee la copia y la pone en la misma celda; el CSS esconde el
 * esqueleto bajo ella y la quita en cuanto el esqueleto deja de estar (ha
 * llegado el tiempo nuevo, o «Sin conexión», o la invitación).
 */
export function TiempoConRespaldo({ fecha, children }: { fecha: string; children: ReactNode }) {
  const copia = useCopia(fecha);
  return (
    <div className={s.respaldo} data-con-copia={copia ? "" : undefined}>
      {copia ? (
        <div className={s.capaCopia}>
          <Cielo vista={copia.vista} nota={`guardado a las ${horaDe(copia.guardadoEn)}`} />
        </div>
      ) : null}
      <div className={s.capaReal}>{children}</div>
    </div>
  );
}

/**
 * Open-Meteo no contesta: la copia de hoy con «Sin conexión», o un aviso corto
 * del alto del esqueleto (`hueco`, que lo reserva sin verse): si midiera menos,
 * lo de debajo daría un salto (CLS 0,17 medido el 26-dic-2026).
 *
 * El HTML del servidor no sabe si hay copia y trae el aviso; mientras se
 * hidrata, `data-aviso-tiempo` deja delante la de `TiempoConRespaldo`.
 */
export function TiempoSinConexion({ fecha, hueco }: { fecha: string; hueco: ReactNode }) {
  const copia = useCopia(fecha);
  if (copia) return <Cielo vista={copia.vista} nota={`Sin conexión · datos de las ${horaDe(copia.guardadoEn)}`} />;
  return (
    <div className={s.sinTiempo} data-aviso-tiempo="">
      {hueco}
      <div className={cn(s.cielo, s.avisoDelTiempo)} role="status">
        <p className={s.lugar}>
          <Thermometer aria-hidden />
          El tiempo
        </p>
        <p className={s.consejo}>Ahora no se puede leer el tiempo. Vuelve a abrir «Hoy» en un rato.</p>
      </div>
    </div>
  );
}

/* ───────────────────────────────────────────────────────────────  Vista */

/**
 * El fondo de la banda, hora a hora: entera al 16 % del color del deporte, a
 * medias al 7 %. Un degradado de cortes duros, una columna por hora.
 */
function rellenoDeLaBanda(cubre: readonly number[]): string {
  const n = cubre.length;
  const tramos = cubre.map((c, i) => {
    const tinte = `color-mix(in srgb, var(--c) ${c >= 0.99 ? 16 : 7}%, transparent)`;
    return `${tinte} ${(i / n) * 100}% ${((i + 1) / n) * 100}%`;
  });
  return `linear-gradient(to right, ${tramos.join(", ")})`;
}

function Cielo({ vista, nota }: { vista: TiempoDeHoy; nota?: string }) {
  const temperatura = Math.round(vista.temperatura);
  return (
    <section
      className={s.cielo}
      aria-label={`El tiempo en ${vista.lugar}: ${temperatura} grados${vista.cielo ? `, ${vista.cielo.toLowerCase()}` : ""}`}
    >
      <p className={s.lugar}>
        <MapPin aria-hidden />
        {vista.lugar}
        {nota ? <span className={s.guardado}>· {nota}</span> : null}
      </p>
      <div className={s.ahora}>
        <div>
          <p className={s.grados}>{conMenos(temperatura)}°</p>
          {vista.cielo ? <p className={s.condicion}>{vista.cielo}</p> : null}
        </div>
        <div className={s.datos}>
          <span>
            Máx. <b>{conMenos(Math.round(vista.maxima))}°</b> Mín. <b>{conMenos(Math.round(vista.minima))}°</b>
          </span>
          <span>
            <CloudRain aria-hidden />
            {vista.lluvia}
          </span>
          <span>
            <Wind aria-hidden />
            {vista.viento}
          </span>
        </div>
      </div>

      <ol className={s.horas} aria-label="Las próximas horas">
        {vista.banda ? (
          <li
            className={s.banda}
            aria-hidden
            data-al-final={vista.banda.desde > 0.5 ? "" : undefined}
            style={
              {
                "--desde": vista.banda.desde,
                "--ancho": vista.banda.ancho,
                "--c": disciplineColor(vista.banda.disciplina),
                "--relleno": rellenoDeLaBanda(vista.banda.cubre),
              } as CSSProperties
            }
          >
            <span className={s.bandaTexto}>{vista.banda.texto}</span>
          </li>
        ) : null}
        {vista.puesta ? (
          <li
            className={s.puesta}
            data-borde={vista.puesta.posicion < 0.15 ? "inicio" : vista.puesta.posicion > 0.85 ? "fin" : undefined}
            style={{ "--en": vista.puesta.posicion } as CSSProperties}
          >
            <span className={s.puestaTexto}>
              <span className="sr-only">Puesta de sol: </span>Se pone {vista.puesta.hora}
            </span>
          </li>
        ) : null}
        {vista.horas.map((h) => (
          <li key={h.clave} className={s.hora}>
            <span className="sr-only">{h.etiqueta}</span>
            <small aria-hidden>{h.hora}</small>
            <IconoDelTiempoColor icono={h.icono} className={s.iconoHora} />
            <b aria-hidden>{conMenos(Math.round(h.temperatura))}°</b>
            <em className={s.viento} aria-hidden>
              <ArrowUp className={s.flecha} style={{ "--hacia": `${h.vientoHacia}deg` } as CSSProperties} />
              {Math.round(h.vientoKmh)}
            </em>
          </li>
        ))}
      </ol>

      {vista.consejo.length > 0 ? (
        <p className={cn(s.consejo, !vista.banda && s.consejoSinBanda)}>
          {vista.consejo.map((t, i) => (t.fuerte ? <b key={i}>{t.texto}</b> : <span key={i}>{t.texto}</span>))}
        </p>
      ) : null}
    </section>
  );
}

/** Con el signo menos de verdad (U+2212), no el guion. */
function conMenos(n: number): string {
  return n < 0 ? `\u2212${Math.abs(n)}` : String(n);
}

function horaDe(ms: number): string {
  return new Intl.DateTimeFormat("es-ES", { hour: "numeric", minute: "2-digit", timeZone: "Europe/Madrid" }).format(ms);
}

/* ─────────────────────────────────────────────────────────  La copia */

const CLAVE = "nexo:hoy:tiempo";
/** Más vieja que esto, no se enseña: el cielo de hace medio día engaña. */
const VIGENCIA_MS = 6 * 3_600_000;

interface Copia {
  vista: TiempoDeHoy;
  fecha: string;
  guardadoEn: number;
}

const oyentes = new Set<() => void>();

function guardar(copia: Copia) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(copia));
  } catch {
    // Modo privado o sin sitio: la próxima vez, el esqueleto.
  }
  for (const o of oyentes) o();
}

function suscribir(o: () => void) {
  oyentes.add(o);
  const alCambiar = (e: StorageEvent) => {
    if (e.key === CLAVE) o();
  };
  window.addEventListener("storage", alCambiar);
  return () => {
    oyentes.delete(o);
    window.removeEventListener("storage", alCambiar);
  };
}

function leerTexto(): string | null {
  try {
    return localStorage.getItem(CLAVE);
  } catch {
    return null;
  }
}

/**
 * El texto guardado si aún vale (menos de `VIGENCIA_MS`). La hora se mira
 * aquí, al leer del almacén, y no al pintar: el render queda puro.
 */
function leerVigente(): string | null {
  const texto = leerTexto();
  if (!texto) return null;
  try {
    const { guardadoEn } = JSON.parse(texto) as Pick<Copia, "guardadoEn">;
    return Date.now() - guardadoEn > VIGENCIA_MS ? null : texto;
  } catch {
    return null;
  }
}

function useCopia(fecha: string): Copia | null {
  // El texto, no el objeto: `useSyncExternalStore` compara por identidad.
  const texto = useSyncExternalStore(suscribir, leerVigente, () => null);
  if (!texto) return null;
  try {
    const c = JSON.parse(texto) as Copia;
    if (c.fecha !== fecha || !c.vista?.horas) return null;
    return c;
  } catch {
    return null;
  }
}
