"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { LIMITES_DE_SEGMENTO } from "@/lib/segmentos/segmento";
import { archivarSegmento, borrarSegmento, buscarEnMisSalidas, renombrarSegmento } from "@/app/(app)/rutas/segmentos/actions";
import { VOLVER } from "@/components/layout/transiciones";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Campo, Input } from "@/components/ui/input";
import { MenuDeAcciones } from "@/components/ui/menu-de-acciones";
import { Sheet, SheetAcciones, SheetTitulo } from "@/components/ui/sheet";
import rutas from "@/components/rutas/mis-rutas.module.css";

import styles from "./segmentos.module.css";

/**
 * LA CABECERA DE LA FICHA DE UN SEGMENTO (`/rutas/segmentos/[id]`): su nombre,
 * sus medidas y su ⋯ (cambiar el nombre · buscar otra vez · archivar · borrar),
 * y debajo el estado de la búsqueda en sus salidas.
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
      const r = await renombrarSegmento({ id, nombre: nuevo });
      if (r.ok) setRenombrando(false);
      else setError(r.motivo);
    });

  const borrar = () =>
    empezar(async () => {
      const r = await borrarSegmento({ id });
      setBorrando(false);
      if (r.ok) {
        toast.success(`Borrado: ${nombre}`);
        router.replace("/rutas/segmentos");
      } else toast.error(r.motivo);
    });

  const archivar = () =>
    empezar(async () => {
      const r = await archivarSegmento({ id, archivar: !archivado });
      if (!r.ok) {
        toast.error(r.motivo);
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
        const r = await buscarEnMisSalidas({ id, cursor });
        if (!r.ok) {
          toast.error(r.motivo);
          return;
        }
        encontrados += r.datos.encontrados;
        if (r.datos.siguiente === null) {
          toast.success(encontrados === 1 ? "Encontrado 1 vez" : `Encontrado ${encontrados} veces`, { description: "En tus salidas guardadas." });
          return;
        }
        cursor = r.datos.siguiente;
      }
    } finally {
      setBuscando(false);
      router.refresh();
    }
  }

  return (
    <>
      <header className={rutas.cabecera}>
        <div className={styles.cabeceraFicha}>
          <div>
            <Link href="/rutas/segmentos" transitionTypes={VOLVER} className={`pulsable ${rutas.volver}`}>
              <Icon name="atras" className="size-5" aria-hidden />
              Segmentos
            </Link>
            <h1 className={rutas.titularRuta}>{nombre}</h1>
            <p className={rutas.meta}>
              {medidas}
              {delEntrenador && " · De tu entrenador"}
              {archivado && " · Archivado"}
            </p>
          </div>
          {!delEntrenador && (
            <MenuDeAcciones
              etiqueta={`Acciones de ${nombre}`}
              disabled={ocupado || buscando}
              abre="abajo"
              tono="cielo"
              className={styles.menu}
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
          )}
        </div>
      </header>

      {buscando ? (
        <div className={styles.busqueda} role="status">
          Buscando en tus salidas
          <span className={styles.barra} aria-hidden />
        </div>
      ) : (
        !buscado &&
        !delEntrenador && (
          <div>
            <Button type="button" variant="outline" size="sm" onClick={() => void buscar()}>
              <RefreshCw className="size-4" aria-hidden />
              Seguir buscando
            </Button>
          </div>
        )
      )}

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
            <Input value={nuevo} maxLength={LIMITES_DE_SEGMENTO.nombreMax} onChange={(e) => setNuevo(e.target.value)} autoFocus />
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
