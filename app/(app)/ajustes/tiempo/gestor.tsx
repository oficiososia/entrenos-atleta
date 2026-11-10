"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp, LocateFixed, Star, X } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BuscadorDeSitios } from "@/components/meteo/buscador-de-sitios";
import { CLASE_FILA, CLASE_LISTA, piezasDeFila as f } from "@/components/cuenta/lista-de-ajustes";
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

/**
 * «Tus sitios para el tiempo» (Ajustes): la lista de los sitios guardados (el
 * principal primero, con su estrella), hacer principal, subir y bajar, y
 * quitar; el interruptor «Usar mi ubicación en este dispositivo» (encargo 4);
 * y, si hay hueco (`MAX_SITIOS`), añadir uno buscándolo o con el GPS. Todo pasa
 * por las actions de `components/meteo/sitios-actions.ts`, las mismas de la
 * vista «El tiempo». Las listas, en la tarjeta de vidrio de Ajustes
 * (`components/cuenta/lista-de-ajustes.tsx`).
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

const ICONO_BOTON =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-[var(--radio-pildora)] text-[color:var(--color-fg-subtle)] pulsable hover:bg-[color:var(--color-surface-2)] hover:text-[color:var(--color-fg)] disabled:opacity-40 lg:size-9";

export function GestorDeSitios({ sitios, fallo }: { sitios: readonly SitioGuardado[]; fallo: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [ocupado, empezar] = useTransition();
  const [gps, setGps] = useState(false);
  // La preferencia de ESTE dispositivo; en el servidor (sin `localStorage`), desactivada.
  const usarUbicacion = useSyncExternalStore(suscribir, leerPreferencia, () => false);
  const cabe = hayHueco(sitios);

  const hecho = (r: ResultadoGuardar | ResultadoCambio, aviso?: string) => {
    if (r.ok) {
      if (aviso) toast.success(aviso);
      router.refresh();
    } else setError(r.motivo);
  };

  const accion = (fn: () => Promise<ResultadoCambio>, aviso?: string) => {
    setError(null);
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
    setError(null);
    setGps(true);
    const posicion = await pedirPosicion();
    if (!posicion) {
      setGps(false);
      setError("No se ha podido usar tu ubicación. Busca el sitio.");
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
    setError(null);
    if (usarUbicacion) {
      guardarPreferencia(false);
      return;
    }
    setGps(true);
    const posicion = await pedirPosicion();
    setGps(false);
    if (!posicion) {
      setError("No se ha podido usar tu ubicación.");
      return;
    }
    guardarPreferencia(true);
  };

  return (
    <div className="flex flex-col gap-6">
      {fallo && (
        <p role="alert" className="text-[length:var(--fs-4)] text-[color:var(--color-danger-text)]">
          No se han podido leer tus sitios. Recarga la página.
        </p>
      )}

      {sitios.length > 0 && (
        <section aria-label="Tus sitios" className="flex flex-col gap-2">
          {/* El contador como insignia (pulido 9-nov, C-25), no un gris suelto. */}
          <Badge tone="neutral" className="self-start">
            {sitios.length} de {MAX_SITIOS}
          </Badge>
          <ol className={CLASE_LISTA}>
            {sitios.map((s, i) => (
              <li key={s.id} className="flex min-h-[52px] items-center gap-1 py-1 pr-1 pl-2">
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
                  <Star
                    className={`size-5 ${s.principal ? "fill-[color:var(--color-laton)] text-[color:var(--color-laton)]" : ""}`}
                    aria-hidden
                  />
                </button>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className={`truncate ${f.titulo}`}>{s.nombre}</span>
                  {s.principal && <span className="text-[length:var(--fs-2)] text-[color:var(--color-fg-muted)]">Principal</span>}
                </span>
                {sitios.length > 1 && (
                  <>
                    <button type="button" className={ICONO_BOTON} aria-label={`Subir ${s.nombre}`} disabled={ocupado || i === 0} onClick={() => mover(i, -1)}>
                      <ChevronUp className="size-5" aria-hidden />
                    </button>
                    <button
                      type="button"
                      className={ICONO_BOTON}
                      aria-label={`Bajar ${s.nombre}`}
                      disabled={ocupado || i === sitios.length - 1}
                      onClick={() => mover(i, 1)}
                    >
                      <ChevronDown className="size-5" aria-hidden />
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
                  <X className="size-5" aria-hidden />
                </button>
              </li>
            ))}
          </ol>

          <div className={CLASE_LISTA}>
            <button
              type="button"
              role="switch"
              aria-checked={usarUbicacion}
              onClick={cambiarUsarUbicacion}
              disabled={gps}
              className={`${CLASE_FILA} disabled:cursor-progress`}
            >
              <LocateFixed className={`${f.icono} size-5`} aria-hidden />
              <span className={`${f.texto} ${f.titulo}`}>Usar mi ubicación en este dispositivo</span>
              {/* El interruptor: carril y botón, con los tokens de la app. */}
              <span
                aria-hidden
                className={`relative inline-flex h-6 w-10 shrink-0 rounded-full transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] ${
                  usarUbicacion ? "bg-[color:var(--color-brand-solid)]" : "bg-[color:var(--color-border)]"
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-[color:var(--color-surface)] shadow-sm transition-transform duration-[var(--dur-fast)] ease-[var(--ease-out)] ${
                    usarUbicacion ? "translate-x-4" : ""
                  }`}
                />
              </span>
            </button>
          </div>
        </section>
      )}

      {cabe ? (
        <section aria-label="Añadir un sitio" className="flex flex-col gap-3">
          <BuscadorDeSitios
            ocupado={ocupado}
            alEscribir={() => setError(null)}
            placeholder={sitios.length > 0 ? "Añadir un sitio" : "Tu pueblo o ciudad"}
            alElegir={(l) => {
              setError(null);
              empezar(async () => {
                const r = await guardarSitio({ nombre: l.nombre, lat: l.lat, lon: l.lon });
                hecho(r, r.ok ? `Guardado: ${r.nombre}` : undefined);
              });
            }}
          />
          <Button variant="outline" onClick={usarMiUbicacion} loading={gps} disabled={ocupado} className="self-start">
            {!gps && <LocateFixed className="size-5" aria-hidden />}
            Añadir mi ubicación
          </Button>
        </section>
      ) : (
        <p className="px-1 text-[length:var(--fs-3)] text-[color:var(--color-fg-muted)]">
          Tienes {MAX_SITIOS} sitios. Quita uno para añadir otro.
        </p>
      )}

      {error && (
        <p role="alert" className="text-[length:var(--fs-4)] text-[color:var(--color-danger-text)]">
          {error}
        </p>
      )}
    </div>
  );
}
