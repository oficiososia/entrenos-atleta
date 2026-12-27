"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { LIMITES_DE_SEGMENTO } from "@/lib/segmentos/segmento";
import { archivarSegmento, borrarSegmento, buscarEnMisSalidas, renombrarSegmento } from "@/app/(app)/rutas/segmentos/actions";
import { AccionDeBarra } from "@/components/cuenta/accion-de-barra";
import k from "@/components/cuenta/ajustes.module.css";
import { CLASE_FILA, GrupoDeAjustes, GruposDeAjustes, piezasDeFila as f } from "@/components/cuenta/lista-de-ajustes";
import { nombreCompartido } from "@/components/layout/transiciones";
import r from "@/components/rutas/rutas-ajustes.module.css";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Campo, Input } from "@/components/ui/input";
import { MenuDeAcciones } from "@/components/ui/menu-de-acciones";
import { Sheet, SheetAcciones, SheetTitulo } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

import { CabeceraDeSegmentos } from "./marco";
import z from "./segmentos-ajustes.module.css";

/**
 * LA CABECERA DE LA FICHA DE UN SEGMENTO (`/rutas/segmentos/[id]`): su nombre,
 * sus medidas y su ⋯ (cambiar el nombre · buscar otra vez · archivar · borrar),
 * y debajo el estado de la búsqueda en sus salidas.
 *
 * Con la base de iPhone de Ajustes (23-dic-2026): la cabecera de las
 * subpantallas con «‹ Segmentos» (`CabeceraDeSegmentos`). El ⋯ va a la derecha
 * de la barra de arriba (`AccionDeBarra`), como en iOS; en ordenador esa barra
 * no existe y va a la derecha del título. La búsqueda, en una fila de un grupo.
 *
 * ARCHIVAR: el segmento deja de medirse en las salidas nuevas y baja al final
 * de la lista; sus tiempos se quedan. «Recuperar» lo devuelve y busca en sus
 * salidas lo que pasó por él mientras tanto.
 *
 * LA BÚSQUEDA SOLO LA LANZA UN TOQUE («Buscar otra vez», o «Seguir buscando»
 * si se quedó a medias al crearlo): abrir la ficha no mide nada. Va por tandas
 * (`buscarEnMisSalidas`); mientras dura, una barra fina; al acabar, la página
 * se repinta con los tiempos.
 *
 * UNO DE SU ENTRENADOR (`delEntrenador`) es de solo lectura: sin ⋯ y sin
 * búsqueda (lo mide la traída de cada salida y lo busca su entrenador al
 * crearlo); en su sitio, «De tu entrenador».
 *
 * Las escrituras son las actions de `app/(app)/rutas/segmentos/actions.ts`.
 */

/** Tandas seguidas como mucho: 100 × 50 salidas, de sobra; evita un bucle sin fin si algo va mal. */
const TANDAS_MAXIMAS = 100;

export function CabeceraDelSegmento({
  id,
  nombre,
  medidas,
  buscado,
  archivado,
  delEntrenador = false,
}: {
  id: string;
  nombre: string;
  medidas: string;
  buscado: boolean;
  archivado: boolean;
  /** Es de su entrenador: se ve, no se cambia. */
  delEntrenador?: boolean;
}) {
  const router = useRouter();
  const [renombrando, setRenombrando] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [nuevo, setNuevo] = useState(nombre);
  const [error, setError] = useState<string | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [ocupado, empezar] = useTransition();

  const guardarNombre = () =>
    empezar(async () => {
      setError(null);
      const res = await renombrarSegmento({ id, nombre: nuevo });
      if (res.ok) setRenombrando(false);
      else setError(res.motivo);
    });

  const borrar = () =>
    empezar(async () => {
      const res = await borrarSegmento({ id });
      setBorrando(false);
      if (res.ok) {
        toast.success(`Borrado: ${nombre}`);
        router.replace("/rutas/segmentos");
      } else toast.error(res.motivo);
    });

  const archivar = () =>
    empezar(async () => {
      const res = await archivarSegmento({ id, archivar: !archivado });
      if (!res.ok) {
        toast.error(res.motivo);
        return;
      }
      if (archivado) void buscar();
      else toast.success(`Archivado: ${nombre}`);
    });

  async function buscar() {
    if (buscando) return;
    setBuscando(true);
    let cursor: string | null = null;
    let encontrados = 0;
    try {
      for (let tanda = 0; tanda < TANDAS_MAXIMAS; tanda++) {
        const res = await buscarEnMisSalidas({ id, cursor });
        if (!res.ok) {
          toast.error(res.motivo);
          return;
        }
        encontrados += res.datos.encontrados;
        if (res.datos.siguiente === null) {
          toast.success(encontrados === 1 ? "Encontrado 1 vez" : `Encontrado ${encontrados} veces`, { description: "En tus salidas guardadas." });
          return;
        }
        cursor = res.datos.siguiente;
      }
    } finally {
      setBuscando(false);
      router.refresh();
    }
  }

  // El mismo ⋯ en sus dos sitios: la barra de arriba (móvil) y junto al título (ordenador).
  const menu = delEntrenador ? null : (
    <MenuDeAcciones
      etiqueta={`Acciones de ${nombre}`}
      disabled={ocupado || buscando}
      abre="abajo"
      acciones={[
        {
          etiqueta: "Cambiar el nombre",
          icono: <Pencil className="size-4" aria-hidden />,
          alElegir: () => {
            setNuevo(nombre);
            setError(null);
            setRenombrando(true);
          },
        },
        { etiqueta: "Buscar otra vez", icono: <RefreshCw className="size-4" aria-hidden />, alElegir: () => void buscar() },
        archivado
          ? { etiqueta: "Recuperar", icono: <ArchiveRestore className="size-4" aria-hidden />, alElegir: archivar }
          : { etiqueta: "Archivar", icono: <Archive className="size-4" aria-hidden />, alElegir: archivar },
        { etiqueta: "Borrar", icono: <Trash2 className="size-4" aria-hidden />, peligro: true, alElegir: () => setBorrando(true) },
      ]}
    />
  );
  const seguir = !buscado && !delEntrenador;

  return (
    <>
      <div className={z.cabeceraConMenu}>
        <CabeceraDeSegmentos
          titulo={nombre}
          viaja={nombreCompartido.segmento(id)}
          descripcion={
            <>
              {medidas}
              {delEntrenador && " · De tu entrenador"}
              {archivado && " · Archivado"}
            </>
          }
        />
        {menu && <div className={z.menuDeEscritorio}>{menu}</div>}
      </div>
      {menu && <AccionDeBarra>{menu}</AccionDeBarra>}

      {(buscando || seguir) && (
        <GruposDeAjustes>
          <GrupoDeAjustes id="segmento-busqueda" pie={buscando ? undefined : "La búsqueda en tus salidas se quedó a medias."}>
            {buscando ? (
              <div className={k.fila} role="status">
                <span className={f.texto}>
                  <span className={f.titulo}>Buscando en tus salidas</span>
                </span>
                <span className={z.barraDeBusqueda} aria-hidden />
              </div>
            ) : (
              <button type="button" className={cn(CLASE_FILA, r.filaBoton)} data-color="noche" onClick={() => void buscar()}>
                <RefreshCw className={f.icono} aria-hidden />
                <span className={f.texto}>
                  <span className={cn(f.titulo, r.acento)}>Seguir buscando</span>
                </span>
              </button>
            )}
          </GrupoDeAjustes>
        </GruposDeAjustes>
      )}

      {/* Sin `autoFocus`: ver el mismo diálogo en `components/rutas/lista-de-rutas.tsx`. */}
      <Sheet open={renombrando} onClose={() => setRenombrando(false)} label={`Cambiar el nombre de ${nombre}`}>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            guardarNombre();
          }}
        >
          <SheetTitulo>Cambiar el nombre</SheetTitulo>
          <Campo etiqueta="Nombre" error={error ?? undefined}>
            <Input value={nuevo} maxLength={LIMITES_DE_SEGMENTO.nombreMax} onChange={(e) => setNuevo(e.target.value)} />
          </Campo>
          <SheetAcciones>
            <Button type="submit" variant="oro" size="lg" disabled={ocupado || nuevo.trim().length === 0}>
              Guardar
            </Button>
          </SheetAcciones>
        </form>
      </Sheet>

      <AlertDialog
        open={borrando}
        onOpenChange={setBorrando}
        title={`¿Borrar «${nombre}»?`}
        description="Se borran también sus tiempos."
        confirmLabel="Borrar"
        confirmTone="danger"
        confirmLoading={ocupado}
        onConfirm={borrar}
      />
    </>
  );
}
