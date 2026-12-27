"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bike, ChevronRight, Flag, Footprints, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { kmDe, NOMBRE_DEL_DEPORTE, NOMBRE_MAX, type RutaResumen } from "@/lib/rutas/mis-rutas";
import { borrarRuta, renombrarRuta } from "@/app/(app)/rutas/actions";
import { CLASE_FILA, GrupoDeAjustes, piezasDeFila as f } from "@/components/cuenta/lista-de-ajustes";
import { EnlaceQueViaja } from "@/components/layout/titulo-que-viaja";
import { Compartido, IR_AL_DETALLE, nombreCompartido } from "@/components/layout/transiciones";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Campo, Input } from "@/components/ui/input";
import { MenuDeAcciones } from "@/components/ui/menu-de-acciones";
import { Sheet, SheetAcciones, SheetTitulo } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

import r from "./rutas-ajustes.module.css";

/**
 * LA LISTA DE «MIS RUTAS» (`/rutas`): un grupo de Ajustes (base de iPhone,
 * 23-dic-2026) con una fila por ruta (el nombre y, debajo, km, desnivel y
 * deporte; «en línea recta» si BRouter no la pudo trazar) que abre su detalle
 * en el día `fecha` si llega (desde «Hoy»), y en su ⋯ cambiar el nombre,
 * crear un segmento de un trozo suyo (`/rutas/segmentos/nuevo?ruta=…`; no en
 * una ruta en línea recta, que no es un camino) y borrar (con confirmación).
 * Las escrituras son las actions de
 * `app/(app)/rutas/actions.ts`; al volver, la página se repinta sola
 * (`revalidatePath`).
 */
export function ListaDeRutas({
  rutas,
  fecha,
  pie,
}: {
  rutas: readonly RutaResumen[];
  fecha: string | null;
  /** La frase gris de debajo de la tarjeta. */
  pie?: string;
}) {
  return (
    <GrupoDeAjustes id="rutas-guardadas" titulo="Guardadas" pie={pie} className={r.grupoConMenu}>
      {rutas.map((ruta) => (
        <FilaDeRuta key={ruta.id} ruta={ruta} fecha={fecha} />
      ))}
    </GrupoDeAjustes>
  );
}

function FilaDeRuta({ ruta, fecha }: { ruta: RutaResumen; fecha: string | null }) {
  const [renombrando, setRenombrando] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [nombre, setNombre] = useState(ruta.nombre);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, empezar] = useTransition();
  const router = useRouter();
  const Icono = ruta.deporte === "bici" ? Bike : Footprints;

  const guardarNombre = () =>
    empezar(async () => {
      setError(null);
      const res = await renombrarRuta({ id: ruta.id, nombre });
      if (res.ok) setRenombrando(false);
      else setError(res.motivo);
    });

  const borrar = () =>
    empezar(async () => {
      const res = await borrarRuta({ id: ruta.id });
      setBorrando(false);
      if (res.ok) toast.success(`Borrada: ${ruta.nombre}`);
      else toast.error(res.motivo);
    });

  return (
    <div className={r.filaConMenu}>
      <EnlaceQueViaja
        viaja={{ nombre: nombreCompartido.ruta(ruta.id), texto: ruta.nombre }}
        href={`/rutas/${ruta.id}${fecha ? `?dia=${fecha}` : ""}`}
        transitionTypes={IR_AL_DETALLE}
        className={cn(CLASE_FILA, r.filaEnlace)}
      >
        <Icono className={f.icono} aria-hidden />
        <span className={f.texto}>
          <Compartido nombre={nombreCompartido.ruta(ruta.id)}>
            <span className={cn(f.titulo, r.nombre)}>{ruta.nombre}</span>
          </Compartido>
          <span className={f.detalle}>
            {kmDe(ruta.largoM)}
            {ruta.subidaM > 0 ? ` · ${ruta.subidaM} m+` : ""} · {NOMBRE_DEL_DEPORTE[ruta.deporte]}
            {ruta.enLineaRecta && <span className={r.etiqueta}>En línea recta</span>}
          </span>
        </span>
        <ChevronRight className={f.chevron} strokeWidth={2.5} aria-hidden />
      </EnlaceQueViaja>
      <MenuDeAcciones
        etiqueta={`Acciones de ${ruta.nombre}`}
        disabled={ocupado}
        acciones={[
          {
            etiqueta: "Cambiar el nombre",
            icono: <Pencil className="size-4" aria-hidden />,
            alElegir: () => {
              setNombre(ruta.nombre);
              setError(null);
              setRenombrando(true);
            },
          },
          ...(ruta.enLineaRecta
            ? []
            : [
                {
                  etiqueta: "Crear segmento",
                  icono: <Flag className="size-4" aria-hidden />,
                  alElegir: () => router.push(`/rutas/segmentos/nuevo?ruta=${ruta.id}`),
                },
              ]),
          {
            etiqueta: "Borrar",
            icono: <Trash2 className="size-4" aria-hidden />,
            peligro: true,
            alElegir: () => setBorrando(true),
          },
        ]}
      />

      {/* Sin `autoFocus` en el campo: se adelantaba a la hoja, que lo apuntaba como quien la
          abrió, y al cerrar el foco no volvía al ⋯. La hoja ya se lleva el foco al abrirse. */}
      <Sheet open={renombrando} onClose={() => setRenombrando(false)} label={`Cambiar el nombre de ${ruta.nombre}`}>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            guardarNombre();
          }}
        >
          <SheetTitulo>Cambiar el nombre</SheetTitulo>
          <Campo etiqueta="Nombre" error={error ?? undefined}>
            <Input
              value={nombre}
              maxLength={NOMBRE_MAX}
              onChange={(e) => setNombre(e.target.value)}
              autoComplete="off"
              enterKeyHint="done"
            />
          </Campo>
          <SheetAcciones>
            <Button type="submit" variant="oro" size="lg" loading={ocupado} disabled={nombre.trim().length === 0}>
              Guardar
            </Button>
          </SheetAcciones>
        </form>
      </Sheet>

      <AlertDialog
        open={borrando}
        onOpenChange={setBorrando}
        title={`¿Borrar «${ruta.nombre}»?`}
        confirmLabel="Borrar"
        confirmTone="danger"
        confirmLoading={ocupado}
        onConfirm={borrar}
      />
    </div>
  );
}
