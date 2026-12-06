import type { Metadata } from "next";

import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import { PaginaDeTusDatos } from "@/components/preparacion-carrera/pagina-del-enlace-personal";
import { direccionPublica } from "@/lib/direccion-publica";
import { exigirPaginaPublica, verLoQueTenemos } from "@/lib/preparacion-carrera/pagina-publica";
import { createClient } from "@/lib/supabase/server";

import { bajaComercialAccion, borrarTodoAccion, quitarAvisoListoAccion, quitarD7Accion } from "../../../acciones";

/** Bloquea a propósito: apagada tiene que ser un 404 de verdad (`exigirPaginaPublica`). */
export const instant = false;

/** Sin Referer (la ficha va en la dirección): además de la cabecera de `/preparar/*` (`next.config.ts`). */
export const metadata: Metadata = { title: "Tus datos", robots: { index: false, follow: false }, referrer: "no-referrer" };

/**
 * `/preparar/mis-datos/<ficha>/datos` — «TUS DATOS», aparte del plan (6-dic,
 * el dueño: en el plan se veía demasiado). «Guarda esta página» entera y lo
 * que tenemos con sus acciones del RGPD; lo pinta `PaginaDeTusDatos`. Las
 * acciones vuelven aquí con `?hecho=…` (`app/preparar/acciones.ts`).
 */
export default async function TusDatosPage({ params, searchParams }: { params: Promise<{ ficha: string }>; searchParams: Promise<{ hecho?: string; borrar?: string }> }) {
  const c = await exigirPaginaPublica();
  const { ficha } = await params;
  const { hecho, borrar } = await searchParams;
  const t = await verLoQueTenemos(await createClient(), c.secreto, ficha);
  if (!t) {
    return (
      <MarcoDeEntrada>
        <TituloDeEntrada titulo="Este enlace ya no vale" />
        <TarjetaDeEntrada>
          <p className="text-[length:var(--fs-5)]">Puede que los datos ya se hayan borrado (30 días después de la carrera, o porque lo pediste). Para cualquier cosa, escribe a {c.contacto}.</p>
        </TarjetaDeEntrada>
      </MarcoDeEntrada>
    );
  }
  return (
    <PaginaDeTusDatos
      t={t}
      ficha={ficha}
      enlace={`${await direccionPublica()}/preparar/mis-datos/${ficha}`}
      contacto={c.contacto}
      hecho={hecho}
      borrar={borrar === "1"}
      acciones={{ quitarD7: quitarD7Accion, quitarAviso: quitarAvisoListoAccion, bajaComercial: bajaComercialAccion, borrarTodo: borrarTodoAccion }}
    />
  );
}
