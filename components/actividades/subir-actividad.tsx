"use client";

/**
 * «SUBIR ACTIVIDAD» (21-dic-2026; varios archivos, 27-dic): el atleta sube los
 * .FIT de lo que ha hecho. Es lo único que entra mientras Nexo no traiga las
 * actividades de intervals.icu, y el plan B cuando las traiga. Un botón y su hoja:
 *
 *   1. Elegir uno o varios: zona de soltar (en el escritorio, arrastrar o
 *      elegir; en el móvil, elegir) y una ayuda corta de cómo sacar el .FIT.
 *   2. El servidor los lee de uno en uno (`/api/actividades/subir`, paso
 *      `leer`), sin guardar nada.
 *   3. Con UNO, su vista previa entera; con VARIOS, una fila por archivo con
 *      su estado (leyendo, lista, guardada, ya estaba, no vale y por qué). Un
 *      triatlón enseña sus deportes y sus transiciones.
 *   4. «Guardar» los guarda de uno en uno. El que falla se queda, con su
 *      «Reintentar»; los demás siguen (`lib/actividades/cola-de-subida.ts`).
 *
 * CERRAR LA HOJA NO TIRA NADA: lo que quede por guardar sigue ahí al abrirla.
 *
 * Lo usan Actividades (cabecera) y el detalle del día, en una sesión
 * planificada sin actividad (`asignacionId` + `dia`: se casa con esa sesión) y
 * en un día sin plan (solo `dia`).
 */
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type DragEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, ChevronRight, FileUp, Loader2, RotateCw, TriangleAlert, Upload, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { buttonClassName } from "@/components/ui/button-clases";
import { Sheet, SheetAcciones, SheetDescripcion, SheetTitulo } from "@/components/ui/sheet";
import { AvisoEnLinea } from "@/components/ui/aviso-en-linea";
import { CheckDibujado } from "@/components/ui/check-dibujado";
import { SportIcon } from "@/components/icons/sport";
import {
  archivoDeLaSesion,
  copiaEnMemoria,
  guardarArchivo,
  hayQueGuardar,
  leerArchivo,
  nuevosArchivos,
  quedaAlgo,
  resumenDeLaCola,
  TOPE_ARCHIVOS,
  type ArchivoSubido,
  type EstadoDeArchivo,
} from "@/lib/actividades/cola-de-subida";
import { sportLabel, sportToDiscipline } from "@/lib/actividades/discipline";
import type { Anadido } from "@/lib/actividades/fit/completar";
import type { TramoPrevio, VistaPrevia } from "@/lib/actividades/fit/subida";
import {
  formatDistance,
  formatElevation,
  formatHR,
  formatPace,
  formatPower,
  formatSpeed,
  formatSwimPace,
} from "@/lib/actividades/format";
import { multideportesDe, type Multideporte } from "@/lib/actividades/multideporte";
import { duracionAlMinuto, duracionDelPaso } from "@/lib/duracion";
import { cn } from "@/lib/utils";

import s from "./subir-actividad.module.css";

/** ¿Ratón (escritorio)? En el móvil el `accept` deja en gris los .fit en iOS (no conoce su tipo). */
const PUNTERO_FINO = "(hover: hover) and (pointer: fine)";
function suscribirPuntero(cb: () => void) {
  const m = window.matchMedia(PUNTERO_FINO);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}
const punteroFino = () => window.matchMedia(PUNTERO_FINO).matches;

/** «dom, 20 dic · 10:00» de la hora de pared del reloj (`YYYY-MM-DDTHH:mm:ss`). */
function cuando(local: string): string {
  const d = new Date(`${local.slice(0, 19)}Z`);
  const dia = d.toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  const hora = d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
  return `${dia} · ${hora}`;
}

const BASE_DEL_TSS: Record<string, string> = { power: "por potencia", pace: "por ritmo", hr: "por pulso" };

const LO_ANADIDO: Record<Anadido, string> = {
  recorrido: "el recorrido",
  series: "las gráficas",
  zonas: "las zonas",
  vueltas: "las vueltas",
  sesion: "su sesión del plan",
};
/** «el recorrido, las gráficas y las zonas» */
function enumerar(cosas: readonly Anadido[]): string {
  const t = [...new Set(cosas)].map((c) => LO_ANADIDO[c]);
  return t.length > 1 ? `${t.slice(0, -1).join(", ")} y ${t[t.length - 1]}` : (t[0] ?? "lo que le faltaba");
}

/** El triatlón que forman los tramos de un archivo, si lo forman todos. */
function multideporteDe(vista: VistaPrevia): Multideporte<{ i: number }> | null {
  const [m] = multideportesDe(
    vista.tramos.map(({ actividad: a }, i) => ({
      i,
      sport_type: a.sportType,
      start_date_local: a.startDateLocal,
      moving_time_s: a.movingTimeS,
      elapsed_time_s: a.elapsedTimeS,
    })),
  );
  return m && m.tramos.length === vista.tramos.length ? m : null;
}

const nombreDe = (vista: VistaPrevia) =>
  vista.tramos.length === 1 ? sportLabel(vista.tramos[0].actividad.sportType) : (multideporteDe(vista)?.nombre ?? `${vista.tramos.length} actividades`);

function Cifras({ t }: { t: TramoPrevio }) {
  const a = t.actividad;
  const d = sportToDiscipline(a.sportType);
  const filas: Array<[string, string]> = [
    ["Duración", a.movingTimeS == null ? "—" : duracionAlMinuto(a.movingTimeS)],
    ["Distancia", formatDistance(a.distanceM, d)],
  ];
  if (d === "carrera") filas.push(["Ritmo", formatPace(a.averageSpeed)]);
  else if (d === "natacion") filas.push(["Ritmo", formatSwimPace(a.averageSpeed)]);
  else if (d === "ciclismo") filas.push(["Velocidad", formatSpeed(a.averageSpeed)]);
  if (a.averageWatts != null) filas.push(["Potencia", formatPower(a.averageWatts)]);
  if (a.weightedAverageWatts != null && d === "ciclismo") filas.push(["NP", formatPower(a.weightedAverageWatts)]);
  filas.push(["Pulso medio", formatHR(a.averageHeartrate)]);
  if (a.totalElevationGain != null && d !== "natacion") filas.push(["Desnivel", formatElevation(a.totalElevationGain)]);
  if (a.piscinaM) filas.push(["Piscina", t.largos > 0 ? `${t.largos} × ${a.piscinaM} m` : `${a.piscinaM} m`]);
  filas.push(["TSS", t.carga.tss != null ? String(Math.round(t.carga.tss)) : "—"]);
  return (
    <dl className={s.cifras}>
      {filas.map(([k, v]) => (
        <div key={k} className={s.cifra}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Series({ t }: { t: TramoPrevio }) {
  const { series, piscinaM } = t.actividad;
  const todas: Array<[string, boolean]> = [
    ["Pulso", series.pulso],
    ["Potencia", series.potencia],
    ["Ritmo", series.ritmo],
    ["Recorrido", series.gps],
    ["Altitud", series.altitud],
  ];
  // En una piscina no hay recorrido ni altitud que echar de menos: solo lo que trae.
  const lista = piscinaM ? todas.filter(([, hay]) => hay) : todas;
  if (lista.length === 0) return null;
  return (
    <ul className={s.series} aria-label="Datos que trae el archivo">
      {lista.map(([k, hay]) => (
        <li key={k} className={s.serie} data-falta={hay ? undefined : true}>
          <span className="sr-only">{hay ? "Con " : "Sin "}</span>
          {k}
        </li>
      ))}
    </ul>
  );
}

function IconoDelDeporte({ vista }: { vista: VistaPrevia | null }) {
  // Varios deportes: el icono neutro de «actividad». Sin leer aún, el del archivo.
  const disciplina = vista?.tramos.length === 1 ? sportToDiscipline(vista.tramos[0].actividad.sportType) : null;
  return (
    <span className={s.deporte} aria-hidden>
      {vista ? <SportIcon discipline={disciplina} className="size-5" /> : <FileUp className="size-5" strokeWidth={1.75} />}
    </span>
  );
}

/** Los deportes de un triatlón, con lo que duró cada transición. */
function Tramos({ vista }: { vista: VistaPrevia }) {
  const m = multideporteDe(vista);
  return (
    <ol className={s.tramos}>
      {vista.tramos.map((t, i) => {
        const a = t.actividad;
        const d = sportToDiscipline(a.sportType);
        return (
          <li key={a.startDateLocal}>
            <div className={s.tramo}>
              <SportIcon discipline={d} className="size-5" aria-hidden />
              <span className={s.tramoNombre}>{sportLabel(a.sportType)}</span>
              <span className={s.tramoCifras}>
                {duracionDelPaso(a.movingTimeS)}, {formatDistance(a.distanceM, d)}
              </span>
            </div>
            {m?.transiciones[i] != null ? (
              <p className={s.transicion}>
                Transición {i + 1}, {duracionDelPaso(m.transiciones[i])}
              </p>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

/** Lo leído de UN archivo, entero. */
function VistaDeUno({ vista, asignacionId, dia }: { vista: VistaPrevia; asignacionId?: string; dia?: string }) {
  const [primero] = vista.tramos;
  const una = vista.tramos.length === 1;
  const inicio = primero.actividad.startDateLocal;
  const repetidas = vista.tramos.filter((t) => t.duplicada);
  const todas = repetidas.length === vista.tramos.length;
  const falta = repetidas.flatMap((t) => t.duplicada!.falta);
  // Las sesiones que quedarán hechas: la elegida (detalle del día) o la libre de ese día y deporte.
  const sesiones = [
    ...new Set(
      vista.tramos
        .filter((t) => !t.duplicada)
        .map((t) => (t.sesiones.find((x) => x.id === asignacionId) ?? t.sesiones.find((x) => !x.ocupada))?.titulo)
        .filter((x) => x != null),
    ),
  ];
  return (
    <>
      <SheetDescripcion>{todas ? "Esto es lo que hemos leído." : "Esto es lo que hemos leído. Si está bien, guárdalo."}</SheetDescripcion>
      <div className={s.ficha}>
        <div className={s.fichaNucleo}>
          <div className={s.cabeza}>
            <IconoDelDeporte vista={vista} />
            <div className={s.cabezaTexto}>
              <div className={s.nombre}>{nombreDe(vista)}</div>
              <div className={s.cuando}>{cuando(inicio)}</div>
            </div>
          </div>
          {una ? (
            <>
              <Cifras t={primero} />
              <Series t={primero} />
            </>
          ) : (
            <Tramos vista={vista} />
          )}
        </div>
      </div>

      {una && primero.carga.tss == null && primero.carga.motivo && <p className={s.sinSesion}>Sin TSS: {primero.carga.motivo}.</p>}
      {una && primero.carga.tss != null && BASE_DEL_TSS[primero.carga.basis] && (
        <p className={s.sinSesion}>TSS calculado {BASE_DEL_TSS[primero.carga.basis]}, con tus umbrales.</p>
      )}

      {todas ? (
        <AvisoEnLinea
          tono="dato"
          titulo="Ya está en Nexo"
          accion={
            <Link href={`/actividades/${primero.duplicada!.id}`} className={buttonClassName({ variant: "outline", size: "sm" })}>
              Verla
            </Link>
          }
        >
          {falta.length > 0
            ? `Pero le falta algo que este archivo sí trae: ${enumerar(falta)}. Lo añadimos sin tocar lo demás.`
            : repetidas.every((t) => t.duplicada!.mismoFichero)
              ? "Ya subiste este mismo archivo."
              : "Hay otra del mismo deporte, a la misma hora y con la misma duración."}
        </AvisoEnLinea>
      ) : sesiones.length > 0 ? (
        <div className={s.sesion}>
          <CheckDibujado size={18} />
          <span>
            {sesiones.length === 1 ? "Quedará hecha: " : "Quedarán hechas: "}
            <strong>{sesiones.join(", ")}</strong>
          </span>
        </div>
      ) : (
        <p className={s.sinSesion}>
          {una ? "Ese día no hay una sesión de este deporte: quedará como actividad libre." : "Ese día no hay sesiones de estos deportes: quedarán como actividades libres."}
        </p>
      )}
      {!todas && repetidas.length > 0 && <p className={s.sinSesion}>Algún deporte ya estaba en Nexo: ese no se repite.</p>}
      {dia && inicio.slice(0, 10) !== dia && !todas && (
        <AvisoEnLinea tono="dato" titulo="El archivo es de otro día">
          Se guardará en el {cuando(inicio).split(" · ")[0]}, no en {asignacionId ? "esta sesión" : "este día"}.
        </AvisoEnLinea>
      )}
    </>
  );
}

/** El estado de una fila, con su icono y su palabra: el color nunca va solo. */
function estadoDeLaFila(estado: EstadoDeArchivo): { palabra: string; tono: "neutro" | "bien" | "mal"; icono: ReactNode } {
  const gira = <Loader2 className="animate-spin" strokeWidth={2} aria-hidden />;
  switch (estado.paso) {
    case "espera":
      return { palabra: "En espera", tono: "neutro", icono: null };
    case "leyendo":
      return { palabra: "Leyendo…", tono: "neutro", icono: gira };
    case "lista":
      return hayQueGuardar(estado.vista)
        ? { palabra: estado.vista.tramos.every((t) => t.duplicada) ? "Por completar" : "Lista", tono: "neutro", icono: null }
        : { palabra: "Ya estaba", tono: "neutro", icono: <Check strokeWidth={2.4} /> };
    case "guardando":
      return estado.turno ? { palabra: "En espera", tono: "neutro", icono: null } : { palabra: "Guardando…", tono: "neutro", icono: gira };
    case "guardada": {
      const nuevas = estado.tramos.some((t) => t.estado === "guardada");
      const completadas = estado.tramos.some((t) => t.estado === "completada");
      return { palabra: nuevas ? "Guardada" : completadas ? "Completada" : "Ya estaba", tono: nuevas || completadas ? "bien" : "neutro", icono: <Check strokeWidth={2.4} /> };
    }
    case "no_vale":
      return { palabra: "No vale", tono: "mal", icono: <X strokeWidth={2.4} /> };
    case "fallo":
      return { palabra: estado.vista ? "Sin guardar" : "Sin leer", tono: "mal", icono: <TriangleAlert strokeWidth={2} /> };
  }
}

/** Qué ha pasado con lo guardado: la sesión que quedó hecha, lo añadido o lo que falta. */
function detalleDeLoGuardado(estado: Extract<EstadoDeArchivo, { paso: "guardada" }>): string | null {
  if (estado.tramos.some((t) => t.incompleta)) return "Está guardada, pero sin sus gráficas ni su recorrido.";
  const hechas = [...new Set(estado.tramos.filter((t) => t.estado === "guardada").map((t) => t.emparejadaCon?.titulo).filter((x) => x != null))];
  if (hechas.length > 0) return `${hechas.map((h) => `«${h}»`).join(" y ")}: ${hechas.length === 1 ? "hecha" : "hechas"}.`;
  const anadido = estado.tramos.flatMap((t) => t.anadido);
  return anadido.length > 0 ? `Ya estaba: hemos añadido ${enumerar(anadido)}.` : null;
}

function Fila({
  a,
  conEnlace,
  alReintentar,
  alQuitar,
}: {
  a: ArchivoSubido;
  /** Con algo aún sin subir, las filas no llevan a otra pantalla: se perdería. */
  conEnlace: boolean;
  alReintentar: () => void;
  alQuitar: () => void;
}) {
  const { estado } = a;
  const vista = "vista" in estado ? estado.vista : null;
  const { palabra, tono, icono } = estadoDeLaFila(estado);
  const cifras = vista
    ? [
        duracionAlMinuto(vista.tramos.reduce((n, t) => n + t.actividad.movingTimeS, 0)),
        vista.tramos.length === 1 ? formatDistance(vista.tramos[0].actividad.distanceM, sportToDiscipline(vista.tramos[0].actividad.sportType)) : `${vista.tramos.length} deportes`,
      ].filter((x) => x !== "—")
    : [];
  const incompleta = estado.paso === "guardada" && estado.tramos.some((t) => t.incompleta);
  const nota = estado.paso === "no_vale" || estado.paso === "fallo" ? estado.error : estado.paso === "guardada" ? detalleDeLoGuardado(estado) : null;
  const id = !conEnlace ? null : estado.paso === "guardada" ? estado.tramos[0].id : estado.paso === "lista" && !hayQueGuardar(estado.vista) ? estado.vista.tramos[0].duplicada!.id : null;
  const cuerpo = (
    <>
      <IconoDelDeporte vista={vista} />
      <span className={s.filaTexto}>
        <span className={s.filaNombre}>{vista ? nombreDe(vista) : a.nombre}</span>
        {vista ? (
          <span className={s.filaDetalle}>
            {cuando(vista.tramos[0].actividad.startDateLocal)}
            <br />
            {cifras.join(", ")}
          </span>
        ) : null}
      </span>
      <span className={s.filaEstado} data-tono={tono}>
        {icono}
        {palabra}
        {id ? <ChevronRight className={s.filaIr} strokeWidth={2} aria-hidden /> : null}
      </span>
    </>
  );
  return (
    <li className={s.fila} data-estado={estado.paso}>
      {id ? (
        <Link href={`/actividades/${id}`} className={s.filaCuerpo}>
          {cuerpo}
        </Link>
      ) : (
        <div className={s.filaCuerpo}>{cuerpo}</div>
      )}
      {nota ? <p className={s.filaNota}>{nota}</p> : null}
      {estado.paso === "fallo" || incompleta ? (
        <div className={s.filaAcciones}>
          <Button type="button" variant="outline" size="sm" onClick={alReintentar} aria-label={`Reintentar ${a.nombre}`}>
            <RotateCw className="size-4" aria-hidden strokeWidth={1.75} />
            Reintentar
          </Button>
          {estado.paso === "fallo" ? (
            <Button type="button" variant="ghost" size="sm" onClick={alQuitar} aria-label={`Quitar ${a.nombre}`}>
              Quitar
            </Button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function Ayuda() {
  return (
    <details className={s.ayuda}>
      <summary>
        ¿Cómo saco el .FIT de Garmin Connect?
        <ChevronDown className={cn("size-4", s.flecha)} aria-hidden />
      </summary>
      <div className={s.ayudaCuerpo}>
        <ol>
          <li>
            Abre <strong>connect.garmin.com</strong> en el navegador (en el móvil también vale) y entra en la
            actividad.
          </li>
          <li>
            Toca el engranaje de arriba a la derecha y elige <strong>Exportar archivo original</strong>.
          </li>
          <li>
            Se descarga un <strong>.zip</strong>: súbelo tal cual, no hace falta descomprimirlo.
          </li>
        </ol>
        <p>
          En COROS, Wahoo, Zwift, Suunto o Polar busca «Exportar» en la actividad y elige el formato .FIT. Si
          tu app no lo ofrece, pregúntale a tu entrenador.
        </p>
      </div>
    </details>
  );
}

/** Elegir (o soltar) los archivos. */
function ZonaDeElegir({ alElegir }: { alElegir: (archivos: File[]) => void }) {
  const [encima, setEncima] = useState(false);
  const idAyuda = useId();
  const conRaton = useSyncExternalStore(suscribirPuntero, punteroFino, () => false);
  return (
    <div
      className={s.bandeja}
      data-encima={encima || undefined}
      onDragOver={(e) => {
        e.preventDefault();
        setEncima(true);
      }}
      onDragLeave={() => setEncima(false)}
      onDrop={(e: DragEvent) => {
        e.preventDefault();
        setEncima(false);
        alElegir([...e.dataTransfer.files]);
      }}
    >
      <label className={s.zona}>
        <input
          type="file"
          multiple
          className={s.input}
          // Sin `accept` en el móvil: iOS deja en gris los .fit (no conoce su tipo). Lo valida el servidor.
          accept={conRaton ? ".fit,.zip,.gz" : undefined}
          aria-describedby={idAyuda}
          onChange={(e) => {
            const elegidos = [...(e.target.files ?? [])];
            e.target.value = "";
            alElegir(elegidos);
          }}
        />
        <span className={s.icono}>
          <FileUp className="size-6" aria-hidden strokeWidth={1.75} />
        </span>
        <span className={s.zonaTitulo}>
          <span className={s.soloEscritorio}>Arrastra aquí tus .FIT o elígelos</span>
          <span className={s.soloMovil}>Elegir archivos .FIT</span>
        </span>
        <span className={s.zonaDetalle} id={idAyuda}>
          Uno o varios, .fit o el .zip de Garmin Connect. Hasta 4 MB cada uno.
        </span>
      </label>
    </div>
  );
}

export function SubirActividad({
  asignacionId,
  dia,
  variante = "outline",
  className,
  abrirAlEntrar = false,
}: {
  /**
   * La hoja abierta nada más llegar: los vacíos de Actividades, Analítica e
   * Integraciones llevan a `/actividades?subir=1` (la subida es una hoja, no
   * una pantalla).
   */
  abrirAlEntrar?: boolean;
  /** La sesión planificada desde la que se sube (detalle del día). */
  asignacionId?: string;
  /** El día desde el que se sube (el de la sesión, o uno sin plan), para avisar si el archivo es de otro. */
  dia?: string;
  variante?: "outline" | "ghost";
  className?: string;
}) {
  const router = useRouter();
  const [abierta, setAbierta] = useState(abrirAlEntrar);
  const [archivos, setArchivos] = useState<ArchivoSubido[]>([]);
  const [sobran, setSobran] = useState(0);
  // Las peticiones van en fila, una detrás de otra: leer y guardar no se pisan.
  const cola = useRef<Promise<void>>(Promise.resolve());
  const enCola = useCallback((tarea: () => Promise<void>) => {
    cola.current = cola.current.then(tarea).catch((e) => console.error("[subir]", e));
  }, []);

  const poner = useCallback((clave: string, estado: EstadoDeArchivo) => {
    setArchivos((as) => as.map((a) => (a.clave === clave ? { ...a, estado } : a)));
  }, []);

  const leer = useCallback(
    (a: ArchivoSubido) =>
      enCola(async () => {
        poner(a.clave, { paso: "leyendo" });
        poner(a.clave, await leerArchivo(a.archivo, asignacionId));
      }),
    [enCola, poner, asignacionId],
  );

  const anadir = useCallback(
    async (elegidos: File[], ya = archivos) => {
      if (elegidos.length === 0) return;
      const copias = await Promise.all(elegidos.slice(0, TOPE_ARCHIVOS).map(copiaEnMemoria));
      const r = nuevosArchivos(ya, copias);
      setSobran(r.sobran + Math.max(0, elegidos.length - TOPE_ARCHIVOS));
      const claves = new Set(ya.map((a) => a.clave));
      setArchivos((as) => [...as.filter((a) => claves.has(a.clave)), ...r.nuevos]);
      r.nuevos.forEach(leer);
    },
    [archivos, leer],
  );

  const guardar = useCallback(
    (cuales: ArchivoSubido[]) => {
      const deLaSesion = archivoDeLaSesion(archivos, asignacionId);
      const conVista = cuales.flatMap((a) => ("vista" in a.estado && a.estado.vista ? [{ a, vista: a.estado.vista }] : []));
      if (conVista.length === 0) return;
      conVista.forEach(({ a, vista }) => poner(a.clave, { paso: "guardando", vista, turno: true }));
      conVista.forEach(({ a, vista }) =>
        enCola(async () => {
          poner(a.clave, { paso: "guardando", vista, turno: false });
          poner(a.clave, await guardarArchivo(a.archivo, vista, a.clave === deLaSesion ? asignacionId : undefined));
        }),
      );
      enCola(async () => router.refresh());
    },
    [archivos, asignacionId, enCola, poner, router],
  );

  const empezarDeNuevo = useCallback(() => {
    setArchivos([]);
    setSobran(0);
  }, []);

  const pendiente = quedaAlgo(archivos);
  // Recargar o cerrar la pestaña con algo sin subir: el navegador lo pregunta antes.
  useEffect(() => {
    if (!pendiente) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [pendiente]);

  const cerrar = useCallback(() => {
    setAbierta(false);
    // Acabado todo, tras la salida de la hoja (la congela `Sheet`) vuelve al principio. Si queda algo, no se tira.
    if (!pendiente) setTimeout(empezarDeNuevo, 250);
  }, [pendiente, empezarDeNuevo]);

  const quitar = (clave: string) => setArchivos((as) => as.filter((a) => a.clave !== clave));
  const reintentar = (a: ArchivoSubido) => ("vista" in a.estado && a.estado.vista ? guardar([a]) : leer(a));

  const porGuardar = archivos.filter((a) => a.estado.paso === "lista" && hayQueGuardar(a.estado.vista));
  const fallidas = archivos.filter((a) => a.estado.paso === "fallo");
  const ocupada = archivos.some((a) => ["espera", "leyendo", "guardando"].includes(a.estado.paso));
  const uno = archivos.length === 1 ? archivos[0] : null;
  const pantalla = archivos.length === 0 ? "elegir" : uno ? (uno.estado.paso === "espera" ? "leyendo" : uno.estado.paso) : "varios";

  return (
    <>
      <Button type="button" variant={variante} size="sm" className={className} onClick={() => setAbierta(true)} aria-haspopup="dialog">
        <Upload className="size-4" aria-hidden strokeWidth={1.75} />
        Subir actividad
      </Button>

      <Sheet open={abierta} onClose={cerrar} label="Subir actividad">
        <SheetTitulo>Subir actividad</SheetTitulo>

        {pantalla === "elegir" && (
          <div className={s.paso} key="elegir">
            <SheetDescripcion>
              {asignacionId
                ? "Sube el .FIT de lo que has hecho: tu entrenador lo verá y la sesión quedará hecha."
                : "Sube los .FIT de lo que has hecho: tu entrenador los verá. Si ese día tenías una sesión, quedará hecha."}
            </SheetDescripcion>
            <ZonaDeElegir alElegir={(elegidos) => anadir(elegidos)} />
            <Ayuda />
          </div>
        )}

        {uno && pantalla === "leyendo" && (
          <div className={s.paso} key="leyendo" role="status" aria-live="polite">
            <SheetDescripcion>Leyendo {uno.nombre}…</SheetDescripcion>
            <div className={s.ficha} aria-hidden>
              <div className={cn(s.fichaNucleo, s.leyendo)}>
                <div className={s.barra} style={{ width: "55%" }} />
                <div className={s.barra} style={{ width: "35%" }} />
                <div className={s.barra} style={{ width: "80%" }} />
                <div className={s.barra} style={{ width: "65%" }} />
              </div>
            </div>
          </div>
        )}

        {uno && uno.estado.paso === "no_vale" && (
          <div className={s.paso} key="no-vale">
            <AvisoEnLinea tono="error" titulo={`No hemos podido usar ${uno.nombre}`}>
              {uno.estado.error}
            </AvisoEnLinea>
            <ZonaDeElegir alElegir={(elegidos) => anadir(elegidos, [])} />
            <Ayuda />
          </div>
        )}

        {uno && uno.estado.paso === "fallo" && !uno.estado.vista && (
          <div className={s.paso} key="sin-leer">
            <AvisoEnLinea tono="error" titulo={`No hemos podido leer ${uno.nombre}`}>
              {uno.estado.error}
            </AvisoEnLinea>
            <SheetAcciones>
              <Button type="button" variant="brand" onClick={() => reintentar(uno)}>
                Reintentar
              </Button>
              <Button type="button" variant="outline" onClick={empezarDeNuevo}>
                Elegir otro
              </Button>
            </SheetAcciones>
          </div>
        )}

        {uno && (uno.estado.paso === "lista" || uno.estado.paso === "guardando" || (uno.estado.paso === "fallo" && uno.estado.vista)) && (
          <div className={s.paso} key="vista">
            <VistaDeUno vista={uno.estado.vista!} asignacionId={asignacionId} dia={dia} />
            {uno.estado.paso === "fallo" && <AvisoEnLinea tono="error" titulo={uno.estado.error} />}
            <SheetAcciones>
              {hayQueGuardar(uno.estado.vista!, asignacionId) && (
                <Button type="button" variant="brand" onClick={() => guardar([uno])} loading={uno.estado.paso === "guardando"}>
                  {uno.estado.paso === "fallo" ? "Reintentar" : uno.estado.vista!.tramos.every((t) => t.duplicada) ? "Completarla" : "Guardar"}
                </Button>
              )}
              <Button type="button" variant="outline" onClick={empezarDeNuevo} disabled={uno.estado.paso === "guardando"}>
                Elegir otro
              </Button>
            </SheetAcciones>
          </div>
        )}

        {uno && uno.estado.paso === "guardada" && (
          <div className={s.paso} key="hecho" role="status">
            <div className={s.hecho}>
              <span className={s.hechoIcono}>
                <CheckDibujado size={28} celebrar />
              </span>
              <p className={s.hechoTitulo}>
                {uno.estado.tramos.every((t) => t.estado !== "guardada")
                  ? "Ya está completa"
                  : uno.estado.tramos.length === 1
                    ? "Actividad guardada"
                    : `${nombreDe(uno.estado.vista)}: ${uno.estado.tramos.length} actividades guardadas`}
              </p>
              <p className={s.hechoDetalle}>{detalleDeLoGuardado(uno.estado) ?? (uno.estado.tramos.length > 1 ? "Están en tus actividades." : "Está en tus actividades.")}</p>
            </div>
            <SheetAcciones>
              {uno.estado.tramos.some((t) => t.incompleta) ? (
                <Button type="button" variant="brand" onClick={() => reintentar(uno)}>
                  Reintentar
                </Button>
              ) : null}
              <Link
                href={`/actividades/${uno.estado.tramos[0].id}`}
                className={buttonClassName({ variant: uno.estado.tramos.some((t) => t.incompleta) ? "outline" : "brand", size: "md" })}
                onClick={cerrar}
              >
                Ver actividad
              </Link>
              {uno.estado.tramos.some((t) => t.incompleta) ? null : (
                <Button type="button" variant="outline" onClick={empezarDeNuevo}>
                  Subir otra
                </Button>
              )}
            </SheetAcciones>
          </div>
        )}

        {pantalla === "varios" && (
          <div className={s.paso} key="varios">
            <p className={s.resumen} role="status" aria-live="polite">
              {resumenDeLaCola(archivos)}
            </p>
            {sobran > 0 && (
              <AvisoEnLinea tono="dato" titulo={`De ${TOPE_ARCHIVOS} en ${TOPE_ARCHIVOS}`}>
                {sobran === 1 ? "Ha quedado 1 archivo fuera: súbelo después." : `Han quedado ${sobran} archivos fuera: súbelos después.`}
              </AvisoEnLinea>
            )}
            <ul className={s.lista}>
              {archivos.map((a) => (
                <Fila key={a.clave} a={a} conEnlace={!pendiente} alReintentar={() => reintentar(a)} alQuitar={() => quitar(a.clave)} />
              ))}
            </ul>
            {porGuardar.length > 0 && <p className={s.sinSesion}>Cada una se une a la sesión de su día y su deporte, si la tenías.</p>}
            <SheetAcciones className={s.acciones}>
              {porGuardar.length > 0 || ocupada ? (
                <Button type="button" variant="brand" onClick={() => guardar(porGuardar)} disabled={ocupada} loading={archivos.some((a) => a.estado.paso === "guardando")}>
                  {porGuardar.length > 1 ? `Guardar las ${porGuardar.length}` : "Guardar"}
                </Button>
              ) : fallidas.length > 0 ? (
                <Button type="button" variant="brand" onClick={() => fallidas.forEach(reintentar)}>
                  {fallidas.length > 1 ? `Reintentar los ${fallidas.length}` : "Reintentar"}
                </Button>
              ) : (
                <Button type="button" variant="brand" onClick={cerrar}>
                  Listo
                </Button>
              )}
              {/* Con alguno sin subir no se ofrece empezar de cero: se perdería. Cerrar no lo tira. */}
              {fallidas.length > 0 ? (
                <Button type="button" variant="outline" onClick={cerrar}>
                  Cerrar
                </Button>
              ) : (
                <Button type="button" variant="outline" onClick={empezarDeNuevo} disabled={ocupada}>
                  {porGuardar.length > 0 ? "Elegir otros" : "Subir más"}
                </Button>
              )}
            </SheetAcciones>
          </div>
        )}
      </Sheet>
    </>
  );
}
