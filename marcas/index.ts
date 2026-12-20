/**
 * Los KITS DE MARCA y cuál lleva este despliegue (19-dic-2026).
 *
 * Un despliegue = una marca. Se elige al compilar con `NEXT_PUBLIC_MARCA`
 * (el `id` de un kit); sin ella, Nexo. Un id que no existe tumba el build
 * (`next.config.ts` llama a `marcaDelEntorno` y lanza): mejor un despliegue
 * fallido que un club con la marca de otro.
 *
 * Solo DATOS: lo importan `next.config.ts`, el layout, el manifiesto y el
 * service worker. Para el logo, `marcas/logos.tsx`.
 */
import { nexo } from "./nexo/kit";
import { tritonesRioja } from "./tritones-rioja/kit";
import type { KitDeMarca } from "./tipos";

export type { KitDeMarca } from "./tipos";

/** Todas las marcas. Un kit nuevo se registra aquí (y su logo en `logos.tsx`). */
export const MARCAS: Record<string, KitDeMarca> = {
  [nexo.id]: nexo,
  [tritonesRioja.id]: tritonesRioja,
};

export const MARCA_POR_DEFECTO = nexo.id;

/**
 * La marca que sale de este repo cuando el despliegue no fija `NEXT_PUBLIC_MARCA`.
 * De momento este repo es el de Tritones Rioja (decisión del 20-dic-2026). Para
 * volver a Nexo, pon aquí `nexo.id` o fija `NEXT_PUBLIC_MARCA=nexo` en Vercel.
 */
export const MARCA_DE_ESTE_REPO = tritonesRioja.id;

/** El kit de un id; vacío o ausente = Nexo. Lanza si el id no está registrado. */
export function marcaDelEntorno(id: string | undefined): KitDeMarca {
  const limpio = (id ?? "").trim();
  if (!limpio) return MARCAS[MARCA_POR_DEFECTO];
  const kit = MARCAS[limpio];
  if (!kit) {
    throw new Error(
      `NEXT_PUBLIC_MARCA="${limpio}" no es una marca registrada. Las que hay: ${Object.keys(MARCAS).join(", ")} (ver marcas/README.md).`,
    );
  }
  return kit;
}

/** La marca de ESTE despliegue. `NEXT_PUBLIC_*` se fija al compilar, en servidor y en cliente. */
export const marca: KitDeMarca = marcaDelEntorno(process.env.NEXT_PUBLIC_MARCA || MARCA_DE_ESTE_REPO);

/**
 * Las variables `--marca-*` de un kit, como el cuerpo de una regla CSS. Las
 * consume `app/globals.css` (bloque «KIT DE MARCA»), que trae las de Nexo de
 * serie; el layout las pinta en un `<style>` para cualquier otra marca.
 */
export function variablesDeMarca(kit: KitDeMarca): Record<string, string> {
  const c = kit.colores;
  return {
    "--marca-tinta": c.tinta,
    "--marca-tinta-hover": c.tintaHover,
    "--marca-papel": c.papel,
    "--marca-papel-texto": c.papelTexto,
    "--marca-papel-hover": c.papelHover,
    "--marca-fondo-oscuro": c.fondoOscuro,
    "--marca-superficie-oscura": c.superficieOscura,
    "--marca-acento-claro": c.acento.claro,
    "--marca-acento-oscuro": c.acento.oscuro,
    "--marca-acento-vivo-claro": c.acentoVivo.claro,
    "--marca-acento-vivo-oscuro": c.acentoVivo.oscuro,
    "--marca-acento-texto": c.acentoTexto,
    "--marca-secundario-claro": c.secundario.claro,
    "--marca-secundario-oscuro": c.secundario.oscuro,
    "--marca-secundario-texto-oscuro": c.secundarioTextoOscuro,
    "--marca-cielo-1-claro": c.cielo.claro[0],
    "--marca-cielo-2-claro": c.cielo.claro[1],
    "--marca-cielo-3-claro": c.cielo.claro[2],
    "--marca-cielo-1-oscuro": c.cielo.oscuro[0],
    "--marca-cielo-2-oscuro": c.cielo.oscuro[1],
    "--marca-cielo-3-oscuro": c.cielo.oscuro[2],
    "--marca-superficie-2": c.neutros.superficie2,
    "--marca-borde": c.neutros.borde,
    "--marca-borde-sutil-claro": c.neutros.bordeSutil.claro,
    "--marca-borde-sutil-oscuro": c.neutros.bordeSutil.oscuro,
    "--marca-fila-hoy-claro": c.neutros.filaHoy.claro,
    "--marca-fila-hoy-oscuro": c.neutros.filaHoy.oscuro,
    "--marca-texto-suave-claro": c.neutros.textoSuave.claro,
    "--marca-texto-suave-oscuro": c.neutros.textoSuave.oscuro,
    "--marca-texto-tenue-claro": c.neutros.textoTenue.claro,
    "--marca-texto-tenue-oscuro": c.neutros.textoTenue.oscuro,
    "--marca-vidrio-solido": c.neutros.vidrioSolido,
    "--marca-barra-datos-claro": c.neutros.barraDatos.claro,
    "--marca-barra-datos-oscuro": c.neutros.barraDatos.oscuro,
    "--font-nexo": kit.fuente.pila,
  };
}

/** La hoja de la marca: `:root[data-marca="<id>"] { --marca-…: … }`. */
export function cssDeMarca(kit: KitDeMarca): string {
  const cuerpo = Object.entries(variablesDeMarca(kit))
    .map(([k, v]) => `${k}:${v.replace(/[<>{};]/g, "")}`)
    .join(";");
  return `:root[data-marca="${kit.id}"]{${cuerpo}}`;
}
