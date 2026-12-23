/**
 * LAS CLASES DEL BOTÓN, sin React y sin `"use client"` (pulido 10-nov-2026):
 * así `buttonClassName` se puede llamar desde un componente de SERVIDOR (un
 * `<Link>` con forma de botón en una página) y desde el `<Button>` de cliente
 * (`button.tsx`), que las importa de aquí. UNA sola definición.
 */
import { cn } from "@/lib/utils";

/**
 * UNA familia de botones (pulido 9-nov-2026, fase 2; reglas en
 * `docs/marca/GUIA-ESTILO-UI.md`, «Botones»). DECISIÓN DEL DUEÑO: todo botón es
 * PÍLDORA (`--radio-pildora`); los campos van con `--radio-control`. Los nombres
 * de las variantes son los de siempre (los usan ~45 pantallas); su sentido:
 *
 *  · `oro`      PRIMARIO: el gesto de Amanecer («Hecho», enviar, guardar).
 *               El material es `.boton-oro` (`app/globals.css`), que comparten
 *               los botones que no son `<Button>`. Uno por pantalla.
 *  · `brand`    el principal ANTIGUO (Noche sobre Papel): se pinta como `oro`.
 *               Un principal en Noche junto a uno en oro eran dos marcas.
 *  · `outline`  SECUNDARIO: superficie, borde 1 px y texto en tinta.
 *  · `default`  el gris de relleno de antes: ahora es el secundario (`outline`).
 *  · `danger`   PELIGRO: píldora roja RELLENA (borrar la cuenta, quitar). Hasta
 *               el 9-nov era un contorno con texto rojo y no se distinguía de un
 *               secundario. Desactivado conserva el contorno rojo.
 *  · `ghost`    FANTASMA: sin fondo ni borde, texto apagado; iconos sueltos y
 *               acciones de poco peso dentro de una tarjeta.
 *  · `tertiary` ENLACE: sin fondo, texto subrayado a 4 px.
 *  · `success`  relleno verde (sin usos hoy; se conserva por la API).
 *
 * El DESACTIVADO es común: surface-2, texto fg-subtle y `not-allowed`. Un botón
 * que está CARGANDO también está desactivado, pero conserva su aspecto: solo
 * cambia el giro del icono.
 */
export type Variant = "default" | "brand" | "ghost" | "outline" | "tertiary" | "danger" | "success" | "oro";
export type Size = "sm" | "md" | "lg" | "grande" | "icon";

const secundario =
  "border border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-fg)] hover:border-[color:var(--color-fg-subtle)] hover:bg-[color:var(--color-bg)]";

const variantClasses: Record<Variant, string> = {
  // Fondo, tinta, sombra y apagado: `.boton-oro` (globals.css). Aquí, el peso
  // (una utilidad, para ganar al 600 común): el del kit, `--boton-oro-peso`.
  oro: "boton-oro [font-weight:var(--boton-oro-peso)]",
  brand: "boton-oro [font-weight:var(--boton-oro-peso)]",
  outline: secundario,
  default: secundario,
  // Rojo de texto (#c30000 en claro, AA 7:1 con blanco) como relleno. En oscuro
  // ese token es un rojo CLARO (#f26c6c): con blanco encima falla AA, así que
  // allí la tinta es Noche. El desactivado deja el contorno rojo: un «Borrar»
  // gris sobre una tarjeta gris no decía que era peligroso.
  danger:
    "border border-[color:var(--color-danger-text)] bg-[color:var(--color-danger-text)] text-[color:light-dark(#fff,var(--marca-tinta))] hover:bg-[color:light-dark(#a30000,#f58a8a)] [&:disabled:not([aria-busy=true])]:border-[color:color-mix(in_srgb,var(--color-danger-text)_45%,transparent)] [&:disabled:not([aria-busy=true])]:bg-[color:var(--color-surface)] [&:disabled:not([aria-busy=true])]:text-[color:color-mix(in_srgb,var(--color-danger-text)_70%,transparent)]",
  ghost:
    "bg-transparent text-[color:var(--color-fg-muted)] hover:bg-[color:var(--color-surface-2)] hover:text-[color:var(--color-fg)]",
  tertiary:
    "bg-transparent text-[color:var(--color-fg)] underline underline-offset-4 hover:bg-[color:var(--color-surface-2)]",
  // La tinta sale del token `-fg`: el verde de relleno es CLARO y el blanco
  // encima falla AA (2.28:1); con la tinta oscura pasa (7.48:1).
  success:
    "bg-[color:var(--color-success)] text-[color:var(--color-success-fg)] hover:opacity-90",
};

/**
 * Alturas: la escala de la guía y ninguna más, igual en los tres anchos (la
 * densidad de escritorio, 32/36, se fue con el 44: no estaban en la escala).
 *
 *  · `grande` — LA acción principal: píldora de 48 (`--control-alto`) a todo el
 *    ancho, `--fs-5-5`. Su forma es `.boton-grande` (`app/globals.css`), UNA
 *    sola definición. Un `oro`/`brand` en `lg` se pinta así solo
 *    (`tamanoEfectivo`); otra variante lo pide para casar con la principal (el
 *    `outline` de debajo). Quien la quiera más estrecha, `sm:w-auto`.
 *  · `lg` y `md` — NORMAL: 48 (`--control-alto`), la altura del campo, para que
 *    un botón junto a un campo case. `lg` con texto a 16 y `md` a 14.
 *  · `sm` — COMPACTO: 40 (`--control-chip`), con su diana de 44 (`.diana`).
 *  · `icon` — el botón de icono: 40 × 40 redondo, con diana de 44.
 */
const sizeClasses: Record<Size, string> = {
  sm: "diana h-[var(--control-chip)] px-4 text-[length:var(--fs-4)]",
  md: "h-[var(--control-alto)] px-5 text-[length:var(--fs-4)]",
  lg: "h-[var(--control-alto)] px-6 text-base",
  // La forma la pone `.boton-grande` (globals.css, `@layer components`): una
  // utilidad de radio o de alto aquí le ganaría.
  grande: "boton-grande",
  icon: "diana size-[var(--control-chip)] p-0",
};

/**
 * Lo común: píldora, peso 600 y el desactivado común. El foco no está aquí: es
 * el anillo latón GLOBAL de `app/globals.css`, que sigue la curva del botón.
 *
 * El ancho táctil: `md`/`lg` miden 48 con 20-24 de relleno lateral, así que
 * ni una etiqueta de una letra baja de 44; `sm` e `icon` lo cubren con `.diana`.
 * (Antes, `max-lg:min-w-11`: con el icono de 40 lo habría vuelto un óvalo.)
 *
 * El desactivado va con `[&:disabled:not([aria-busy=true])]`: un botón que
 * está cargando también lleva `disabled` (para que no se pulse dos veces), y
 * sin la excepción el principal se volvía gris justo al enviar. El borde, si
 * la variante lo tiene, se queda en `--color-border`: el contorno se sigue
 * viendo.
 */
const baseClasses =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-[var(--radio-boton)] font-semibold pulsable disabled:cursor-not-allowed [&:disabled:not([aria-busy=true])]:border-[color:var(--color-border)] [&:disabled:not([aria-busy=true])]:bg-[color:var(--color-surface-2)] [&:disabled:not([aria-busy=true])]:text-[color:var(--color-fg-subtle)] [&:disabled:not([aria-busy=true])]:no-underline";

/**
 * Las mismas clases del botón, para elementos que NO son `<button>` y no
 * pueden serlo: un `<Link>` de navegación, por ejemplo. Sin esto cada pantalla
 * se copia el string a mano y el suelo táctil se pierde en la copia.
 */
export function buttonClassName({
  variant = "default",
  size = "md",
  className,
}: {
  variant?: Variant;
  size?: Size;
  className?: string;
} = {}): string {
  return cn(baseClasses, variantClasses[variant], sizeClasses[tamanoEfectivo(variant, size)], className);
}

/**
 * El primario (`oro`, y `brand`, que se pinta igual) en `lg` es la píldora
 * `grande`: así ningún principal sale con otra forma por olvido. Y un `brand`
 * en `md` —el tamaño por defecto, el que llevaban Objetivos, Zonas, los avisos,
 * el error o sin-vincular— se pinta como `lg`. `sm` se respeta: es el
 * «Guardar» dentro de una tarjeta, que no es el principal de la pantalla.
 */
function tamanoEfectivo(variant: Variant, size: Size): Size {
  if ((variant === "oro" || variant === "brand") && size === "lg") return "grande";
  return variant === "brand" && size === "md" ? "lg" : size;
}
