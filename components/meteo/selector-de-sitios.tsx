"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Columns3, LocateFixed, Plus, Search, Star, X } from "lucide-react";
import { toast } from "sonner";

import { Button, buttonClassName } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { BuscadorDeSitios } from "./buscador-de-sitios";
import { guardarSitio, hacerPrincipal, quitarSitio, verSitioBuscado } from "./sitios-actions";
import styles from "./tiempo.module.css";

/**
 * EL SELECTOR DE SITIOS de la vista «El tiempo» (`/tiempo/[fecha]`): una fila
 * con los sitios guardados (el principal primero, con su estrella; delante,
 * «Donde estás» si el permiso de ubicación está activo) y el buscador de
 * cualquier municipio. Elegir un sitio cambia toda la vista a ese sitio: un
 * guardado va por su id (`?sitio=<id>`); uno buscado, por la action
 * `verSitioBuscado` (su nombre y coordenadas en una cookie; en la URL,
 * `?sitio=buscado`). Las coordenadas nunca van en la URL.
 *
 * Debajo, lo que se puede hacer con el sitio que se está viendo: «Guardar» (el
 * buscado, si hay hueco), «Principal» y «Quitar» (un guardado), y «Comparar»
 * (la tabla de una ruta). «Hoy» y el calendario siguen con el principal.
 */

export interface SitioDelSelector {
  id: string;
  nombre: string;
  principal: boolean;
}

export function SelectorDeSitios({
  fecha,
  sitios,
  viendo,
  dispositivo,
  hayHueco,
}: {
  fecha: string;
  sitios: readonly SitioDelSelector[];
  /** El sitio que se está viendo. */
  viendo: { origen: "principal" | "guardado" | "dispositivo" | "buscado"; id: string | null; nombre: string; lat: number; lon: number };
  /** El permiso de ubicación está activo y el tiempo de siempre es el de donde está. */
  dispositivo: boolean;
  hayHueco: boolean;
}) {
  const router = useRouter();
  const [buscar, setBuscar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, empezar] = useTransition();
  const ir = (sitio: string | null) =>
    router.push(sitio ? `/tiempo/${fecha}?sitio=${encodeURIComponent(sitio)}` : `/tiempo/${fecha}`, { scroll: false });

  const viendoGuardado = viendo.origen === "principal" || viendo.origen === "guardado";

  return (
    <section className="flex flex-col gap-3" aria-label="Sitio">
      <nav className={styles.chips} aria-label="Tus sitios">
        {dispositivo && (
          <Link href={`/tiempo/${fecha}`} scroll={false} className={cn("pulsable", styles.chip)} aria-current={viendo.origen === "dispositivo" ? "location" : undefined}>
            <LocateFixed className={styles.chipEstrella} aria-hidden />
            Donde estás
          </Link>
        )}
        {sitios.map((s) => (
          <Link
            key={s.id}
            href={`/tiempo/${fecha}?sitio=${s.id}`}
            scroll={false}
            className={cn("pulsable", styles.chip)}
            aria-current={viendo.id === s.id ? "location" : undefined}
            aria-label={s.principal ? `${s.nombre}, tu sitio principal` : s.nombre}
          >
            {s.principal && <Star className={cn(styles.chipEstrella, "fill-current")} aria-hidden />}
            {s.nombre}
          </Link>
        ))}
        {viendo.origen === "buscado" && (
          <span className={cn(styles.chip)} aria-current="location">
            {viendo.nombre}
          </span>
        )}
        <button
          type="button"
          className={cn("pulsable", styles.chip)}
          aria-expanded={buscar}
          aria-label="Buscar otro sitio"
          onClick={() => setBuscar((b) => !b)}
        >
          <Search className={styles.chipEstrella} aria-hidden />
          Buscar
        </button>
      </nav>

      {buscar && (
        <BuscadorDeSitios
          ocupado={ocupado}
          alElegir={(l) => {
            setError(null);
            setBuscar(false);
            empezar(async () => {
              if (await verSitioBuscado({ nombre: l.nombre, lat: l.lat, lon: l.lon })) {
                router.push(`/tiempo/${fecha}?sitio=buscado`, { scroll: false });
                router.refresh();
              } else setError("No se ha podido abrir ese sitio.");
            });
          }}
        />
      )}

      <div className={styles.accionesDelSitio}>
        {viendo.origen === "buscado" && hayHueco && (
          <Button
            variant="outline"
            size="sm"
            loading={ocupado}
            onClick={() =>
              empezar(async () => {
                const r = await guardarSitio({ nombre: viendo.nombre, lat: viendo.lat, lon: viendo.lon });
                if (r.ok) {
                  toast.success(`Guardado: ${r.nombre}`);
                  ir(r.id);
                } else setError(r.motivo);
              })
            }
          >
            <Plus className="size-4" aria-hidden />
            Guardar
          </Button>
        )}
        {viendoGuardado && viendo.origen !== "principal" && viendo.id && (
          <Button
            variant="outline"
            size="sm"
            disabled={ocupado}
            onClick={() =>
              empezar(async () => {
                const r = await hacerPrincipal({ id: viendo.id });
                if (r.ok) {
                  toast.success(`Principal: ${viendo.nombre}`);
                  router.refresh();
                } else setError(r.motivo);
              })
            }
          >
            <Star className="size-4" aria-hidden />
            Principal
          </Button>
        )}
        {viendoGuardado && viendo.id && (
          <Button
            variant="outline"
            size="sm"
            disabled={ocupado}
            onClick={() =>
              empezar(async () => {
                const r = await quitarSitio({ id: viendo.id });
                if (r.ok) {
                  toast.success(`Quitado: ${viendo.nombre}`);
                  ir(null);
                } else setError(r.motivo);
              })
            }
          >
            <X className="size-4" aria-hidden />
            Quitar
          </Button>
        )}
        <Link href={`/tiempo/comparar/${fecha}`} className={buttonClassName({ variant: "outline", size: "sm" })}>
          <Columns3 className="size-4" aria-hidden />
          Comparar
        </Link>
      </div>

      {error && (
        <p role="alert" className="text-[length:var(--fs-3)] text-[color:var(--color-danger-text)]">
          {error}
        </p>
      )}
    </section>
  );
}
