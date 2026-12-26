"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp, Loader2, LocateFixed, Star, X } from "lucide-react";
import { toast } from "sonner";

import { BuscadorDeSitios } from "@/components/meteo/buscador-de-sitios";
import k from "@/components/cuenta/ajustes.module.css";
import v from "@/components/cuenta/subpantallas.module.css";
import {
  CLASE_FILA,
  CLASE_LISTA,
  CLASE_PIE,
  CLASE_ROTULO,
  ContenidoDeFila,
  GrupoDeAjustes,
  GruposDeAjustes,
  piezasDeFila as f,
  piezasDeFormulario as pf,
} from "@/components/cuenta/lista-de-ajustes";
import {
  guardarDesdeMiUbicacion,
  guardarSitio,
  hacerPrincipal,
  quitarSitio,
  reordenarSitios,
  type ResultadoCambio,
  type ResultadoGuardar,
} from "@/components/meteo/sitios-actions";
import {
  EVENTO_UBICACION,
  guardarPreferencia,
  leerPreferencia,
  pedirPosicion,
} from "@/components/meteo/ubicacion-del-dispositivo";
import { hayHueco, MAX_SITIOS, type SitioGuardado } from "@/lib/meteo/sitios";
import { cn } from "@/lib/utils";

/**
 * «Tus sitios para el tiempo» (Ajustes): la lista de los sitios guardados (el
 * principal primero, con su estrella), hacer principal, subir y bajar, y
 * quitar; el interruptor «Usar mi ubicación en este dispositivo» (encargo 4);
 * y, si hay hueco (`MAX_SITIOS`), añadir uno buscándolo o con el GPS. Todo pasa
 * por las actions de `components/meteo/sitios-actions.ts`, las mismas de la
 * vista «El tiempo».
 *
 * Con la base de iPhone (23-dic-2026) son tres grupos de filas
 * (`components/cuenta/lista-de-ajustes.tsx`):
 *  · «Tus sitios»: una fila por sitio (estrella, nombre y, si lo es,
 *    «Principal» debajo; subir, bajar y quitar con dianas de 44) y el pie que
 *    cuenta cuántos lleva. Sin ninguno, una tarjeta que dice qué es y lleva al
 *    campo de buscar.
 *  · la fila del interruptor de la ubicación, con su pie.
 *  · «Añadir»: el campo de buscar como fila, sus resultados como filas
 *    (`<BuscadorDeSitios variante="filas">`) y «Añadir mi ubicación» como fila
 *    de acción. Con los cinco puestos, este grupo no sale y lo dice el pie.
 * Lo que pasa al tocar algo (guardado, o el error y qué hacer) va en una línea
 * bajo los grupos, además del aviso flotante de siempre.
 *
 * El interruptor es por DISPOSITIVO (`localStorage`, como el permiso del
 * navegador; `components/meteo/ubicacion-del-dispositivo.ts`). Activado, el
 * vigía de la app usa la posición actual si está lejos del principal, sin
 * volver a preguntar; desactivado, siempre el principal. Activarlo pide el GPS
 * (aquí sí: lo ha tocado el atleta) para que el navegador conceda el permiso.
 */

function suscribir(avisar: () => void) {
  window.addEventListener(EVENTO_UBICACION, avisar);
  window.addEventListener("storage", avisar);
  return () => {
    window.removeEventListener(EVENTO_UBICACION, avisar);
    window.removeEventListener("storage", avisar);
  };
}

const ICONO_BOTON = cn(v.botonDeFila, "pulsable");

/** El campo de buscar, para llevarle el foco desde la tarjeta vacía. */
const ID_DEL_CAMPO = "tiempo-buscar";

export function GestorDeSitios({ sitios, fallo }: { sitios: readonly SitioGuardado[]; fallo: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [hechoAhora, setHechoAhora] = useState<string | null>(null);
  const [ocupado, empezar] = useTransition();
  const [gps, setGps] = useState(false);
  // La preferencia de ESTE dispositivo; en el servidor (sin `localStorage`), desactivada.
  const usarUbicacion = useSyncExternalStore(suscribir, leerPreferencia, () => false);
  const cabe = hayHueco(sitios);

  const limpiar = () => {
    setError(null);
    setHechoAhora(null);
  };

  const hecho = (r: ResultadoGuardar | ResultadoCambio, aviso?: string) => {
    if (r.ok) {
      if (aviso) {
        toast.success(aviso);
        setHechoAhora(aviso);
      }
      router.refresh();
    } else setError(r.motivo);
  };

  const accion = (fn: () => Promise<ResultadoCambio>, aviso?: string) => {
    limpiar();
    empezar(async () => hecho(await fn(), aviso));
  };

  const mover = (i: number, paso: -1 | 1) => {
    const ids = sitios.map((s) => s.id);
    const j = i + paso;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    accion(() => reordenarSitios({ ids }));
  };

  const usarMiUbicacion = async () => {
    limpiar();
    setGps(true);
    const posicion = await pedirPosicion();
    if (!posicion) {
      setGps(false);
      setError("No se ha podido usar tu ubicación. Revisa el permiso de ubicación del navegador o busca el sitio.");
      return;
    }
    empezar(async () => {
      const r = await guardarDesdeMiUbicacion(posicion);
      setGps(false);
      if (r.ok) guardarPreferencia(true);
      hecho(r, r.ok ? `Guardado: ${r.nombre}` : undefined);
    });
  };

  const cambiarUsarUbicacion = async () => {
    limpiar();
    if (usarUbicacion) {
      guardarPreferencia(false);
      return;
    }
    setGps(true);
    const posicion = await pedirPosicion();
    setGps(false);
    if (!posicion) {
      setError("No se ha podido usar tu ubicación. Revisa el permiso de ubicación del navegador y vuelve a activarlo.");
      return;
    }
    guardarPreferencia(true);
  };

  const cuantos = `${sitios.length} de ${MAX_SITIOS}`;

  return (
    <GruposDeAjustes>
      {fallo && (
        <GrupoDeAjustes id="tiempo-fallo">
          <p role="alert" className={v.nota} data-tono="error">
            No se han podido leer tus sitios. Recarga la página.
          </p>
        </GrupoDeAjustes>
      )}

      {sitios.length > 0 ? (
        <section aria-labelledby="tiempo-sitios" className="min-w-0">
          <h2 id="tiempo-sitios" className={CLASE_ROTULO}>
            Tus sitios
          </h2>
          <ol className={CLASE_LISTA} aria-busy={ocupado || undefined}>
            {sitios.map((s, i) => (
              <li key={s.id} className={v.filaDeSitio}>
                <button
                  type="button"
                  className={ICONO_BOTON}
                  aria-label={s.principal ? `${s.nombre}, tu sitio principal` : `Hacer principal ${s.nombre}`}
                  aria-pressed={s.principal}
                  disabled={ocupado}
                  onClick={() => {
                    if (!s.principal) accion(() => hacerPrincipal({ id: s.id }), `Principal: ${s.nombre}`);
                  }}
                >
                  <Star aria-hidden />
                </button>
                <span className={cn(f.texto, "pl-0.5")}>
                  <span className={cn(f.titulo, "max-w-full truncate")}>{s.nombre}</span>
                  {s.principal && <span className={f.detalle}>Principal</span>}
                </span>
                {sitios.length > 1 && (
                  <>
                    <button type="button" className={ICONO_BOTON} aria-label={`Subir ${s.nombre}`} disabled={ocupado || i === 0} onClick={() => mover(i, -1)}>
                      <ChevronUp aria-hidden />
                    </button>
                    <button
                      type="button"
                      className={ICONO_BOTON}
                      aria-label={`Bajar ${s.nombre}`}
                      disabled={ocupado || i === sitios.length - 1}
                      onClick={() => mover(i, 1)}
                    >
                      <ChevronDown aria-hidden />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className={ICONO_BOTON}
                  aria-label={`Quitar ${s.nombre}`}
                  disabled={ocupado}
                  onClick={() => accion(() => quitarSitio({ id: s.id }), `Quitado: ${s.nombre}`)}
                >
                  <X aria-hidden />
                </button>
              </li>
            ))}
          </ol>
          <p className={cn(CLASE_PIE, "tabular-nums")}>
            {cabe
              ? sitios.length > 1
                ? `${cuantos}. La estrella marca el principal.`
                : `${cuantos}. Puedes guardar hasta ${MAX_SITIOS}.`
              : `${cuantos}. Quita uno para añadir otro.`}
          </p>
        </section>
      ) : fallo ? null : (
        // Vacía: qué es, por qué no hay nada y por dónde se empieza.
        <GrupoDeAjustes id="tiempo-sitios" titulo="Tus sitios">
          <div className={v.vacio}>
            <p className={v.vacioTitulo}>Aún no tienes ningún sitio</p>
            <p className={v.vacioTexto}>Guarda el pueblo o la ciudad donde entrenas y Hoy te dirá el tiempo de cada sesión.</p>
          </div>
          <button
            type="button"
            className={cn(CLASE_FILA, v.accion, "cursor-pointer")}
            onClick={() => document.getElementById(ID_DEL_CAMPO)?.focus()}
          >
            <ContenidoDeFila titulo="Buscar mi municipio" chevron={false} />
          </button>
        </GrupoDeAjustes>
      )}

      {sitios.length > 0 && (
        <GrupoDeAjustes
          id="tiempo-ubicacion"
          pie="Solo en este dispositivo. Activado, si estás lejos de tu sitio principal ves el tiempo de donde estés."
        >
          <button
            type="button"
            role="switch"
            aria-checked={usarUbicacion}
            aria-busy={gps || undefined}
            onClick={cambiarUsarUbicacion}
            disabled={gps}
            className={cn(k.fila, v.conInterruptor)}
          >
            <span className={f.texto}>
              <span className={f.titulo}>Usar mi ubicación en este dispositivo</span>
            </span>
            <span className={v.carril} data-on={usarUbicacion} aria-hidden>
              <span className={v.pomo} />
            </span>
          </button>
        </GrupoDeAjustes>
      )}

      {cabe ? (
        <GrupoDeAjustes id="tiempo-anadir" titulo="Añadir" pie="Solo municipios de España.">
          <BuscadorDeSitios
            variante="filas"
            idDelCampo={ID_DEL_CAMPO}
            ocupado={ocupado}
            alEscribir={limpiar}
            placeholder={sitios.length > 0 ? "Añadir un sitio" : "Tu pueblo o ciudad"}
            alElegir={(l) => {
              limpiar();
              empezar(async () => {
                const r = await guardarSitio({ nombre: l.nombre, lat: l.lat, lon: l.lon });
                hecho(r, r.ok ? `Guardado: ${r.nombre}` : undefined);
              });
            }}
          />
          <button
            type="button"
            onClick={usarMiUbicacion}
            disabled={ocupado || gps}
            aria-busy={gps || undefined}
            className={cn(CLASE_FILA, v.accion, "cursor-pointer")}
          >
            <ContenidoDeFila
              titulo="Añadir mi ubicación"
              chevron={false}
              derecha={
                gps ? (
                  <Loader2 className={cn(v.giro, "animate-spin")} aria-hidden />
                ) : (
                  <LocateFixed className={cn(f.accion, "size-5")} aria-hidden />
                )
              }
            />
          </button>
        </GrupoDeAjustes>
      ) : null}

      {/* Lo que ha pasado: el error (y qué hacer) o lo que se acaba de guardar. */}
      <div className={v.zonaDeEstado}>
        {error && (
          <p role="alert" className={pf.estado} data-tono="error">
            {error}
          </p>
        )}
        <p role="status" className={pf.estado} data-tono={!error && !ocupado && hechoAhora ? "hecho" : undefined}>
          {error ? "" : ocupado ? "Guardando…" : (hechoAhora ?? "")}
        </p>
      </div>
    </GruposDeAjustes>
  );
}
