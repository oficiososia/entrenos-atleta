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
import type { KitDeMarca, Par } from "./tipos";

export type { KitDeMarca } from "./tipos";

/** Todas las marcas. Un kit nuevo se registra aquí (y su logo en `logos.tsx`). */
export const MARCAS: Record<string, KitDeMarca> = {
  [nexo.id]: nexo,
  [tritonesRioja.id]: tritonesRioja,
};

export const MARCA_POR_DEFECTO = nexo.id;

/**
 * La marca que sale de este repo cuando el despliegue no fija `NEXT_PUBLIC_MARCA`.
 * Este repo vuelve a ser Nexo (decisión del 23-dic-2026; del 20 al 23 fue
 * Tritones Rioja, cuyo kit sigue registrado). Ojo: `NEXT_PUBLIC_MARCA` en
 * Vercel gana a esto; si allí pone `tritones-rioja`, sale Tritones.
 */
export const MARCA_DE_ESTE_REPO = nexo.id;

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

const ld = (p: Par) => `light-dark(${p.claro}, ${p.oscuro})`;

/**
 * Los tokens que pisa el ESTILO de una marca (`KitDeMarca.estilo`), o nada si
 * no trae (Nexo). No son primitivas `--marca-*`: son los tokens de papel de
 * `app/globals.css` (`--color-bg`, `--color-brand*`, `--vidrio*`…) y los del
 * estilo iPhone (`--sombra-tarjeta`, `--cabecera-fondo`, `--lateral-*`…),
 * cuyos valores de serie, los de Nexo, están en globals.css.
 */
export function variablesDeEstilo(kit: KitDeMarca): Record<string, string> {
  const e = kit.estilo;
  if (!e) return {};
  const { superficies: sup, texto, acento, meta, cabecera, forma, letra, lateral } = e;
  const v: Record<string, string> = {
    "--color-bg": ld(sup.fondo),
    "--color-surface": ld(sup.tarjeta),
    "--color-surface-2": ld(sup.tarjeta2),
    "--color-border": ld(sup.borde),
    "--color-border-subtle": ld(sup.bordeSutil),
    "--color-hoy-fila": ld(sup.filaHoy),
    "--color-fg": ld(texto.tinta),
    "--color-fg-muted": ld(texto.suave),
    "--color-fg-subtle": ld(texto.tenue),
    "--color-brand": ld(acento.texto),
    "--color-brand-hover": ld(acento.botonHover),
    "--color-brand-soft": ld(acento.tinte),
    "--color-brand-fg": ld(acento.botonTexto),
    "--color-brand-solid": ld(acento.boton),
    "--color-brand-solid-hover": ld(acento.botonHover),
    "--color-brand-text": ld(acento.texto),
    "--color-laton": ld(acento.relleno),
    "--color-laton-ink": acento.texto.claro,
    "--color-focus": ld(acento.foco),
    "--color-acento-texto": ld(acento.texto),
    "--color-acento-tinte": ld(acento.tinte),
    "--color-acento-relleno": ld(acento.relleno),
    "--color-meta": meta.relleno,
    "--color-meta-tinte": ld(meta.tinte),
    "--color-meta-tinta": ld(meta.tinta),
    "--color-meta-sobre-oscuro": meta.sobreOscuro,
    // El vidrio de Amanecer pasa a tarjeta opaca con sombra en capas.
    "--vidrio": ld(sup.tarjeta),
    "--vidrio-solido": ld(sup.tarjeta),
    "--vidrio-borde": "transparent",
    // Tarjetas opacas: sin desenfoque detrás (no se vería y cuesta en el
    // iPhone). El blur queda para barras, hojas y menús.
    "--vidrio-desenfoque": "none",
    "--sombra-vidrio": ld(forma.sombraTarjeta),
    "--sombra-tarjeta": ld(forma.sombraTarjeta),
    "--tarjeta-borde": "transparent",
    "--sombra-boton": forma.sombraBoton,
    "--radius-tarjeta": forma.radioTarjeta,
    "--radio-cabecera": forma.radioCabecera,
    ...(forma.radioBoton ? { "--radio-boton": forma.radioBoton } : {}),
    ...(forma.radioChip ? { "--radio-chip": forma.radioChip } : {}),
    ...(forma.radioControl ? { "--radio-control": forma.radioControl } : {}),
    ...(forma.radioHoja ? { "--radius-sheet": forma.radioHoja } : {}),
    ...(forma.botonPrincipal
      ? { "--boton-oro-peso": forma.botonPrincipal.peso, "--boton-oro-halo": forma.botonPrincipal.halo }
      : {}),
    // El segmentado de iOS: las etiquetas, en tinta (la elegida la marca el pulgar, no el color).
    ...(forma.segmentado
      ? {
          "--segmentado-pista": ld(forma.segmentado.pista),
          "--segmentado-pista-borde": "transparent",
          "--segmentado-pulgar": ld(forma.segmentado.pulgar),
          "--segmentado-pulgar-sombra": forma.segmentado.sombraPulgar,
          "--segmentado-texto": "var(--color-fg)",
          "--segmentado-activo-texto": "var(--color-fg)",
          "--radio-segmentado": forma.segmentado.radioPista,
          "--radio-segmentado-pulgar": forma.segmentado.radioPulgar,
        }
      : {}),
    // El cielo de Hoy se apaga: la marca va en la cabecera, no en el fondo.
    "--cielo": "linear-gradient(var(--color-bg), var(--color-bg))",
    "--cielo-sol": "none",
    "--cielo-tx": ld(texto.tinta),
    // Sin el oro detrás, la diagonal del logo vuelve a ser latón.
    "--logo-diagonal-cielo": "var(--color-laton)",
    // El «oro» (botón principal de Amanecer) es el botón de la marca.
    "--oro": `linear-gradient(${ld(acento.boton)}, ${ld(acento.boton)})`,
    "--oro-tx": ld(acento.botonTexto),
    // Tu burbuja del chat (canvas «Chat»): el color del botón de la marca.
    "--color-mia": ld(acento.boton),
    "--color-mia-fg": ld(acento.botonTexto),
    "--cabecera-fondo": cabecera.fondo,
    "--cabecera-sombra": cabecera.sombra,
    "--cabecera-boton": cabecera.boton,
    "--font-titulos": letra.titulos,
    "--font-cifras": letra.cifras,
    "--font-notacion": letra.mono,
    // El rótulo de sección, como el título de sección de iOS.
    "--rotulo-letra": letra.titulos,
    "--rotulo-tamano": "1.25rem",
    "--rotulo-peso": "700",
    "--rotulo-espaciado": "-0.005em",
    "--rotulo-mayusculas": "none",
    "--rotulo-color": ld(texto.tinta),
    "--lateral-fondo": lateral.fondo,
    "--lateral-texto": lateral.texto,
    "--lateral-texto-suave": lateral.textoSuave,
    "--lateral-icono": lateral.icono,
    "--lateral-elegida": lateral.elegida,
    "--lateral-elegida-texto": lateral.elegidaTexto,
    "--lateral-tarjeta": lateral.tarjeta,
    "--lateral-meta": meta.relleno,
  };
  if (e.zonas) {
    for (const [z, { relleno, tinta }] of Object.entries(e.zonas)) {
      v[`--zone-${z}`] = relleno;
      v[`--zone-${z}-text`] = ld(tinta);
    }
  }
  if (e.pmc) {
    v["--pmc-ctl"] = ld(e.pmc.ctl);
    v["--pmc-atl"] = ld(e.pmc.atl);
    v["--pmc-tsb-pos"] = ld(e.pmc.tsbPositiva);
    v["--pmc-tsb-neg"] = ld(e.pmc.tsbNegativa);
    v["--pmc-contexto"] = ld(e.pmc.contexto);
  }
  return v;
}

/**
 * La hoja de la marca: `:root[data-marca="<id>"] { --marca-…: …; <estilo> }`.
 * Gana al `:root` de globals.css por especificidad.
 */
export function cssDeMarca(kit: KitDeMarca): string {
  const cuerpo = Object.entries({ ...variablesDeMarca(kit), ...variablesDeEstilo(kit) })
    .map(([k, v]) => `${k}:${v.replace(/[<>{};]/g, "")}`)
    .join(";");
  return `:root[data-marca="${kit.id}"]{${cuerpo}}`;
}
