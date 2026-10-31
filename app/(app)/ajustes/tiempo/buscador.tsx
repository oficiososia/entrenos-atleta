"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LocateFixed, MapPin, Search } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Localidad } from "@/lib/meteo/localidad";

import { buscarLocalidad, guardarDesdeMiUbicacion, guardarLocalidad, quitarLocalidad } from "./actions";

/** La lista agrupada de Ajustes: radio 10, borde, filas separadas por un filete. */
const LISTA =
  "overflow-hidden rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] [&>*+*]:border-t [&>*+*]:border-[color:var(--color-border-subtle)]";
const FILA =
  "flex min-h-12 w-full items-center gap-3 px-4 py-3 text-left pulsable pulsable-fila hover:bg-[color:var(--color-surface-2)]";

/**
 * El buscador de «Tu localidad para el tiempo»: la guardada arriba (con
 * «Quitar»), el campo de búsqueda con sus resultados, y «Usar mi ubicación»,
 * que la rellena desde el GPS. Todo pasa por las actions de `./actions.ts`:
 * aquí no se llama a ningún servicio.
 */
export function BuscadorDeLocalidad({ actual }: { actual: string | null }) {
  const router = useRouter();
  const [texto, setTexto] = useState("");
  const [resultados, setResultados] = useState<Localidad[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, empezar] = useTransition();
  const [gps, setGps] = useState(false);

  const alGuardar = (r: { ok: true; nombre: string } | { ok: false; motivo: string }) => {
    if (r.ok) {
      toast.success(`Guardada: ${r.nombre}`);
      setResultados(null);
      setTexto("");
      router.refresh();
    } else {
      setError(r.motivo);
    }
  };

  const buscar = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    empezar(async () => {
      const r = await buscarLocalidad({ texto });
      if (r.estado === "ok") setResultados(r.localidades);
      else setError(r.motivo);
    });
  };

  const usarMiUbicacion = () => {
    setError(null);
    if (!("geolocation" in navigator)) {
      setError("Este navegador no da tu ubicación.");
      return;
    }
    setGps(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const lat = Math.round(p.coords.latitude * 100) / 100;
        const lon = Math.round(p.coords.longitude * 100) / 100;
        empezar(async () => {
          alGuardar(await guardarDesdeMiUbicacion({ lat, lon }));
          setGps(false);
        });
      },
      () => {
        setGps(false);
        setError("No se ha podido leer tu ubicación.");
      },
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 300_000 },
    );
  };

  const quitar = () => {
    setError(null);
    empezar(async () => {
      const r = await quitarLocalidad();
      if (r.ok) {
        toast.success("Localidad quitada");
        router.refresh();
      } else setError(r.motivo);
    });
  };

  return (
    <div className="flex flex-col gap-6">
      {actual && (
        <div className={LISTA}>
          <div className="flex min-h-12 items-center gap-3 px-4 py-3">
            <MapPin className="size-[18px] shrink-0 text-[color:var(--color-fg-subtle)]" aria-hidden />
            <span className="min-w-0 flex-1 text-[length:var(--fs-4)] font-medium text-[color:var(--color-fg)]">
              {actual}
            </span>
            <Button variant="ghost" size="sm" onClick={quitar} disabled={ocupado}>
              Quitar
            </Button>
          </div>
        </div>
      )}

      <form onSubmit={buscar} className="flex gap-2" role="search">
        <Input
          type="search"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder={actual ? "Cambiar de localidad" : "Tu localidad"}
          aria-label="Buscar localidad"
          autoComplete="address-level2"
          enterKeyHint="search"
        />
        <Button type="submit" variant="outline" size="icon" aria-label="Buscar" disabled={ocupado || texto.trim().length < 2}>
          <Search className="size-4" aria-hidden />
        </Button>
      </form>

      {resultados && (
        <div className={LISTA} aria-live="polite">
          {resultados.length === 0 ? (
            <p className="px-4 py-3 text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]">
              Ninguna localidad con ese nombre
            </p>
          ) : (
            resultados.map((l) => (
              <button
                key={`${l.nombre}|${l.lat}|${l.lon}`}
                type="button"
                className={FILA}
                disabled={ocupado}
                onClick={() => {
                  setError(null);
                  empezar(async () => alGuardar(await guardarLocalidad({ nombre: l.nombre, lat: l.lat, lon: l.lon })));
                }}
              >
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-[length:var(--fs-4)] font-medium text-[color:var(--color-fg)]">{l.nombre}</span>
                  {l.zona && (
                    <span className="text-[length:var(--fs-2)] text-[color:var(--color-fg-muted)]">{l.zona}</span>
                  )}
                </span>
              </button>
            ))
          )}
        </div>
      )}

      <Button variant="outline" onClick={usarMiUbicacion} loading={gps} disabled={ocupado} className="self-start">
        {!gps && <LocateFixed className="size-4" aria-hidden />}
        Usar mi ubicación
      </Button>

      {error && (
        <p role="alert" className="text-[length:var(--fs-4)] text-[color:var(--color-danger-text)]">
          {error}
        </p>
      )}
    </div>
  );
}
