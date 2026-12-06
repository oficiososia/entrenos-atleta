import type { Metadata } from "next";
import { cache } from "react";

import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import { PaginaDelEnlacePersonal } from "@/components/preparacion-carrera/pagina-del-enlace-personal";
import { direccionPublica } from "@/lib/direccion-publica";
import { leerMapasDeLaFila } from "@/lib/preparacion-carrera/mapa/mapa-base-queries";
import { metadatosDeIa } from "@/lib/preparacion-carrera/marca-de-ia";
import { entrenadorDeLaFicha, exigirPaginaPublica, verLoQueTenemos } from "@/lib/preparacion-carrera/pagina-publica";
import { recienPedida } from "@/lib/preparacion-carrera/pedir-publico";
import { createClient } from "@/lib/supabase/server";

import { bajaComercialAccion, borrarTodoAccion, quitarAvisoListoAccion, quitarD7Accion } from "../../acciones";

/** Bloquea a propósito: apagada tiene que ser un 404 de verdad (`exigirPaginaPublica`). */
export const instant = false;

/**
 * `/preparar/mis-datos/<ficha>` — EL ENLACE PERSONAL de una petición pública
 * (sin cuenta y sin correo, 30-nov-2026; TEXTOS §1.3 y §2.4, CHECKLIST D-01,
 * D-04). Es lo ÚNICO que se lleva la persona: la base solo guarda su huella.
 *   · Al enviar el formulario se llega AQUÍ (3-dic, la dirección limpia: la
 *     que se guarda). Recién pedida (`recienPedida`, por la hora de la
 *     petición, no por la dirección): «Pedido.» delante del estado.
 *   · Pendiente o rechazada: el estado en tres pasos (Pedido → En revisión →
 *     Listo, o el motivo corto del entrenador) y, debajo y en pequeño,
 *     «Guarda esta página» (copiar o compartir el enlace).
 *   · Lista (el entrenador la entregó «en su enlace»): EL PLAN con el mismo
 *     pintor que el PDF del entrenador (`InformeCarrera`), la calculadora con su peso si es
 *     adulto (el peso no sale del navegador, VALIDACION-PESO) y «Guardar en PDF».
 *   · Siempre, «Tus datos»: lo que tenemos, descargarlo (JSON), quitar la D-7,
 *     darse de baja de «Avisos de Nexo» y borrarlo todo (con confirmación).
 * Para lo demás, el correo de contacto. Lo pinta `PaginaDelEnlacePersonal`;
 * aquí, si el enlace vale, los datos y los mapas.
 *
 * LA MARCA DE LA IA (RIA art. 50.2), como en el PDF del entrenador: con el plan pintado y alguna
 * sección visible de la IA, `<meta name="ai-generated">` y sus palabras clave (`metadatosDeIa`,
 * espejo de `marca-de-ia.ts`). La ficha se lee UNA vez por petición (`leerLaFicha`).
 */

/** Sin Referer (la ficha va en la dirección): además de la cabecera de `/preparar/*` (`next.config.ts`). */
const METADATOS: Metadata = { title: "Tu plan de carrera", robots: { index: false, follow: false }, referrer: "no-referrer" };

/** Lo que tenemos de la ficha, UNA vez por petición (la página y sus metadatos). */
const leerLaFicha = cache(async (secreto: string, ficha: string) => verLoQueTenemos(await createClient(), secreto, ficha));

export async function generateMetadata({ params }: { params: Promise<{ ficha: string }> }): Promise<Metadata> {
  const c = await exigirPaginaPublica();
  const { ficha } = await params;
  const t = await leerLaFicha(c.secreto, ficha);
  const ia = t?.estado === "listo" && t.informe ? metadatosDeIa(t.informe.secciones) : null;
  return ia ? { ...METADATOS, other: ia } : METADATOS;
}

export default async function MisDatosPage({ params, searchParams }: { params: Promise<{ ficha: string }>; searchParams: Promise<{ hecho?: string; borrar?: string }> }) {
  const c = await exigirPaginaPublica();
  const { ficha } = await params;
  const { hecho, borrar } = await searchParams;
  const cliente = await createClient();
  // El nombre de SU entrenador, de la base (la 50); sin él, «tu entrenador» (nunca una constante).
  const [t, entrenador] = await Promise.all([leerLaFicha(c.secreto, ficha), entrenadorDeLaFicha(cliente, c.secreto, ficha)]);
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
  const enlace = `${await direccionPublica()}/preparar/mis-datos/${ficha}`;
  const mapas = t.estado === "listo" && t.informe?.cifras?.plan ? await leerMapasDeLaFila(cliente, t.informe) : null;
  return (
    <PaginaDelEnlacePersonal
      t={t}
      ficha={ficha}
      enlace={enlace}
      entrenador={entrenador}
      contacto={c.contacto}
      hecho={hecho}
      borrar={borrar === "1"}
      nuevo={recienPedida(t.pedidaAt)}
      mapas={mapas}
      acciones={{ quitarD7: quitarD7Accion, quitarAviso: quitarAvisoListoAccion, bajaComercial: bajaComercialAccion, borrarTodo: borrarTodoAccion }}
    />
  );
}
