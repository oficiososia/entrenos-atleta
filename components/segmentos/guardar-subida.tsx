"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { LIMITES_DE_SEGMENTO } from "@/lib/segmentos/segmento";
import { buscarEnMisSalidas, crearSegmento, renombrarSegmento } from "@/app/(app)/rutas/segmentos/actions";
import { Button } from "@/components/ui/button";
import { Campo, Input } from "@/components/ui/input";
import { Sheet, SheetAcciones, SheetTitulo } from "@/components/ui/sheet";

/**
 * «GUARDAR» DE UNA SUBIDA PROPUESTA en el detalle de una actividad
 * (`segmentos-de-la-actividad.tsx`). Decisión D3 del dueño: las subidas se
 * proponen y el atleta guarda la que quiera CON UN TOQUE.
 *
 * El toque la guarda ya, como segmento, con un nombre de partida (el que
 * llega: «Subida de 1,8 km al 6,4 %»), y la busca en sus demás salidas. Luego
 * pide el nombre en una hoja: si la cierra sin tocar nada, se queda con el de
 * partida (se cambia cuando quiera en la ficha del segmento).
 *
 * LO QUE VIAJA: la actividad y las DOS DISTANCIAS de la subida; la forma la
 * corta el servidor (`crearSegmento`, la misma action que la pantalla de crear).
 */

/** Tandas seguidas de la búsqueda como mucho. */
const TANDAS_MAXIMAS = 100;

export function GuardarSubida({
  actividadId,
  desdeM,
  hastaM,
  nombreDePartida,
  etiqueta,
}: {
  actividadId: string;
  desdeM: number;
  hastaM: number;
  nombreDePartida: string;
  /** Nombre accesible del botón: cuál de las subidas es. */
  etiqueta: string;
}) {
  const router = useRouter();
  const [guardando, setGuardando] = useState(false);
  /** El segmento recién creado, mientras se le pone nombre. */
  const [creado, setCreado] = useState<string | null>(null);
  const [nombre, setNombre] = useState(nombreDePartida);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, empezar] = useTransition();

  async function guardar() {
    if (guardando || creado) return;
    setGuardando(true);
    const r = await crearSegmento({ actividadId, desdeM, hastaM, nombre: nombreDePartida, subidaDetectada: true });
    if (!r.ok) {
      toast.error(r.motivo);
      setGuardando(false);
      return;
    }
    // Lo que quede por mirar de sus salidas; si algo falla, la ficha del segmento deja seguir.
    let cursor = r.datos.busqueda?.siguiente ?? null;
    for (let tanda = 0; cursor !== null && tanda < TANDAS_MAXIMAS; tanda++) {
      const b = await buscarEnMisSalidas({ id: r.datos.id, cursor });
      cursor = b.ok ? b.datos.siguiente : null;
    }
    setNombre(nombreDePartida);
    setError(null);
    setCreado(r.datos.id);
    setGuardando(false);
  }

  /** La hoja se cierra: la subida ya es un segmento y la página se repinta (sale de «Subidas», entra en «Segmentos»). */
  function cerrar() {
    setCreado(null);
    router.refresh();
  }

  const ponerNombre = () =>
    empezar(async () => {
      if (!creado) return;
      setError(null);
      const limpio = nombre.trim();
      if (limpio !== nombreDePartida) {
        const r = await renombrarSegmento({ id: creado, nombre: limpio });
        if (!r.ok) {
          setError(r.motivo);
          return;
        }
      }
      toast.success(`Guardado: ${limpio}`);
      cerrar();
    });

  return (
    <>
      <Button type="button" variant="outline" size="sm" aria-label={etiqueta} loading={guardando} disabled={guardando || creado !== null} onClick={() => void guardar()}>
        Guardar
      </Button>
      <Sheet open={creado !== null} onClose={cerrar} label="Nombre del segmento">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            ponerNombre();
          }}
        >
          <SheetTitulo>Ponle nombre</SheetTitulo>
          <Campo etiqueta="Nombre" error={error ?? undefined}>
            <Input value={nombre} maxLength={LIMITES_DE_SEGMENTO.nombreMax} onChange={(e) => setNombre(e.target.value)} onFocus={(e) => e.currentTarget.select()} autoComplete="off" enterKeyHint="done" />
          </Campo>
          <SheetAcciones>
            <Button type="submit" variant="oro" size="lg" disabled={ocupado || nombre.trim().length === 0}>
              Guardar
            </Button>
          </SheetAcciones>
        </form>
      </Sheet>
    </>
  );
}
