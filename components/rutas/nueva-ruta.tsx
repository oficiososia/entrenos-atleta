"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileUp, Repeat, X } from "lucide-react";
import { toast } from "sonner";

import { medidaDeLaRuta, simplificarRuta } from "@/lib/rutas/forma-de-la-ruta";
import { leerGpx, type PuntoDeRuta } from "@/lib/rutas/gpx";
import { GPX_MAX_BYTES, kmDe, NOMBRE_MAX } from "@/lib/rutas/mis-rutas";
import type { DeporteDeRuta } from "@/lib/rutas/paso-por-la-ruta";
import { MAX_PUEBLOS, MIN_PUEBLOS, nombreDePueblos, type PuebloDePaso } from "@/lib/rutas/pueblos";
import { crearRutaDePueblos, guardarRutaGpx } from "@/app/(app)/rutas/actions";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";
import { BuscadorDeSitios } from "@/components/meteo/buscador-de-sitios";
import { Button } from "@/components/ui/button";
import { Campo, Input } from "@/components/ui/input";
import { SelectorSegmentado } from "@/components/ui/selector-segmentado";

import styles from "./mis-rutas.module.css";

/**
 * AÑADIR UNA RUTA a «Mis rutas» (`/rutas/nueva`), de una de las dos formas que
 * decidió el dueño (18-nov-2026):
 *   · `modo="gpx"`: un GPX exportado de Strava, Garmin Connect o Komoot. Se
 *     lee EN EL NAVEGADOR (`leerGpx`, hasta `GPX_MAX_BYTES`), se simplifica
 *     (`simplificarRuta`) y solo esos puntos van a la action; el fichero no
 *     se sube.
 *   · `modo="pueblos"`: los pueblos de paso, en orden, con el buscador de
 *     municipios de «El tiempo» (`BuscadorDeSitios`); la ruta por carretera la
 *     traza el servidor con BRouter (o va en línea recta si no responde, y se
 *     dice).
 * Al guardar, al detalle de la ruta.
 */
export function NuevaRuta({ modo }: { modo: "gpx" | "pueblos" }) {
  const [deporte, setDeporte] = useState<DeporteDeRuta>("bici");
  return (
    <div className={`vidrio concentrica ${styles.tarjeta}`}>
      <SelectorSegmentado
        etiqueta="Deporte"
        opciones={[
          { id: "bici", etiqueta: "Bici" },
          { id: "carrera", etiqueta: "Carrera" },
        ]}
        valor={deporte}
        onCambio={setDeporte}
      />
      {modo === "gpx" ? <DesdeGpx deporte={deporte} /> : <DesdePueblos deporte={deporte} />}
    </div>
  );
}

function useIrALaRuta() {
  const router = useRouter();
  return (id: string) => router.push(`/rutas/${id}`, { transitionTypes: IR_AL_DETALLE });
}

interface Leida {
  puntos: PuntoDeRuta[];
  largoM: number;
  subidaM: number;
  sinUsar: number;
}

function DesdeGpx({ deporte }: { deporte: DeporteDeRuta }) {
  const fichero = useRef<HTMLInputElement>(null);
  const [leida, setLeida] = useState<Leida | null>(null);
  const [nombre, setNombre] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const [guardando, empezar] = useTransition();
  const irALaRuta = useIrALaRuta();

  const leer = async (f: File) => {
    setError(null);
    setLeida(null);
    if (f.size > GPX_MAX_BYTES) {
      setError(`El GPX pasa de ${GPX_MAX_BYTES / 1024 / 1024} MB.`);
      return;
    }
    setLeyendo(true);
    try {
      const r = leerGpx(await f.text());
      if (!r.ok) {
        setError(`${r.error}.`);
        return;
      }
      const puntos = simplificarRuta(r.ruta.puntos);
      const medida = medidaDeLaRuta(puntos);
      if (!medida) {
        setError("La ruta es demasiado corta.");
        return;
      }
      setLeida({ puntos, largoM: medida.largoM, subidaM: medida.subidaM, sinUsar: r.sinUsar });
      setNombre((r.ruta.nombre ?? f.name.replace(/\.gpx$/i, "")).slice(0, NOMBRE_MAX));
    } catch {
      setError("No se ha podido leer el fichero.");
    } finally {
      setLeyendo(false);
    }
  };

  const guardar = () =>
    empezar(async () => {
      if (!leida) return;
      const r = await guardarRutaGpx({ nombre, deporte, puntos: leida.puntos });
      if (r.ok) irALaRuta(r.datos.id);
      else setError(r.motivo);
    });

  return (
    <>
      <p className={styles.linea}>En Strava, Garmin Connect o Komoot: abre la ruta o la actividad y «Exportar GPX».</p>
      <input
        ref={fichero}
        type="file"
        accept=".gpx,application/gpx+xml,application/xml,text/xml"
        className={styles.fichero}
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void leer(f);
          e.target.value = "";
        }}
      />
      <Button type="button" variant={leida ? "outline" : "oro"} size="lg" disabled={leyendo} onClick={() => fichero.current?.click()}>
        <FileUp className="size-5" aria-hidden />
        {leida ? "Elegir otro GPX" : "Elegir un GPX"}
      </Button>

      {leida && (
        <>
          <p className={styles.medida}>
            {kmDe(leida.largoM)}
            {leida.subidaM > 0 ? ` · ${leida.subidaM} m+` : ""}
            {leida.sinUsar > 0 ? ` · ${leida.sinUsar === 1 ? "1 ruta más" : `${leida.sinUsar} rutas más`} en el GPX sin usar` : ""}
          </p>
          <Campo etiqueta="Nombre">
            <Input value={nombre} maxLength={NOMBRE_MAX} onChange={(e) => setNombre(e.target.value)} />
          </Campo>
          <Button type="button" variant="oro" size="lg" disabled={guardando || nombre.trim().length === 0} onClick={guardar}>
            Guardar la ruta
          </Button>
        </>
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </>
  );
}

function DesdePueblos({ deporte }: { deporte: DeporteDeRuta }) {
  const [pueblos, setPueblos] = useState<PuebloDePaso[]>([]);
  // Hasta que lo escribe él, el nombre son los pueblos (y cambia con ellos).
  const [nombreEscrito, setNombreEscrito] = useState<string | null>(null);
  const nombre = nombreEscrito ?? nombreDePueblos(pueblos);
  const [error, setError] = useState<string | null>(null);
  const [guardando, empezar] = useTransition();
  const irALaRuta = useIrALaRuta();
  const lleno = pueblos.length >= MAX_PUEBLOS;
  const primero = pueblos[0];
  const cerrada = pueblos.length > 1 && primero.nombre === pueblos.at(-1)!.nombre;

  const anadir = (p: PuebloDePaso) => {
    setError(null);
    setPueblos((ps) => (ps.length >= MAX_PUEBLOS ? ps : [...ps, { nombre: p.nombre, lat: p.lat, lon: p.lon }]));
  };

  const guardar = () =>
    empezar(async () => {
      setError(null);
      const r = await crearRutaDePueblos({ nombre: nombre.trim() || undefined, deporte, pueblos });
      if (!r.ok) {
        setError(r.motivo);
        return;
      }
      if (r.datos.enLineaRecta) toast.warning("Ruta en línea recta", { description: "No se ha podido trazar por carretera: va en línea recta entre pueblos." });
      irALaRuta(r.datos.id);
    });

  return (
    <>
      {pueblos.length > 0 && (
        <ol className={styles.pueblos} aria-label="Pueblos de paso">
          {pueblos.map((p, i) => (
            <li key={`${i}-${p.nombre}`} className={styles.pueblo}>
              <span className={styles.puebloNumero}>{i + 1}</span>
              <span className={styles.puebloNombre}>{p.nombre}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Quitar ${p.nombre}`}
                onClick={() => setPueblos((ps) => ps.filter((_, j) => j !== i))}
              >
                <X className="size-5" aria-hidden />
              </Button>
            </li>
          ))}
        </ol>
      )}

      {!lleno && (
        <BuscadorDeSitios
          placeholder={pueblos.length === 0 ? "Pueblo de salida" : "Siguiente pueblo"}
          ocupado={guardando}
          alEscribir={() => setError(null)}
          alElegir={anadir}
        />
      )}

      {pueblos.length >= MIN_PUEBLOS && !cerrada && !lleno && (
        <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => anadir(primero)}>
          <Repeat className="size-4" aria-hidden />
          Volver a {primero.nombre}
        </Button>
      )}

      {pueblos.length >= MIN_PUEBLOS && (
        <>
          <Campo etiqueta="Nombre">
            <Input value={nombre} maxLength={NOMBRE_MAX} onChange={(e) => setNombreEscrito(e.target.value)} />
          </Campo>
          <Button type="button" variant="oro" size="lg" disabled={guardando} onClick={guardar}>
            {guardando ? "Trazando…" : "Trazar y guardar"}
          </Button>
        </>
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </>
  );
}
