/**
 * El logo de TRITONES RIOJA: los PNG oficiales de su web (no hay SVG), en
 * `public/marcas/tritones-rioja/`. Dos versiones: a color (sobre claro) y
 * `sobre-oscuro`; el símbolo solo es la salamandra.
 *
 * Los tonos son los de Nexo (`NexoTone`): cuando el tono sigue al tema
 * (`auto`, `cielo`, `invertido`) se pintan las dos versiones y el CSS
 * enseña la que toca según `color-scheme` (`logo.module.css`).
 */
import type { NexoTone } from "@/components/brand/nexo-logo";
import type { PropsDeLogo, PropsDeSimbolo } from "../logos";
import s from "./logo.module.css";

const COLOR = "/marcas/tritones-rioja/logo-color.png";
const SOBRE_OSCURO = "/marcas/tritones-rioja/logo-sobre-oscuro.png";
const SALAMANDRA = "/marcas/tritones-rioja/salamandra.png";
/** Ancho / alto de los dos PNG del logotipo (977 × 432). */
const PROPORCION = 977 / 432;

/** Qué versión va en claro y cuál en oscuro, por tono. */
function versiones(tono: NexoTone): { claro: string; oscuro: string } {
  switch (tono) {
    case "invertido":
    case "light":
    case "monoLight":
      return { claro: SOBRE_OSCURO, oscuro: tono === "invertido" ? COLOR : SOBRE_OSCURO };
    case "dark":
    case "brass":
    case "monoDark":
      return { claro: COLOR, oscuro: COLOR };
    default: // auto, cielo
      return { claro: COLOR, oscuro: SOBRE_OSCURO };
  }
}

/** El logotipo. `size` es el cuerpo de letra equivalente: el PNG mide 1,6 cuerpos de alto. */
export function LogoTritones({ size = 22, tone = "auto", className }: PropsDeLogo) {
  const alto = Math.round(size * 1.6);
  const ancho = Math.round(alto * PROPORCION);
  const { claro, oscuro } = versiones(tone);
  const comun = { width: ancho, height: alto, alt: "", draggable: false } as const;
  return (
    <span role="img" aria-label="Tritones Rioja" className={[s.logo, className].filter(Boolean).join(" ")}>
      {claro === oscuro ? (
        // eslint-disable-next-line @next/next/no-img-element -- PNG estático de la marca, sin optimizar a propósito
        <img src={claro} {...comun} />
      ) : (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- ídem */}
          <img src={claro} className={s.enClaro} {...comun} />
          {/* eslint-disable-next-line @next/next/no-img-element -- ídem */}
          <img src={oscuro} className={s.enOscuro} {...comun} />
        </>
      )}
    </span>
  );
}

/** La salamandra sola, centrada en una caja cuadrada de `size` px. */
export function SimboloTritones({ size = 24, etiqueta = "Tritones Rioja", className }: PropsDeSimbolo) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- PNG estático de la marca
    <img
      src={SALAMANDRA}
      width={size}
      height={size}
      draggable={false}
      className={[s.simbolo, className].filter(Boolean).join(" ")}
      {...(etiqueta ? { alt: etiqueta } : { alt: "", "aria-hidden": true })}
    />
  );
}
