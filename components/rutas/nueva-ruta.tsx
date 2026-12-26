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
import { GuardarEnLaBarra } from "@/components/cuenta/accion-de-barra";
import k from "@/components/cuenta/ajustes.module.css";
import {
  CLASE_FILA,
  GrupoDeAjustes,
  GruposDeAjustes,
  piezasDeFila as f,
  piezasDeFormulario as pf,
} from "@/components/cuenta/lista-de-ajustes";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";
import { BuscadorDeSitios } from "@/components/meteo/buscador-de-sitios";
import { Button } from "@/components/ui/button";
import { SelectorSegmentado } from "@/components/ui/selector-segmentado";
import { cn } from "@/lib/utils";

import { SeccionDeRutas } from "./seccion";
import r from "./rutas-ajustes.module.css";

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
 *
 * Con la base de iPhone de Ajustes (23-dic-2026): el deporte, en su selector
 * bajo un rótulo; el fichero, los pueblos y el nombre, en filas de 44 dentro
 * de sus grupos; «Guardar» al pie (el botón compartido) y arriba, en la barra
 * (`GuardarEnLaBarra`), para cuando el teclado tapa el pie.
 */

/** El `id` del `<form>`: lo necesita el «Guardar» de la barra. */
const FORMULARIO = "nueva-ruta";

export function NuevaRuta({ modo }: { modo: "gpx" | "pueblos" }) {
  const [deporte, setDeporte] = useState<DeporteDeRuta>("bici");
  return (
    <GruposDeAjustes>
      <SeccionDeRutas id="nueva-ruta-deporte" titulo="Deporte">
        <SelectorSegmentado
          etiqueta="Deporte"
          opciones={[
            { id: "bici", etiqueta: "Bici" },
            { id: "carrera", etiqueta: "Carrera" },
          ]}
          valor={deporte}
          onCambio={setDeporte}
        />
      </SeccionDeRutas>
      {modo === "gpx" ? <DesdeGpx deporte={deporte} /> : <DesdePueblos deporte={deporte} />}
    </GruposDeAjustes>
  );
}

function useIrALaRuta() {
  const router = useRouter();
  return (id: string) => router.push(`/rutas/${id}`, { transitionTypes: IR_AL_DETALLE });
}

/** La fila del nombre de la ruta: la etiqueta a la izquierda y el campo a la derecha. */
function FilaDelNombre({
  valor,
  alCambiar,
  invalido,
}: {
  valor: string;
  alCambiar: (v: string) => void;
  invalido?: boolean;
}) {
  return (
    <div className={k.fila}>
      <label htmlFor={`${FORMULARIO}-nombre`} className={cn(pf.etiqueta, "flex-none")}>
        Nombre
      </label>
      <input
        id={`${FORMULARIO}-nombre`}
        type="text"
        value={valor}
        maxLength={NOMBRE_MAX}
        onChange={(e) => alCambiar(e.target.value)}
        placeholder="Vuelta al pantano"
        autoComplete="off"
        autoCapitalize="sentences"
        enterKeyHint="done"
        aria-invalid={invalido || undefined}
        aria-describedby={invalido ? `${FORMULARIO}-estado` : undefined}
        className={pf.campo}
      />
    </div>
  );
}

/** Lo que ha pasado, bajo el botón: solo hay algo que decir cuando falla. */
function Estado({ error }: { error: string | null }) {
  return (
    <p id={`${FORMULARIO}-estado`} className={pf.estado} data-tono={error ? "error" : undefined} role={error ? "alert" : undefined}>
      {error}
    </p>
  );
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
      setError(`El GPX pasa de ${GPX_MAX_BYTES / 1024 / 1024} MB. Elige uno más pequeño.`);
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
        setError("La ruta es demasiado corta. Elige otro GPX.");
        return;
      }
      setLeida({ puntos, largoM: medida.largoM, subidaM: medida.subidaM, sinUsar: r.sinUsar });
      setNombre((r.ruta.nombre ?? f.name.replace(/\.gpx$/i, "")).slice(0, NOMBRE_MAX));
    } catch {
      setError("No se ha podido leer el fichero. Comprueba que es un GPX y elígelo otra vez.");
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

  const sinNombre = nombre.trim().length === 0;

  return (
    <>
      <form
        id={FORMULARIO}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (leida && !sinNombre && !guardando) guardar();
        }}
      >
        <input
          ref={fichero}
          type="file"
          accept=".gpx,application/gpx+xml,application/xml,text/xml"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void leer(f);
            e.target.value = "";
          }}
        />
        <GrupoDeAjustes
          id="nueva-ruta-fichero"
          titulo="Fichero"
          pie="En Strava, Garmin Connect o Komoot: abre la ruta o la actividad y «Exportar GPX». El fichero se lee en tu móvil, no se sube."
        >
          <button
            type="button"
            className={cn(CLASE_FILA, r.filaBoton)}
            data-color="noche"
            disabled={leyendo}
            aria-busy={leyendo || undefined}
            onClick={() => fichero.current?.click()}
          >
            <FileUp className={f.icono} aria-hidden />
            <span className={f.texto}>
              <span className={f.titulo}>{leida ? "GPX leído" : "Fichero GPX"}</span>
              {leida && (
                <span className={cn(f.detalle, "tabular-nums")}>
                  {kmDe(leida.largoM)}
                  {leida.subidaM > 0 ? ` · ${leida.subidaM} m+` : ""}
                  {leida.sinUsar > 0 ? ` · ${leida.sinUsar === 1 ? "1 ruta más" : `${leida.sinUsar} rutas más`} en el GPX sin usar` : ""}
                </span>
              )}
            </span>
            <span className={f.accion}>{leyendo ? "Leyendo…" : leida ? "Elegir otro GPX" : "Elegir un GPX"}</span>
          </button>
          {leida && <FilaDelNombre valor={nombre} alCambiar={setNombre} invalido={sinNombre} />}
        </GrupoDeAjustes>

        <div className={pf.acciones}>
          <Button type="submit" variant="oro" size="lg" loading={guardando} disabled={!leida || sinNombre}>
            Guardar la ruta
          </Button>
          <Estado error={error ?? (leida && sinNombre ? "Ponle un nombre a la ruta." : null)} />
        </div>
      </form>
      <GuardarEnLaBarra form={FORMULARIO} guardando={guardando} desactivado={!leida || sinNombre} />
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
  const bastan = pueblos.length >= MIN_PUEBLOS;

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
      {/* FUERA del `<form>`: el buscador es su propio formulario de búsqueda. */}
      <GrupoDeAjustes
        id="nueva-ruta-pueblos"
        titulo="Pueblos de paso"
        pie={
          lleno
            ? `Has puesto ${MAX_PUEBLOS} pueblos, el máximo.`
            : `De ${MIN_PUEBLOS} a ${MAX_PUEBLOS} pueblos, en el orden en que pasas. La ruta se traza por carretera entre ellos.`
        }
      >
        {pueblos.map((p, i) => (
          <div key={`${i}-${p.nombre}`} className={cn(k.fila, r.filaDePueblo)}>
            <span className={r.orden} aria-hidden>
              {i + 1}
            </span>
            <span className={f.texto}>
              <span className={cn(f.titulo, r.nombre)}>
                <span className="sr-only">{i + 1}. </span>
                {p.nombre}
              </span>
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Quitar ${p.nombre}`}
              disabled={guardando}
              onClick={() => setPueblos((ps) => ps.filter((_, j) => j !== i))}
            >
              <X className="size-5" aria-hidden />
            </Button>
          </div>
        ))}

        {bastan && !cerrada && !lleno && (
          <button type="button" className={cn(CLASE_FILA, r.filaBoton)} data-color="laton" disabled={guardando} onClick={() => anadir(primero)}>
            <Repeat className={f.icono} aria-hidden />
            <span className={f.texto}>
              <span className={cn(f.titulo, r.acento, r.nombre)}>Volver a {primero.nombre}</span>
            </span>
          </button>
        )}

        {!lleno && (
          <BuscadorDeSitios
            variante="filas"
            placeholder={pueblos.length === 0 ? "Pueblo de salida" : "Siguiente pueblo"}
            ocupado={guardando}
            alEscribir={() => setError(null)}
            alElegir={anadir}
          />
        )}
      </GrupoDeAjustes>

      <form
        id={FORMULARIO}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (bastan && !guardando) guardar();
        }}
      >
        {bastan && (
          <GrupoDeAjustes id="nueva-ruta-nombre" pie="Si lo dejas vacío, se llamará como sus pueblos.">
            <FilaDelNombre valor={nombre} alCambiar={setNombreEscrito} />
          </GrupoDeAjustes>
        )}
        <div className={pf.acciones}>
          <Button type="submit" variant="oro" size="lg" loading={guardando} disabled={!bastan}>
            {guardando ? "Trazando…" : "Trazar y guardar"}
          </Button>
          <Estado error={error} />
        </div>
      </form>
      <GuardarEnLaBarra form={FORMULARIO} guardando={guardando} desactivado={!bastan} />
    </>
  );
}
