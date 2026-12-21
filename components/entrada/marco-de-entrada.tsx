import type { ReactNode } from "react";

import { LogoDeMarca } from "@/components/brand/logo-de-marca";
import { EnlacesLegales } from "@/components/legal/enlaces-legales";
import { Cielo } from "@/components/layout/cielo";
import { EntradaEscalonada } from "@/components/layout/entrada-escalonada";
import { Compartido } from "@/components/layout/transiciones";
import { cn } from "@/lib/utils";
import { marca } from "@/marcas";

import styles from "./marco-de-entrada.module.css";

/**
 * El marco de las pantallas de ENTRADA: lo que se ve antes de estar dentro de
 * la app o cuando la app no puede enseñar lo suyo. Lo usan el acceso
 * (`app/(auth)/layout.tsx`: `/login`, `/recuperar`), el alta sin cuenta
 * (`/alta`, `/alta/<código>`), el acceso por enlace (`/auth/enlace`),
 * `/poner-contrasena` y su `/listo`, `/consentimientos`, `/sin-vincular`,
 * `/cuenta-borrada`, las páginas públicas de «Preparar carrera», el 404
 * (`app/not-found.tsx`) y los dos errores (`app/(app)/error.tsx`,
 * `app/global-error.tsx`).
 *
 * ESTILO iPHONE (21-dic-2026, «login premium»; la app del entrenador hace lo
 * mismo en su marco, para que se parezcan):
 *  · Fuera de la app, el fondo es el papel con dos halos de marca
 *    (degradados radiales, decorativos) en vez del cielo de Amanecer.
 *  · El titular es la CABECERA DE MARCA (`.cabecera-marca`, el degradado de
 *    Hoy y Analítica) con el logo de la marca en blanco dentro.
 *  · El contenido va en la tarjeta blanca, opaca, con sombra en capas, que
 *    monta un poco sobre la cabecera.
 *  · Abajo, «by Nexo» (si la marca no es Nexo) y los enlaces legales.
 *  · Los efectos: la entrada escalonada, el fundido cruzado de la
 *    cabecera al pasar de una pantalla a otra (`<Compartido>`: «Inicia sesión»
 *    → «He olvidado mi contraseña» viaja y funde, no salta) y la ampliación del
 *    botón principal al pasar el ratón. Sin desenfoque: en la marca las
 *    tarjetas son opacas (`docs/rediseno-efectos.md`). Con
 *    `prefers-reduced-motion`, sin viaje ni ampliación.
 *
 * Dentro de la app (`enLaApp`, el error de `(app)`) no hay logo —ya está la
 * barra— ni pie, y el cielo es el de siempre.
 */
export function MarcoDeEntrada({
  children,
  ancho = "estrecho",
  enLaApp = false,
}: {
  children: ReactNode;
  /**
   * «estrecho» (420): un formulario o un aviso; «ancho» (560): el cuestionario del alta;
   * «doble» (1120): dos columnas en escritorio (la página pública y el enlace personal de
   * «Preparar carrera»); en el móvil es una columna como «ancho».
   */
  ancho?: "estrecho" | "ancho" | "doble";
  enLaApp?: boolean;
}) {
  if (enLaApp) {
    return (
      <div className={styles.marco}>
        <Cielo alto="medio">
          <EntradaEscalonada className={cn(styles.columna, styles[ancho])}>{children}</EntradaEscalonada>
        </Cielo>
      </div>
    );
  }

  // Fuera de la app, el marco ES la región principal.
  return (
    <main className={cn(styles.marco, styles.pantalla)}>
      <div className={styles.lienzo}>
        <span className={styles.halos} aria-hidden>
          <span className={styles.halo} />
          <span className={styles.halo} />
        </span>
        <EntradaEscalonada className={cn(styles.columna, styles[ancho])}>
          {/* El logo suelto, solo si la pantalla no tiene cabecera de marca
              (que ya lo lleva dentro): lo esconde el CSS con `:has()`. */}
          <LogoDeMarca size={32} tone="auto" className={styles.logoSuelto} />
          {children}
          <div className={styles.pie}>
            {marca.id === "nexo" ? null : <p className={styles.byNexo}>by Nexo</p>}
            {/* Privacidad · Términos · Aviso legal, al pie de toda pantalla de
                entrada (auditoría 10-nov, R-08). Dentro de la app, en Ajustes. */}
            <EnlacesLegales tono="texto" />
          </div>
        </EntradaEscalonada>
      </div>
    </main>
  );
}

/**
 * El titular: la cabecera de marca (degradado, solo texto blanco) con el logo
 * dentro, el título en display y `children` debajo en texto corriente. Es un
 * elemento compartido entre pantallas de entrada (uno por pantalla): al
 * navegar de una a otra, la cabecera viaja de su caja vieja a la nueva y su
 * texto funde.
 */
export function TituloDeEntrada({ titulo, children }: { titulo: ReactNode; children?: ReactNode }) {
  return (
    <Compartido nombre="entrada-cabecera">
      <header className={cn("cabecera-marca", styles.cabecera)}>
        <LogoDeMarca size={26} tone="light" className={styles.logoCabecera} />
        <h1 className={styles.titulo}>{titulo}</h1>
        {children ? <p className={styles.entradilla}>{children}</p> : null}
      </header>
    </Compartido>
  );
}

/** La tarjeta de una pantalla de entrada: blanca, con la sombra en capas. */
export function TarjetaDeEntrada({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("vidrio", styles.tarjeta, className)}>{children}</div>;
}
