"use client";

/**
 * «SUBIR ACTIVIDAD» (21-dic-2026): el atleta sube el .FIT de lo que ha hecho
 * mientras Nexo no puede traerlo de intervals.icu. Un botón y su hoja:
 *
 *   1. Elegir: zona de soltar (en el escritorio, arrastrar o elegir; en el
 *      móvil, elegir) y una ayuda corta de cómo sacar el .FIT de Garmin Connect.
 *   2. Leyendo: el servidor lee el fichero (`/api/actividades/subir`, paso
 *      `leer`), sin guardar nada.
 *   3. Vista previa: lo leído (deporte, hora, duración, distancia, ritmo o
 *      potencia, pulso, TSS) y la sesión que quedará hecha. Si ya está en Nexo,
 *      lo dice y no deja guardarla otra vez.
 *   4. Hecho: el check, con qué sesión se casó, y «Ver actividad».
 *
 * Lo usan Actividades (cabecera) y el detalle del día, en una sesión
 * planificada sin actividad (`asignacionId` + `dia`: se casa con esa sesión) y
 * en un día sin plan (solo `dia`).
 */
import { useCallback, useId, useRef, useState, useSyncExternalStore, type DragEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, FileUp, Upload } from "lucide-react";

import { Button } from "@/components/ui/button";
import { buttonClassName } from "@/components/ui/button-clases";
import { Sheet, SheetAcciones, SheetDescripcion, SheetTitulo } from "@/components/ui/sheet";
import { AvisoEnLinea } from "@/components/ui/aviso-en-linea";
import { CheckDibujado } from "@/components/ui/check-dibujado";
import { SportIcon } from "@/components/icons/sport";
import { sportLabel, sportToDiscipline } from "@/lib/actividades/discipline";
import { duracionAlMinuto } from "@/lib/duracion";
import {
  formatDistance,
  formatElevation,
  formatHR,
  formatPace,
  formatPower,
  formatSpeed,
  formatSwimPace,
} from "@/lib/actividades/format";
import type { SesionDelDia, VistaPrevia } from "@/lib/actividades/fit/subida";
import { cn } from "@/lib/utils";

import s from "./subir-actividad.module.css";

const TOPE_BYTES = 4 * 1024 * 1024;

/** ¿Ratón (escritorio)? En el móvil el `accept` deja en gris los .fit en iOS (no conoce su tipo). */
const PUNTERO_FINO = "(hover: hover) and (pointer: fine)";
function suscribirPuntero(cb: () => void) {
  const m = window.matchMedia(PUNTERO_FINO);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}
const punteroFino = () => window.matchMedia(PUNTERO_FINO).matches;
const NOMBRE_VALIDO = /\.(fit|zip|fit\.gz)$/i;

type Estado =
  | { paso: "elegir"; error?: string }
  | { paso: "leyendo"; fichero: File }
  | { paso: "vista"; fichero: File; vista: VistaPrevia; error?: string }
  | { paso: "guardando"; fichero: File; vista: VistaPrevia }
  | { paso: "hecho"; id: string; emparejadaCon: SesionDelDia | null; tss: number | null };

interface RespuestaLeer {
  ok: boolean;
  error?: string;
  vista?: VistaPrevia;
}
interface RespuestaGuardar {
  ok: boolean;
  error?: string;
  duplicada?: string;
  id?: string;
  emparejadaCon?: SesionDelDia | null;
  carga?: { tss: number | null };
}

async function enviar<T>(fichero: File, paso: "leer" | "guardar", asignacionId?: string): Promise<T> {
  const form = new FormData();
  form.set("fichero", fichero);
  form.set("paso", paso);
  if (asignacionId) form.set("asignacion", asignacionId);
  const r = await fetch("/api/actividades/subir", { method: "POST", body: form });
  const json = (await r.json().catch(() => null)) as T | null;
  if (!json) throw new Error("respuesta vacía");
  return json;
}

/** «dom, 20 dic · 10:00» de la hora de pared del reloj (`YYYY-MM-DDTHH:mm:ss`). */
function cuando(local: string): string {
  const d = new Date(`${local.slice(0, 19)}Z`);
  const dia = d.toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  const hora = d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
  return `${dia} · ${hora}`;
}

const BASE_DEL_TSS: Record<string, string> = { power: "por potencia", pace: "por ritmo", hr: "por pulso" };

function Cifras({ vista }: { vista: VistaPrevia }) {
  const a = vista.actividad;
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
  filas.push(["TSS", vista.carga.tss != null ? String(Math.round(vista.carga.tss)) : "—"]);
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

function Series({ vista }: { vista: VistaPrevia }) {
  const { series } = vista.actividad;
  const lista: Array<[string, boolean]> = [
    ["Pulso", series.pulso],
    ["Potencia", series.potencia],
    ["Ritmo", series.ritmo],
    ["GPS", series.gps],
    ["Altitud", series.altitud],
  ];
  return (
    <ul className={s.series} aria-label="Datos que trae el fichero">
      {lista.map(([k, hay]) => (
        <li key={k} className={s.serie} data-falta={hay ? undefined : true}>
          <span className="sr-only">{hay ? "Con " : "Sin "}</span>
          {k}
        </li>
      ))}
    </ul>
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
  /** El día desde el que se sube (el de la sesión, o uno sin plan), para avisar si el fichero es de otro. */
  dia?: string;
  variante?: "outline" | "ghost";
  className?: string;
}) {
  const router = useRouter();
  const [abierta, setAbierta] = useState(abrirAlEntrar);
  const [estado, setEstado] = useState<Estado>({ paso: "elegir" });
  const [encima, setEncima] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const idAyuda = useId();
  const conRaton = useSyncExternalStore(suscribirPuntero, punteroFino, () => false);

  const cerrar = useCallback(() => {
    setAbierta(false);
    // Tras la salida de la hoja (la congela `Sheet`), vuelve al principio.
    setTimeout(() => setEstado({ paso: "elegir" }), 250);
  }, []);

  const leer = useCallback(async (fichero: File) => {
    if (!NOMBRE_VALIDO.test(fichero.name)) {
      setEstado({ paso: "elegir", error: "Elige un fichero .fit (o el .zip que baja Garmin Connect)." });
      return;
    }
    if (fichero.size > TOPE_BYTES) {
      setEstado({ paso: "elegir", error: "El fichero es demasiado grande (4 MB como mucho). Sube solo esa actividad." });
      return;
    }
    setEstado({ paso: "leyendo", fichero });
    try {
      const r = await enviar<RespuestaLeer>(fichero, "leer", asignacionId);
      if (!r.ok || !r.vista) setEstado({ paso: "elegir", error: r.error ?? "No hemos podido leer el fichero." });
      else setEstado({ paso: "vista", fichero, vista: r.vista });
    } catch {
      setEstado({ paso: "elegir", error: "No hemos podido conectar. Comprueba tu conexión e inténtalo de nuevo." });
    }
  }, [asignacionId]);

  const guardar = useCallback(async () => {
    if (estado.paso !== "vista") return;
    const { fichero, vista } = estado;
    setEstado({ paso: "guardando", fichero, vista });
    try {
      const r = await enviar<RespuestaGuardar>(fichero, "guardar", asignacionId);
      if (r.ok && r.id) {
        setEstado({ paso: "hecho", id: r.id, emparejadaCon: r.emparejadaCon ?? null, tss: r.carga?.tss ?? null });
        router.refresh();
      } else {
        const duplicada = r.duplicada ? { id: r.duplicada, mismoFichero: false } : vista.duplicada;
        setEstado({ paso: "vista", fichero, vista: { ...vista, duplicada }, error: r.duplicada ? undefined : r.error });
      }
    } catch {
      setEstado({ paso: "vista", fichero, vista, error: "No hemos podido conectar. Inténtalo de nuevo." });
    }
  }, [estado, asignacionId, router]);

  function alSoltar(e: DragEvent) {
    e.preventDefault();
    setEncima(false);
    const f = e.dataTransfer.files?.[0];
    if (f) void leer(f);
  }

  const vista = estado.paso === "vista" || estado.paso === "guardando" ? estado.vista : null;
  const disciplina = vista ? sportToDiscipline(vista.actividad.sportType) : null;
  // La sesión que quedará hecha: la elegida (detalle del día) o la libre de ese día.
  const sesion = vista
    ? (vista.sesiones.find((x) => x.id === asignacionId) ?? vista.sesiones.find((x) => !x.ocupada) ?? null)
    : null;
  const otroDia = vista && dia && vista.actividad.startDateLocal.slice(0, 10) !== dia;

  return (
    <>
      <Button
        type="button"
        variant={variante}
        size="sm"
        className={className}
        onClick={() => setAbierta(true)}
        aria-haspopup="dialog"
      >
        <Upload className="size-4" aria-hidden strokeWidth={1.75} />
        Subir actividad
      </Button>

      <Sheet open={abierta} onClose={cerrar} label="Subir actividad">
        <SheetTitulo>Subir actividad</SheetTitulo>

        {estado.paso === "elegir" && (
          <div className={s.paso} key="elegir">
            <SheetDescripcion>
              {asignacionId
                ? "Sube el .FIT de lo que has hecho: tu entrenador lo verá y la sesión quedará hecha."
                : "Sube el .FIT de lo que has hecho: tu entrenador lo verá. Si ese día tenías una sesión, quedará hecha."}
            </SheetDescripcion>
            <div
              className={s.bandeja}
              data-encima={encima || undefined}
              onDragOver={(e) => {
                e.preventDefault();
                setEncima(true);
              }}
              onDragLeave={() => setEncima(false)}
              onDrop={alSoltar}
            >
              <label className={s.zona}>
                <input
                  ref={input}
                  type="file"
                  className={s.input}
                  // Sin `accept` en el móvil: iOS deja en gris los .fit (no conoce su tipo). Lo valida el servidor.
                  accept={conRaton ? ".fit,.zip,.gz" : undefined}
                  aria-describedby={idAyuda}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) void leer(f);
                  }}
                />
                <span className={s.icono}>
                  <FileUp className="size-6" aria-hidden strokeWidth={1.75} />
                </span>
                <span className={s.zonaTitulo}>
                  <span className={s.soloEscritorio}>Arrastra aquí tu .FIT o elígelo</span>
                  <span className={s.soloMovil}>Elegir archivo .FIT</span>
                </span>
                <span className={s.zonaDetalle} id={idAyuda}>
                  .fit o el .zip de Garmin Connect · hasta 4 MB
                </span>
              </label>
            </div>
            {estado.error && <AvisoEnLinea tono="error" titulo={estado.error} />}
            <Ayuda />
          </div>
        )}

        {estado.paso === "leyendo" && (
          <div className={s.paso} key="leyendo" role="status" aria-live="polite">
            <SheetDescripcion>Leyendo {estado.fichero.name}…</SheetDescripcion>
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

        {vista && (estado.paso === "vista" || estado.paso === "guardando") && (
          <div className={s.paso} key="vista">
            <SheetDescripcion>Esto es lo que hemos leído. Si está bien, guárdala.</SheetDescripcion>
            <div className={s.ficha}>
              <div className={s.fichaNucleo}>
                <div className={s.cabeza}>
                  <span className={s.deporte} aria-hidden>
                    {disciplina ? <SportIcon discipline={disciplina} className="size-5" /> : <FileUp className="size-5" strokeWidth={1.75} />}
                  </span>
                  <div className={s.cabezaTexto}>
                    <div className={s.nombre}>{sportLabel(vista.actividad.sportType)}</div>
                    <div className={s.cuando}>{cuando(vista.actividad.startDateLocal)}</div>
                  </div>
                </div>
                <Cifras vista={vista} />
                <Series vista={vista} />
              </div>
            </div>

            {vista.carga.tss == null && vista.carga.motivo && (
              <p className={s.sinSesion}>Sin TSS: {vista.carga.motivo}.</p>
            )}
            {vista.carga.tss != null && BASE_DEL_TSS[vista.carga.basis] && (
              <p className={s.sinSesion}>TSS calculado {BASE_DEL_TSS[vista.carga.basis]}, con tus umbrales.</p>
            )}

            {vista.duplicada ? (
              <AvisoEnLinea
                tono="advertencia"
                titulo="Esta actividad ya está en Nexo"
                accion={
                  <Link href={`/actividades/${vista.duplicada.id}`} className={buttonClassName({ variant: "outline", size: "sm" })} onClick={cerrar}>
                    Verla
                  </Link>
                }
              >
                {vista.duplicada.mismoFichero ? "Ya subiste este mismo fichero." : "Hay otra con la misma hora y duración."}
              </AvisoEnLinea>
            ) : sesion ? (
              <div className={s.sesion}>
                <CheckDibujado size={18} />
                <span>
                  Quedará hecha: <strong>{sesion.titulo}</strong>
                </span>
              </div>
            ) : (
              <p className={s.sinSesion}>Ese día no hay una sesión de este deporte: quedará como actividad libre.</p>
            )}
            {otroDia && !vista.duplicada && (
              <AvisoEnLinea tono="dato" titulo="El fichero es de otro día">
                Se guardará en el {cuando(vista.actividad.startDateLocal).split(" · ")[0]}, no en {asignacionId ? "esta sesión" : "este día"}.
              </AvisoEnLinea>
            )}
            {estado.paso === "vista" && estado.error && <AvisoEnLinea tono="error" titulo={estado.error} />}

            <SheetAcciones>
              <Button
                type="button"
                variant="brand"
                onClick={guardar}
                loading={estado.paso === "guardando"}
                disabled={!!vista.duplicada}
              >
                Guardar
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEstado({ paso: "elegir" })}
                disabled={estado.paso === "guardando"}
              >
                Elegir otro
              </Button>
            </SheetAcciones>
          </div>
        )}

        {estado.paso === "hecho" && (
          <div className={s.paso} key="hecho" role="status">
            <div className={s.hecho}>
              <span className={s.hechoIcono}>
                <CheckDibujado size={28} celebrar />
              </span>
              <p className={s.hechoTitulo}>Actividad guardada</p>
              <p className={s.hechoDetalle}>
                {estado.emparejadaCon
                  ? `«${estado.emparejadaCon.titulo}» ya está hecha.`
                  : "Está en tus actividades."}
                {estado.tss != null && ` ${Math.round(estado.tss)} TSS para tu carga.`}
              </p>
            </div>
            <SheetAcciones>
              <Link
                href={`/actividades/${estado.id}`}
                className={buttonClassName({ variant: "brand", size: "md" })}
                onClick={cerrar}
              >
                Ver actividad
              </Link>
              <Button type="button" variant="outline" onClick={() => setEstado({ paso: "elegir" })}>
                Subir otra
              </Button>
            </SheetAcciones>
          </div>
        )}
      </Sheet>
    </>
  );
}
